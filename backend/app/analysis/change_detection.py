"""
Change detection engine: temporal differencing + threshold classification.

Computes LOSS/GAIN/STABLE from consecutive CMRI quarterly composites.
Vectorizes raster results and aggregates to H3 cells.
"""

from __future__ import annotations

import json
from typing import Any

import ee
import h3

from app.config import settings

# Default CMRI change thresholds (configurable)
CMRI_LOSS_THRESHOLD = -0.3   # CMRI delta < this → LOSS
CMRI_GAIN_THRESHOLD = 0.3    # CMRI delta > this → GAIN

# H3 resolution for overview aggregation
H3_RESOLUTION = 7

# Minimum area (ha) for vectorized change patches to reduce noise
MIN_PATCH_AREA_HA = 0.5

# Maximum error for reduceToVectors (metres)
REDUCE_MAX_ERROR = 30


def _classify_change(delta: ee.Image, aoi: ee.Geometry) -> ee.Image:
    """
    Classify CMRI delta into LOSS (-1), STABLE (0), GAIN (1).

    Args:
        delta: ee.Image with band 'cmri_delta'
        aoi: ee.Geometry for clipping

    Returns:
        ee.Image with band 'change_class' (Int8: -1=loss, 0=stable, 1=gain)
    """
    loss = delta.lt(CMRI_LOSS_THRESHOLD)
    gain = delta.gt(CMRI_GAIN_THRESHOLD)

    # Build classified image: -1 for loss, 1 for gain, 0 for stable
    change_class = (
        ee.Image(0)
        .where(loss, ee.Image(-1))
        .where(gain, ee.Image(1))
        .rename("change_class")
        .clip(aoi)
        .toInt8()
    )

    # Only keep pixels that had valid CMRI in both periods
    valid = delta.mask()
    return change_class.updateMask(valid)


def _vectorize_change(
    change_image: ee.Image,
    cmri_delta: ee.Image,
    aoi: ee.Geometry,
    year: int,
    quarter: int,
) -> list[dict[str, Any]]:
    """
    Convert raster change image to GeoJSON features.
    Uses ee.Image.reduceToVectors with pixelArea for area calculation.

    Args:
        change_image: classified image (-1/0/1)
        cmri_delta: CMRI delta image for average delta per patch
        aoi: AOI geometry
        year, quarter: temporal label for features

    Returns:
        list of GeoJSON feature dicts
    """
    # Only vectorize loss and gain (skip stable=0 for performance)
    loss_gain = change_image.neq(0).selfMask()

    # Combine change class + cmri_delta into one image for reduction
    combined = change_image.addBands(cmri_delta.rename("cmri_delta")).addBands(
        ee.Image.pixelArea().rename("area_m2")
    )

    try:
        vectors = combined.reduceToVectors(
            reducer=ee.Reducer.mean().combine(
                ee.Reducer.sum().unweighted(), sharedInputs=True
            ),
            geometry=aoi,
            scale=10,  # Sentinel-2 native resolution
            maxPixels=1e8,
            bestEffort=True,
            geometryType="polygon",
            eightConnected=False,
            labelProperty="change_class",
            maxError=REDUCE_MAX_ERROR,
        )

        features_info = vectors.getInfo()
        if not features_info or not features_info.get("features"):
            return []

        quarter_label = f"{year}-Q{quarter}"
        results = []

        for feat in features_info["features"]:
            props = feat.get("properties", {})
            change_type_val = props.get("change_class", 0)

            if change_type_val == 0:
                continue  # skip stable

            area_m2 = props.get("sum_area_m2", 0) or 0
            area_ha = area_m2 / 10000

            if area_ha < MIN_PATCH_AREA_HA:
                continue  # filter tiny noise patches

            change_type = "loss" if change_type_val < 0 else "gain"
            cmri_delta_val = props.get("mean_cmri_delta", 0) or 0

            # Compute H3 index from centroid
            geom = feat.get("geometry", {})
            h3_index = _compute_h3_index(geom)

            results.append({
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "change_type": change_type,
                    "area_ha": round(area_ha, 4),
                    "quarter": quarter_label,
                    "cmri_delta": round(float(cmri_delta_val), 4),
                    "h3_index": h3_index,
                    "year": year,
                    "quarter_num": quarter,
                },
            })

        return results

    except Exception:
        return []


def _compute_h3_index(geometry: dict) -> str:
    """Compute H3 cell index from GeoJSON geometry centroid."""
    try:
        coords = geometry.get("coordinates", [])
        geom_type = geometry.get("type", "")

        if geom_type == "Polygon" and coords:
            # Average ring coordinates for centroid approximation
            ring = coords[0]
            if ring:
                lng = sum(p[0] for p in ring) / len(ring)
                lat = sum(p[1] for p in ring) / len(ring)
                return h3.latlng_to_cell(lat, lng, H3_RESOLUTION)
    except Exception:
        pass
    return ""


def detect_changes(
    composites_with_indices: list[dict[str, Any]],
    aoi_bbox: list[float],
    loss_threshold: float = CMRI_LOSS_THRESHOLD,
    gain_threshold: float = CMRI_GAIN_THRESHOLD,
) -> dict[str, Any]:
    """
    Detect mangrove changes from consecutive quarterly composites.

    Compares CMRI between each consecutive pair of quarterly composites,
    classifies pixels as LOSS/GAIN/STABLE, vectorizes results, and
    aggregates to H3 hexagons.

    Args:
        composites_with_indices: list of dicts from compute_indices_for_composites()
                                 must be sorted chronologically
        aoi_bbox: [west, south, east, north]
        loss_threshold: CMRI delta threshold for LOSS (negative value)
        gain_threshold: CMRI delta threshold for GAIN (positive value)

    Returns:
        GeoJSON FeatureCollection dict with metadata
    """
    west, south, east, north = aoi_bbox
    aoi = ee.Geometry.Rectangle([west, south, east, north])

    # Sort composites chronologically
    sorted_composites = sorted(
        composites_with_indices,
        key=lambda c: (c["year"], c["quarter"])
    )

    all_features = []
    quarters_analyzed = 0
    insufficient_quarters = 0

    for i in range(1, len(sorted_composites)):
        prev = sorted_composites[i - 1]
        curr = sorted_composites[i]

        # Skip pairs where either quarter has insufficient data
        if prev.get("insufficient_data") or curr.get("insufficient_data"):
            insufficient_quarters += 1
            continue

        prev_cmri: ee.Image = prev["cmri"]
        curr_cmri: ee.Image = curr["cmri"]

        # Compute CMRI delta (current - previous)
        delta = curr_cmri.subtract(prev_cmri).rename("cmri_delta")

        # Classify change
        change_image = _classify_change(delta, aoi)

        # Override thresholds if custom ones provided
        if loss_threshold != CMRI_LOSS_THRESHOLD or gain_threshold != CMRI_GAIN_THRESHOLD:
            loss_mask = delta.lt(loss_threshold)
            gain_mask = delta.gt(gain_threshold)
            change_image = (
                ee.Image(0)
                .where(loss_mask, ee.Image(-1))
                .where(gain_mask, ee.Image(1))
                .rename("change_class")
                .clip(aoi)
                .toInt8()
                .updateMask(delta.mask())
            )

        # Vectorize (this calls GEE getInfo — heavy operation)
        features = _vectorize_change(
            change_image, delta, aoi,
            year=curr["year"],
            quarter=curr["quarter"]
        )

        all_features.extend(features)
        quarters_analyzed += 1

    return {
        "type": "FeatureCollection",
        "features": all_features,
        "metadata": {
            "quarters_analyzed": quarters_analyzed,
            "insufficient_quarters": insufficient_quarters,
            "total_features": len(all_features),
            "h3_resolution": H3_RESOLUTION,
            "loss_threshold": loss_threshold,
            "gain_threshold": gain_threshold,
            "aoi_bbox": aoi_bbox,
        },
    }


def aggregate_to_h3(features: list[dict[str, Any]], resolution: int = H3_RESOLUTION) -> list[dict[str, Any]]:
    """
    Aggregate change features by H3 cell.

    Returns one feature per H3 cell with summed area_ha, dominant change_type,
    and count of change events.
    """
    cells: dict[str, dict[str, Any]] = {}

    for feat in features:
        h3_index = feat["properties"].get("h3_index", "")
        if not h3_index:
            continue

        change_type = feat["properties"]["change_type"]
        area_ha = feat["properties"]["area_ha"]

        if h3_index not in cells:
            # Get H3 cell boundary as GeoJSON polygon
            try:
                boundary = h3.cell_to_boundary(h3_index)
                coords = [[lng, lat] for lat, lng in boundary]
                coords.append(coords[0])  # Close ring
                geom = {"type": "Polygon", "coordinates": [coords]}
            except Exception:
                geom = feat["geometry"]

            cells[h3_index] = {
                "type": "Feature",
                "geometry": geom,
                "properties": {
                    "h3_index": h3_index,
                    "loss_ha": 0.0,
                    "gain_ha": 0.0,
                    "event_count": 0,
                },
            }

        if change_type == "loss":
            cells[h3_index]["properties"]["loss_ha"] += area_ha
        elif change_type == "gain":
            cells[h3_index]["properties"]["gain_ha"] += area_ha
        cells[h3_index]["properties"]["event_count"] += 1

    # Set dominant change_type
    for cell in cells.values():
        loss = cell["properties"]["loss_ha"]
        gain = cell["properties"]["gain_ha"]
        cell["properties"]["change_type"] = "loss" if loss >= gain else "gain"
        cell["properties"]["net_ha"] = round(gain - loss, 4)
        cell["properties"]["loss_ha"] = round(loss, 4)
        cell["properties"]["gain_ha"] = round(gain, 4)

    return list(cells.values())
