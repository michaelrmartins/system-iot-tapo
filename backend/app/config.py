import os
import re
from dataclasses import dataclass

_IDENT = re.compile(r"^[A-Za-z0-9_.\-]+$")


def _env(key: str, default: str = "") -> str:
    return os.environ.get(key, default).strip()


@dataclass(frozen=True)
class Settings:
    influx_host: str
    influx_port: int
    influx_ssl: bool
    influx_database: str
    influx_username: str
    influx_password: str
    measurement: str
    tariff: float
    phase_1_topic: str
    phase_2_topic: str
    online_threshold_seconds: int
    device_lookback: str
    timezone: str

    @property
    def influx_url(self) -> str:
        scheme = "https" if self.influx_ssl else "http"
        return f"{scheme}://{self.influx_host}:{self.influx_port}"


def load_settings() -> Settings:
    measurement = _env("INFLUXDB_MEASUREMENT", "tapo")
    if not _IDENT.match(measurement):
        raise ValueError(f"Invalid INFLUXDB_MEASUREMENT: {measurement!r}")
    lookback = _env("DEVICE_LOOKBACK", "30d")
    if not re.match(r"^\d+[smhdw]$", lookback):
        raise ValueError(f"Invalid DEVICE_LOOKBACK: {lookback!r}")
    return Settings(
        influx_host=_env("INFLUXDB_HOST", "localhost"),
        influx_port=int(_env("INFLUXDB_PORT", "8086")),
        influx_ssl=_env("INFLUXDB_SSL", "false").lower() in ("1", "true", "yes"),
        influx_database=_env("INFLUXDB_DATABASE"),
        influx_username=_env("INFLUXDB_USERNAME"),
        influx_password=_env("INFLUXDB_PASSWORD"),
        measurement=measurement,
        tariff=float(_env("ENERGY_TARIFF_BRL_PER_KWH", "1.32").replace(",", ".")),
        phase_1_topic=_env("VOLTAGE_PHASE_1_TOPIC"),
        phase_2_topic=_env("VOLTAGE_PHASE_2_TOPIC"),
        online_threshold_seconds=int(_env("ONLINE_THRESHOLD_SECONDS", "300")),
        device_lookback=lookback,
        timezone=_env("TZ", "America/Sao_Paulo"),
    )


settings = load_settings()
