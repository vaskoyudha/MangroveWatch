"""
Spectral index computation for mangrove detection.

CMRI (Combined Mangrove Recognition Index): NDVI - NDWI
MVI (Mangrove Vegetation Index): (NIR - Green) / (SWIR1 - Green)  [Baloloy et al. 2020]
"""

from __future__ import annotations

from typing import Any

import ee


def compute_cmri(image: ee.Image) -> ee.Image:
    """
    Compute CMRI = NDVI - NDWI.

    NDVI = (NIR - Red) / (NIR + Red)
    NDWI = (Green - NIR) / (Green + NIR)
    CMRI = NDVI - NDWI

    Bands expected: blue, green, red, nir, swir1, swir2 (scaled 0-1)

    Args:
        image: ee.Image with named bands

    Returns:
        ee.Image with single band 'cmri'
    """
    nir = image.select("nir")
    red = image.select("red")
    green = image.select("green")

    # NDVI: (NIR - Red) / (NIR + Red) — add small epsilon to avoid div by zero
    ndvi_denom = nir.add(red).add(1e-10)
    ndvi = nir.subtract(red).divide(ndvi_denom).rename("ndvi")

    # NDWI: (Green - NIR) / (Green + NIR)
    ndwi_denom = green.add(nir).add(1e-10)
    ndwi = green.subtract(nir).divide(ndwi_denom).rename("ndwi")

    # CMRI = NDVI - NDWI
    cmri = ndvi.subtract(ndwi).rename("cmri")

    # Mask pixels where input bands are all zero (no data)
    valid_mask = image.select("nir").gt(0).Or(image.select("red").gt(0))
    return cmri.updateMask(valid_mask)


def compute_mvi(image: ee.Image) -> ee.Image:
    """
    Compute MVI = (NIR - Green) / (SWIR1 - Green).
    (Baloloy et al. 2020 — Mangrove Vegetation Index for Sentinel-2)

    Division by zero when SWIR1 == Green: masked as invalid.

    Args:
        image: ee.Image with named bands

    Returns:
        ee.Image with single band 'mvi'
    """
    nir = image.select("nir")
    green = image.select("green")
    swir1 = image.select("swir1")

    numerator = nir.subtract(green)
    denominator = swir1.subtract(green)

    # Mask pixels where denominator is near zero (|SWIR1 - Green| < 0.001)
    valid_denom = denominator.abs().gt(0.001)

    mvi = numerator.divide(denominator).rename("mvi")
    return mvi.updateMask(valid_denom)


def compute_indices(composite: dict[str, Any]) -> dict[str, Any]:
    """
    Compute CMRI and MVI for a single quarterly composite dict.

    Args:
        composite: dict from query_sentinel2 with 'image' key (ee.Image)
                   and metadata keys (quarter, year, insufficient_data, etc.)

    Returns:
        New dict with additional keys:
          - 'cmri': ee.Image with band 'cmri'
          - 'mvi': ee.Image with band 'mvi'
          - 'indices_image': ee.Image with both bands combined
    """
    image: ee.Image = composite["image"]

    if composite.get("insufficient_data") or composite.get("image_count", 1) == 0:
        # Return masked images for insufficient data quarters
        mask = ee.Image.constant(0).rename("cmri").updateMask(ee.Image.constant(0))
        return {
            **composite,
            "cmri": mask,
            "mvi": mask.rename("mvi"),
            "indices_image": mask.addBands(mask.rename("mvi")),
        }

    cmri = compute_cmri(image)
    mvi = compute_mvi(image)
    indices_image = cmri.addBands(mvi)

    return {
        **composite,
        "cmri": cmri,
        "mvi": mvi,
        "indices_image": indices_image,
    }


def compute_indices_for_composites(composites: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """
    Compute spectral indices for all quarterly composites.

    Args:
        composites: list of composite dicts from query_sentinel2

    Returns:
        list of composite dicts with CMRI and MVI added
    """
    return [compute_indices(c) for c in composites]
