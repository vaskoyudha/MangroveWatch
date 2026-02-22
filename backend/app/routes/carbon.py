"""
Carbon loss API endpoint.
GET /api/carbon?loss_ha={float}
"""

from fastapi import APIRouter, HTTPException, Query
from app.carbon.calculator import calculate_carbon_loss
from app.models.schemas import CarbonEstimate

router = APIRouter(prefix="/api", tags=["carbon"])


@router.get("/carbon", response_model=CarbonEstimate)
def get_carbon_estimate(
    loss_ha: float = Query(..., ge=0, description="Mangrove loss area in hectares"),
) -> CarbonEstimate:
    """
    Calculate carbon loss from mangrove deforestation area.

    Returns tCO2 estimate using CIFOR literature value (1000 tCO2/ha).
    """
    try:
        return calculate_carbon_loss(loss_ha)
    except ValueError as e:
        raise HTTPException(status_code=422, detail=str(e))
