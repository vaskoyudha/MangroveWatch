"""
Static data endpoints for serving GeoJSON files to the frontend.

GET /api/data/gmw-baseline  → GMW 2020 Indonesia mangrove extent
GET /api/data/concessions   → Mock concession boundaries
"""

import json
import os
from fastapi import APIRouter, HTTPException
from fastapi.responses import JSONResponse

router = APIRouter(prefix="/api/data", tags=["data"])

_DATA_DIR = os.path.join(
    os.path.dirname(__file__), "..", "..", "..", "data"
)


def _load_geojson(relative_path: str) -> dict:
    full_path = os.path.normpath(os.path.join(_DATA_DIR, relative_path))
    try:
        with open(full_path, "r", encoding="utf-8") as f:
            return json.load(f)
    except FileNotFoundError:
        raise HTTPException(status_code=404, detail=f"Data file not found: {relative_path}")


@router.get("/gmw-baseline")
def get_gmw_baseline():
    """Serve GMW 2020 mangrove baseline extent for Indonesia."""
    data = _load_geojson("baseline/gmw_2020_indonesia_extent.geojson")
    return JSONResponse(content=data)


@router.get("/concessions")
def get_concessions():
    """Serve mock concession boundaries."""
    data = _load_geojson("concessions/mock_concessions.geojson")
    return JSONResponse(content=data)
