"""
Attribution + carbon API endpoints.

GET /api/attribution — spatial intersection of change results with mock concessions + carbon estimates.
"""

from __future__ import annotations

from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.analysis.attribution import attribute_changes
from app.analysis.change_detection import detect_changes
from app.analysis.indices import compute_indices_for_composites
from app.analysis.sentinel import query_sentinel2

router = APIRouter(prefix="/api")

limiter = Limiter(key_func=get_remote_address)

_DISCLAIMER = "Mock concession data for demonstration only. No real company attribution is implied."


@router.get("/attribution")
@limiter.limit("10/minute")
async def get_attribution(
    request: Request,
    bbox: str = Query(..., description="Bounding box as 'west,south,east,north'"),
    start: str = Query(..., description="Start date ISO format (YYYY-MM-DD)"),
    end: str = Query(..., description="End date ISO format (YYYY-MM-DD)"),
) -> dict[str, Any]:
    """
    Run change detection and attribute deforestation patches to mock concessions.

    Returns a GeoJSON FeatureCollection with spatial attribution data,
    carbon estimates per concession, and a mandatory disclaimer.

    Note: Runs GEE analysis inline (30-90s). For production use, submit via
    POST /api/change and poll before calling this endpoint.
    """
    try:
        coords = [float(x) for x in bbox.split(",")]
        if len(coords) != 4:
            raise ValueError("bbox must have 4 values")
    except (ValueError, AttributeError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid bbox: {exc}") from exc

    try:
        sentinel_result = query_sentinel2(coords, start, end)
        composites_with_indices = compute_indices_for_composites(
            sentinel_result["composites"]
        )
        fc = detect_changes(composites_with_indices, coords)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500, detail=f"Analysis failed: {type(exc).__name__}: {exc}"
        ) from exc

    # Attribute only LOSS features (gain features are not attributable to concessions)
    loss_features = [
        f for f in fc["features"]
        if f["properties"].get("change_type") == "loss"
    ]
    attributed = attribute_changes(loss_features)

    # Build per-concession carbon summary
    carbon_by_company: dict[str, dict[str, Any]] = {}
    for feat in attributed:
        props = feat["properties"]
        company = props.get("company_name", "Unattributed")
        tco2 = props.get("tco2_loss", 0.0)
        overlap_ha = props.get("overlap_ha", props.get("area_ha", 0.0))

        if company not in carbon_by_company:
            carbon_by_company[company] = {
                "company_name": company,
                "concession_type": props.get("concession_type"),
                "province": props.get("province"),
                "total_loss_ha": 0.0,
                "total_tco2": 0.0,
                "patch_count": 0,
            }
        carbon_by_company[company]["total_loss_ha"] += overlap_ha
        carbon_by_company[company]["total_tco2"] += tco2
        carbon_by_company[company]["patch_count"] += 1

    # Round totals
    for entry in carbon_by_company.values():
        entry["total_loss_ha"] = round(entry["total_loss_ha"], 4)
        entry["total_tco2"] = round(entry["total_tco2"], 2)

    return {
        "type": "FeatureCollection",
        "features": attributed,
        "carbon_summary": sorted(
            carbon_by_company.values(),
            key=lambda x: x["total_tco2"],
            reverse=True,
        ),
        "metadata": {
            **fc.get("metadata", {}),
            "disclaimer": _DISCLAIMER,
            "bbox": coords,
            "start": start,
            "end": end,
            "loss_features_attributed": len(attributed),
        },
    }
