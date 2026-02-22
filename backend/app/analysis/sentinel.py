"""
GEE Sentinel-2 query with s2cloudless cloud masking and quarterly compositing.
"""

from __future__ import annotations

import json
import os
from typing import Any

import ee

from app.gee.connection import get_ee
from app.config import settings

# GMW 2020 baseline path relative to project root
_GMW_PATH = os.path.join(
    os.path.dirname(__file__), "..", "..", "..", "data", "baseline",
    "gmw_2020_indonesia_extent.geojson"
)

# Bands to extract from S2 SR
S2_BANDS = ["B02", "B03", "B04", "B08", "B11", "B12"]
BAND_NAMES = ["blue", "green", "red", "nir", "swir1", "swir2"]

# Cloud probability threshold (%)
CLOUD_PROB_THRESHOLD = 60

# Minimum cloud-free images per quarter to be considered sufficient
MIN_IMAGES_PER_QUARTER = 5

# Quarter date ranges: (start_month, end_month) — inclusive
QUARTERS = {
    1: ("01-01", "03-31"),
    2: ("04-01", "06-30"),
    3: ("07-01", "09-30"),
    4: ("10-01", "12-31"),
}


def _load_gmw_geometry() -> ee.Geometry:
    """Load GMW 2020 baseline as a GEE geometry (union of all features)."""
    with open(_GMW_PATH, "r") as f:
        geojson = json.load(f)

    geometries = []
    for feature in geojson["features"]:
        geom = ee.Geometry(feature["geometry"])
        geometries.append(geom)

    if not geometries:
        raise ValueError("GMW baseline GeoJSON has no features")

    return ee.Geometry.MultiPolygon([g.geometries() if hasattr(g, 'geometries') else g for g in geometries])


def _validate_aoi(bbox: list[float]) -> ee.Geometry.Rectangle:
    """
    Validate AOI size. Raises ValueError if > settings.aoi_max_area_km2.
    Returns ee.Geometry.Rectangle.
    """
    west, south, east, north = bbox
    aoi = ee.Geometry.Rectangle([west, south, east, north])

    # Compute area server-side in m², convert to km²
    area_m2 = aoi.area(maxError=1000).getInfo()
    area_km2 = area_m2 / 1_000_000

    if area_km2 > settings.aoi_max_area_km2:
        raise ValueError(
            f"AOI area {area_km2:.0f} km² exceeds {settings.aoi_max_area_km2:.0f} km² limit. "
            "Please select a smaller area."
        )

    return aoi


def _mask_clouds(image: ee.Image) -> ee.Image:
    """Apply s2cloudless mask: pixels with cloud probability > threshold are masked."""
    cloud_prob = ee.Image(image.get("cloud_prob"))
    cloud_mask = cloud_prob.select("probability").lt(CLOUD_PROB_THRESHOLD)
    return image.updateMask(cloud_mask)


def _build_cloud_masked_collection(aoi: ee.Geometry, start: str, end: str) -> ee.ImageCollection:
    """Join S2 SR with S2 cloud probability and return cloud-masked collection."""
    s2_sr = (
        ee.ImageCollection("COPERNICUS/S2_SR_HARMONIZED")
        .filterBounds(aoi)
        .filterDate(start, end)
        .select(S2_BANDS)
    )

    s2_clouds = (
        ee.ImageCollection("COPERNICUS/S2_CLOUD_PROBABILITY")
        .filterBounds(aoi)
        .filterDate(start, end)
    )

    # Join cloud probability to each S2 image
    join = ee.Join.saveFirst("cloud_prob")
    condition = ee.Filter.equals(
        leftField="system:index",
        rightField="system:index"
    )
    joined = ee.ImageCollection(join.apply(s2_sr, s2_clouds, condition))

    return joined.map(_mask_clouds)


def _build_quarterly_composite(
    collection: ee.ImageCollection,
    year: int,
    quarter: int,
    aoi: ee.Geometry,
    gmw_mask: ee.Geometry,
) -> dict[str, Any]:
    """
    Build a median composite for one quarter. Returns a dict with metadata.
    """
    q_start, q_end = QUARTERS[quarter]
    date_start = f"{year}-{q_start}"
    date_end = f"{year}-{q_end}"

    quarterly = collection.filterDate(date_start, date_end)
    image_count = quarterly.size().getInfo()

    insufficient = image_count < MIN_IMAGES_PER_QUARTER

    if image_count == 0:
        # Return a blank/masked image so pipeline can continue
        composite = ee.Image.constant(0).rename("blue").addBands(
            [ee.Image.constant(0).rename(b) for b in BAND_NAMES[1:]]
        ).clip(aoi).updateMask(ee.Image.constant(0))
    else:
        composite = (
            quarterly
            .median()
            .divide(10000)  # Scale S2 DN to reflectance [0,1]
            .rename(BAND_NAMES)
            .clip(aoi)
            .clipToCollection(ee.FeatureCollection([ee.Feature(gmw_mask)]))
        )

    # Estimate cloud coverage from ratio of masked to total pixels
    total_images = collection.filterDate(
        f"{year}-01-01", f"{year}-12-31"
    ).size().getInfo()
    cloud_coverage_pct = max(0.0, round(100.0 - (image_count / max(total_images, 1) * 100), 1))

    return {
        "quarter": quarter,
        "year": year,
        "image": composite,
        "image_count": image_count,
        "cloud_coverage_pct": cloud_coverage_pct,
        "insufficient_data": insufficient,
        "date_start": date_start,
        "date_end": date_end,
    }


def query_sentinel2(bbox: list[float], start: str, end: str) -> dict[str, Any]:
    """
    Query Sentinel-2 imagery for the given bounding box and date range.

    Args:
        bbox: [west, south, east, north] in WGS84 decimal degrees
        start: ISO date string, e.g. '2023-01-01'
        end: ISO date string, e.g. '2023-12-31'

    Returns:
        dict with:
          - composites: list of quarterly composite dicts
          - bbox: input bbox
          - start: input start
          - end: input end

    Raises:
        ValueError: if AOI exceeds 50,000 km²
        RuntimeError: if GEE is not available
    """
    get_ee()  # Ensure GEE is initialized; raises RuntimeError if not

    aoi = _validate_aoi(bbox)
    gmw_mask = _load_gmw_geometry()

    # Build cloud-masked collection for entire date range (efficient: filter once)
    collection = _build_cloud_masked_collection(aoi, start, end)

    # Determine years in range
    start_year = int(start[:4])
    end_year = int(end[:4])

    composites = []
    for year in range(start_year, end_year + 1):
        for quarter in range(1, 5):
            q_start_month, _ = QUARTERS[quarter]
            q_year_start = f"{year}-{q_start_month}"
            # Only include quarters that overlap the requested date range
            if q_year_start > end or f"{year}-{QUARTERS[quarter][1]}" < start:
                continue
            composite = _build_quarterly_composite(collection, year, quarter, aoi, gmw_mask)
            composites.append(composite)

    return {
        "composites": composites,
        "bbox": bbox,
        "start": start,
        "end": end,
        "total_quarters": len(composites),
    }
