"""Minimal async client for the InfluxDB 1.x HTTP /query API (InfluxQL)."""

from typing import Any

import httpx

from .config import Settings


class InfluxError(RuntimeError):
    pass


def quote_string(value: str) -> str:
    """Quote a value as an InfluxQL string literal."""
    return "'" + value.replace("\\", "\\\\").replace("'", "\\'") + "'"


class InfluxClient:
    def __init__(self, settings: Settings):
        auth = None
        if settings.influx_username:
            auth = (settings.influx_username, settings.influx_password)
        self._db = settings.influx_database
        self._http = httpx.AsyncClient(base_url=settings.influx_url, auth=auth, timeout=15.0)

    async def close(self) -> None:
        await self._http.aclose()

    async def ping(self) -> bool:
        try:
            r = await self._http.get("/ping")
            return r.status_code == 204
        except httpx.HTTPError:
            return False

    async def query(self, q: str) -> list[dict[str, Any]]:
        """Run one InfluxQL statement and return its series as a list of
        {"tags": {...}, "rows": [{column: value, ...}, ...]} dicts.
        Times are epoch milliseconds."""
        try:
            r = await self._http.get("/query", params={"db": self._db, "q": q, "epoch": "ms"})
        except httpx.HTTPError as e:
            raise InfluxError(f"InfluxDB unreachable: {e}") from e
        if r.status_code >= 400:
            raise InfluxError(f"InfluxDB HTTP {r.status_code}: {r.text[:300]}")
        body = r.json()
        if "error" in body:
            raise InfluxError(body["error"])
        result = (body.get("results") or [{}])[0]
        if "error" in result:
            raise InfluxError(result["error"])
        out = []
        for s in result.get("series", []):
            cols = s["columns"]
            out.append(
                {
                    "tags": s.get("tags", {}),
                    "rows": [dict(zip(cols, v)) for v in s.get("values", [])],
                }
            )
        return out
