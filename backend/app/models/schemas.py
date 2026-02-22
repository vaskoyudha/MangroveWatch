"""
Shared API type definitions for MangroveWatch.
Pydantic v2 models used by FastAPI endpoints.
"""

from pydantic import BaseModel, Field
from typing import Optional, Literal, Any
from datetime import date


class BBox(BaseModel):
    """Bounding box with validated coordinates."""
    west: float = Field(..., ge=-180, le=180, description="Western longitude")
    south: float = Field(..., ge=-90, le=90, description="Southern latitude")
    east: float = Field(..., ge=-180, le=180, description="Eastern longitude")
    north: float = Field(..., ge=-90, le=90, description="Northern latitude")


class ChangeFeature(BaseModel):
    """GeoJSON Feature for change detection results."""
    type: Literal["Feature"] = "Feature"
    geometry: dict[str, Any] = Field(..., description="GeoJSON geometry object")
    properties: dict[str, Any] = Field(
        ...,
        description="Feature properties (change_type, area_ha, quarter, cmri_delta, h3_index)"
    )


class ChangeFeatureCollection(BaseModel):
    """GeoJSON FeatureCollection for change detection results."""
    type: Literal["FeatureCollection"] = "FeatureCollection"
    features: list[ChangeFeature]
    metadata: dict[str, Any] = Field(default_factory=dict, description="Optional metadata")


class AttributionResult(BaseModel):
    """Spatial attribution result for a single concession."""
    concession_id: Optional[str] = Field(None, description="Concession ID or None")
    company_name: str = Field(..., description="Company name (prefixed with MOCK_ for mock data)")
    concession_type: Optional[str] = Field(None, description="Type of concession")
    overlap_ha: float = Field(..., description="Overlap area in hectares")
    overlap_pct: float = Field(..., description="Overlap percentage")
    tco2_loss: float = Field(..., description="Carbon loss in tCO2")


class CarbonEstimate(BaseModel):
    """Carbon loss estimate."""
    tco2: float = Field(..., description="Total CO2 loss in tonnes")
    factor: float = Field(default=1000.0, description="Conversion factor (tCO2/ha)")
    source: str = Field(default="CIFOR/Murdiyarso et al.", description="Data source")
    methodology: str = Field(default="IPCC Wetlands Supplement Tier 1", description="Methodology")
    loss_ha: float = Field(..., description="Mangrove loss in hectares")


class TimeSeriesPoint(BaseModel):
    """Time series data point."""
    quarter: str = Field(..., description="Quarter in format e.g. '2023-Q1'")
    loss_ha: float = Field(..., description="Loss in hectares")
    gain_ha: float = Field(..., description="Gain in hectares")
    net_ha: float = Field(..., description="Net change in hectares")
    tco2_loss: float = Field(..., description="Carbon loss in tCO2")


class JobResponse(BaseModel):
    """Response for async job status/result."""
    job_id: str = Field(..., description="Unique job identifier")
    status: Literal["pending", "running", "complete", "error"] = Field(
        ..., description="Job status"
    )
    result: Optional[dict[str, Any]] = Field(None, description="Result data if complete")
    error: Optional[str] = Field(None, description="Error message if status is error")


class HealthResponse(BaseModel):
    """Health check response."""
    status: str = Field(..., description="Overall status")
    gee_connected: bool = Field(..., description="Google Earth Engine connection status")
    version: str = Field(..., description="API version")
