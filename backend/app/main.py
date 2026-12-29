import re
import time
from contextlib import asynccontextmanager
from datetime import datetime
from zoneinfo import ZoneInfo
from typing import Any

from fastapi import FastAPI, HTTPException, Query
from fastapi.responses import JSONResponse

from .config import settings
from .influx import InfluxClient, InfluxError, quote_string
from .models import is_false, resolve_category, resolve_model

# Time range -> GROUP BY time() bucket for charts.
RANGES: dict[str, str] = {
    "1h": "1m",
    "6h": "2m",
    "24h": "5m",
    "7d": "30m",
    "30d": "3h",
}

_TOPIC_RE = re.compile(r"^[\w\-/.: ]{1,200}$")

influx = InfluxClient(settings)


@asynccontextmanager
async def lifespan(_: FastAPI):
    yield
    await influx.close()


app = FastAPI(title="Tapo IoT API", lifespan=lifespan)


@app.exception_handler(InfluxError)
async def influx_error_handler(_, exc: InfluxError):
    return JSONResponse(status_code=502, content={"detail": str(exc)})


M = f'"{settings.measurement}"'


def _num(v: Any) -> float | None:
    return float(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else None


def _check_range(range_: str) -> str:
    if range_ not in RANGES:
        raise HTTPException(400, f"range must be one of {list(RANGES)}")
    return range_


async def _snapshots() -> list[dict[str, Any]]:
    """Latest point of every device, discovered from the `topic` tag."""
    series = await influx.query(
        f"SELECT * FROM {M} WHERE time > now() - {settings.device_lookback} "
        f'GROUP BY "topic", "name" ORDER BY time DESC LIMIT 1'
    )
    latest: dict[str, dict[str, Any]] = {}
    for s in series:
        topic = s["tags"].get("topic") or ""
        if not topic or not s["rows"]:
            continue
        row = s["rows"][0]
        # A renamed device yields several (topic, name) series: keep the newest.
        if topic in latest and latest[topic]["last_seen"] >= row["time"]:
            continue
        fields = {k: v for k, v in row.items() if k != "time" and v is not None}
        latest[topic] = {
            "topic": topic,
            "name": s["tags"].get("name") or topic,
            "last_seen": row["time"],
            "fields": fields,
        }

    now_ms = time.time() * 1000
    out = []
    for d in latest.values():
        f = d["fields"]
        today = _num(f.get("consumption_today_kwh"))
        month = _num(f.get("consumption_this_month_kwh"))
        d["model"] = resolve_model(d["topic"], d["name"], f)
        d["category"] = resolve_category(d["model"], f)
        # Hub children (sensors, switches) also report `available`: false means
        # the hub is up but has lost contact with them.
        fresh = now_ms - d["last_seen"] <= settings.online_threshold_seconds * 1000
        d["online"] = fresh and not is_false(f.get("available"))
        d["cost_today_brl"] = today * settings.tariff if today is not None else None
        d["cost_month_brl"] = month * settings.tariff if month is not None else None
        out.append(d)
    out.sort(key=lambda d: d["name"].lower())
    return out


@app.get("/api/health")
async def health():
    return {"influxdb": await influx.ping()}


@app.get("/api/config")
async def config():
    return {
        "tariff_brl_per_kwh": settings.tariff,
        "phase_1_topic": settings.phase_1_topic,
        "phase_2_topic": settings.phase_2_topic,
        "online_threshold_seconds": settings.online_threshold_seconds,
        "ranges": list(RANGES),
    }


@app.get("/api/devices")
async def devices():
    devs = await _snapshots()
    # Totals are about energy: hubs, sensors and switches don't take part.
    plugs = [d for d in devs if d["category"] == "energy"]

    tz = ZoneInfo(settings.timezone)
    now = datetime.now(tz)

    def same_period(d: dict[str, Any], fmt: str) -> bool:
        seen = datetime.fromtimestamp(d["last_seen"] / 1000, tz)
        return seen.strftime(fmt) == now.strftime(fmt)

    def total(key: str, include) -> float:
        vals = (_num(d["fields"].get(key)) for d in plugs if include(d))
        return sum(v for v in vals if v is not None)

    # The plug's counters reset daily/monthly: a reading from an earlier
    # day/month is stale and must not count towards today's/this month's total.
    kwh_today = total("consumption_today_kwh", lambda d: same_period(d, "%Y-%m-%d"))
    kwh_month = total("consumption_this_month_kwh", lambda d: same_period(d, "%Y-%m"))
    online = lambda d: d["online"]  # noqa: E731
    return {
        "devices": devs,
        "totals": {
            # Instantaneous readings only make sense for plugs still reporting.
            "power_w": total("power_w", online),
            "current_a": total("current_a", online),
            "kwh_today": kwh_today,
            "kwh_month": kwh_month,
            "cost_today_brl": kwh_today * settings.tariff,
            "cost_month_brl": kwh_month * settings.tariff,
            "online": sum(1 for d in plugs if d["online"]),
            "count": len(plugs),
        },
        "tariff_brl_per_kwh": settings.tariff,
    }


async def _history(topic: str, range_: str, fields: tuple[str, ...]) -> dict[str, Any]:
    """Bucketed mean of some numeric fields over time for one device."""
    _check_range(range_)
    if not _TOPIC_RE.match(topic):
        raise HTTPException(400, "invalid topic")
    columns = ", ".join(f'mean("{f}") AS "{f}"' for f in fields)
    series = await influx.query(
        f"SELECT {columns} "
        f'FROM {M} WHERE "topic" = {quote_string(topic)} AND time > now() - {range_} '
        f"GROUP BY time({RANGES[range_]}) fill(none)"
    )
    rows = series[0]["rows"] if series else []
    return {
        "topic": topic,
        "range": range_,
        "points": [[r["time"], *(r.get(f) for f in fields)] for r in rows],
        "columns": ["time", *fields],
    }


@app.get("/api/series")
async def device_series(topic: str = Query(...), range: str = Query("24h")):
    """Power / voltage / current over time for one plug."""
    return await _history(topic, range, ("power_w", "voltage_v", "current_a"))


@app.get("/api/climate")
async def climate_series(topic: str = Query(...), range: str = Query("24h")):
    """Temperature / humidity over time for one sensor."""
    return await _history(topic, range, ("temperature_c", "humidity_pct"))


@app.get("/api/voltage")
async def voltage(range: str = Query("24h")):
    """Voltage over time for every device (the overview and phase charts)."""
    _check_range(range)
    series = await influx.query(
        f'SELECT mean("voltage_v") AS "voltage_v" FROM {M} '
        f"WHERE time > now() - {range} "
        f'GROUP BY time({RANGES[range]}), "topic" fill(none)'
    )
    return {
        "range": range,
        "series": [
            {
                "topic": s["tags"].get("topic", ""),
                "points": [[r["time"], r["voltage_v"]] for r in s["rows"]],
            }
            for s in series
            if s["tags"].get("topic")
        ],
    }
