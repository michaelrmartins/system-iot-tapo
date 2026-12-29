"""Maps a Tapo model to the dashboard section (category) it belongs to."""

import re
from typing import Any

# To support a new device, add its model here (and its image/label in
# frontend/src/lib/models.ts).
MODEL_CATEGORY: dict[str, str] = {
    "P110": "energy",
    "T315": "sensor",
    "H110": "hub",
    "S200D": "switch",
}

_KNOWN_MODEL_RE = re.compile(
    r"(?<![A-Za-z0-9])(" + "|".join(MODEL_CATEGORY) + r")(?![A-Za-z0-9])", re.IGNORECASE
)


def resolve_model(topic: str, name: str, fields: dict[str, Any]) -> str | None:
    """The device's `model` key; points stored without one fall back to the
    model in the topic or name (e.g. `tapo/fridge-p110`)."""
    raw = fields.get("model")
    if isinstance(raw, str) and raw.strip():
        # "P110(EU)" / "Tapo P110" -> "P110"
        return re.sub(r"^tapo\s+|\(.*\)$", "", raw.strip(), flags=re.IGNORECASE).strip().upper()
    for text in (topic, name):
        if m := _KNOWN_MODEL_RE.search(text):
            return m.group(1).upper()
    return None


def resolve_category(model: str | None, fields: dict[str, Any]) -> str | None:
    """Section for a device, or None when it is not supported yet."""
    if model in MODEL_CATEGORY:
        return MODEL_CATEGORY[model]
    # Any other device that measures power is a plug.
    return "energy" if "power_w" in fields else None


def is_false(value: Any) -> bool:
    """Whether a stored flag is explicitly false (bool, 0 or "false")."""
    return value is not None and str(value).strip().lower() in ("false", "0", "0.0")
