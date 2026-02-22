"""
Spatial attribution engine: intersect deforestation polygons with mock concession boundaries.

Uses shapely + pyproj for geometric intersection (no geopandas/GDAL dependency).
No NLP, no graph traversal — pure geometry.
"""

from __future__ import annotations

import json
import os
from typing import Any

from pyproj import Transformer
from shapely.geometry import shape
from shapely.ops import transform

# Path to mock concession data (relative to this file: backend/app/analysis/ → up 3 → data/)
_CONCESSIONS_PATH = os.path.normpath(
    os.path.join(
        os.path.dirname(__file__), "..", "..", "..", "data", "concessions",
        "mock_concessions.geojson"
    )
)

# Cache loaded concessions
_concessions_shapes: list[tuple[Any, dict[str, Any]]] | None = None

# Transformer: WGS84 → Mollweide equal-area (for accurate area in m²)
_wgs84_to_mollweide = Transformer.from_crs("EPSG:4326", "ESRI:54009", always_xy=True)


def _load_concessions() -> list[tuple[Any, dict[str, Any]]]:
    """Load mock concession polygons as list of (shapely_geom, properties) tuples (cached)."""
    global _concessions_shapes
    if _concessions_shapes is None:
        with open(_CONCESSIONS_PATH, "r") as f:
            data = json.load(f)
        _concessions_shapes = [
            (shape(feat["geometry"]), feat.get("properties", {}))
            for feat in data.get("features", [])
            if feat.get("geometry")
        ]
    return _concessions_shapes


def _area_ha(geom) -> float:
    """Compute area in hectares using Mollweide equal-area projection."""
    if geom is None or geom.is_empty:
        return 0.0
    projected = transform(_wgs84_to_mollweide.transform, geom)
    return float(projected.area) / 10000


def attribute_changes(
    change_features: list[dict[str, Any]],
) -> list[dict[str, Any]]:
    """
    Attribute change features to mock concessions via spatial intersection.

    For each change feature that intersects a concession polygon, properties are
    augmented with concession metadata and tco2_loss. Features entirely outside
    all concessions get company_name='Unattributed'.

    Args:
        change_features: list of GeoJSON Feature dicts from detect_changes()

    Returns:
        list of GeoJSON Feature dicts with attribution properties added
    """
    if not change_features:
        return []

    concessions = _load_concessions()
    results = []

    for feat in change_features:
        raw_geom = feat.get("geometry")
        if not raw_geom:
            results.append(_unattributed(feat))
            continue

        try:
            patch_shape = shape(raw_geom)
        except Exception:
            results.append(_unattributed(feat))
            continue

        patch_area_ha = _area_ha(patch_shape)
        if patch_area_ha <= 0:
            results.append(_unattributed(feat))
            continue

        # Find concessions that intersect this patch
        intersecting = [
            (geom, props) for geom, props in concessions
            if geom.intersects(patch_shape)
        ]

        if not intersecting:
            results.append(_unattributed(feat, patch_area_ha))
            continue

        # Attribute to the concession with the largest overlap
        best_overlap_ha = 0.0
        best_props = None

        for con_geom, con_props in intersecting:
            try:
                intersection = patch_shape.intersection(con_geom)
                overlap_ha = _area_ha(intersection)
            except Exception:
                continue

            if overlap_ha > best_overlap_ha:
                best_overlap_ha = overlap_ha
                best_props = con_props

        if best_props is None or best_overlap_ha <= 0:
            results.append(_unattributed(feat, patch_area_ha))
            continue

        overlap_pct = round((best_overlap_ha / patch_area_ha) * 100, 2) if patch_area_ha > 0 else 0.0
        loss_ha = feat["properties"].get("area_ha", patch_area_ha)
        # Carbon is proportional to overlap fraction
        tco2_loss = round(loss_ha * (overlap_pct / 100) * 1000, 2)

        attributed_props = {
            **feat["properties"],
            "concession_id": str(best_props.get("id", "")),
            "company_name": str(best_props.get("company_name", "MOCK_Unknown")),
            "concession_type": str(best_props.get("concession_type", "")),
            "province": str(best_props.get("province", "")),
            "overlap_ha": round(best_overlap_ha, 4),
            "overlap_pct": overlap_pct,
            "tco2_loss": tco2_loss,
            "attributed": True,
        }

        results.append({
            "type": "Feature",
            "geometry": feat["geometry"],
            "properties": attributed_props,
        })

    return results


def _unattributed(feat: dict[str, Any], area_ha: float | None = None) -> dict[str, Any]:
    """Return feature annotated as Unattributed."""
    props = {**feat.get("properties", {})}
    area_ha_val: float = area_ha if area_ha is not None else float(props.get("area_ha", 0.0))


    props.update({
        "concession_id": None,
        "company_name": "Unattributed",
        "concession_type": None,
        "province": None,
        "overlap_ha": 0.0,
        "overlap_pct": 0.0,
        "tco2_loss": round(area_ha_val * 1000, 2),
        "attributed": False,
    })
    return {
        "type": "Feature",
        "geometry": feat.get("geometry"),
        "properties": props,
    }
