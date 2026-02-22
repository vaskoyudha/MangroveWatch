"""
Carbon loss calculator module.

Uses literature-based CIFOR emission factors for mangrove carbon.
"""

from __future__ import annotations

import json
import os
from typing import Any

from app.models.schemas import CarbonEstimate

_CARBON_FACTORS_PATH = os.path.join(
    os.path.dirname(__file__), "..", "..", "data", "config", "carbon_factors.json"
)

_carbon_factors: dict[str, Any] | None = None


def _load_factors() -> dict[str, Any]:
    """Load carbon factors from config file (cached)."""
    global _carbon_factors
    if _carbon_factors is None:
        with open(_CARBON_FACTORS_PATH, "r") as f:
            _carbon_factors = json.load(f)
    return _carbon_factors


def calculate_carbon_loss(loss_ha: float) -> CarbonEstimate:
    """
    Calculate carbon loss from mangrove deforestation area.

    Args:
        loss_ha: mangrove loss in hectares (non-negative)

    Returns:
        CarbonEstimate with tco2, factor, source, methodology, loss_ha

    Raises:
        ValueError: if loss_ha is negative
    """
    if loss_ha < 0:
        raise ValueError(f"loss_ha must be non-negative, got {loss_ha}")

    factors = _load_factors()
    tco2_per_ha = float(factors["tco2_per_ha"])
    source = factors.get("source", "CIFOR/Murdiyarso et al.")

    tco2 = loss_ha * tco2_per_ha

    return CarbonEstimate(
        tco2=round(tco2, 4),
        factor=tco2_per_ha,
        source=source,
        methodology="IPCC Wetlands Supplement Tier 1",
        loss_ha=round(loss_ha, 4),
    )
