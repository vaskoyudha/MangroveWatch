"""
Change detection API endpoints.

POST /api/change  — submit async job, returns {job_id, status}
GET  /api/change/{job_id}  — poll job status/result
GET  /api/timeseries  — quarterly time-series aggregates for a bbox
"""

from __future__ import annotations

import asyncio
import time
import uuid
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.analysis.change_detection import detect_changes, aggregate_to_h3
from app.analysis.indices import compute_indices_for_composites
from app.analysis.sentinel import query_sentinel2
from app.models.schemas import JobResponse

router = APIRouter(prefix="/api")

limiter = Limiter(key_func=get_remote_address)

# In-memory job store: job_id -> JobResponse dict
_jobs: dict[str, dict[str, Any]] = {}


def _run_analysis(job_id: str, bbox: list[float], start: str, end: str) -> None:
    """Synchronous analysis runner executed in thread pool."""
    _jobs[job_id]["status"] = "running"
    try:
        sentinel_result = query_sentinel2(bbox, start, end)
        composites_with_indices = compute_indices_for_composites(
            sentinel_result["composites"]
        )
        fc = detect_changes(composites_with_indices, bbox)

        # Build time-series summary from features
        ts = _build_timeseries(fc["features"])

        _jobs[job_id]["status"] = "complete"
        _jobs[job_id]["result"] = {
            **fc,
            "timeseries": ts,
            "h3_features": aggregate_to_h3(fc["features"]),
        }
    except ValueError as exc:
        _jobs[job_id]["status"] = "error"
        _jobs[job_id]["error"] = str(exc)
    except Exception as exc:
        _jobs[job_id]["status"] = "error"
        _jobs[job_id]["error"] = f"Analysis failed: {type(exc).__name__}: {exc}"


def _build_timeseries(features: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """Aggregate features to per-quarter time-series summary."""
    by_quarter: dict[str, dict[str, float]] = {}

    for feat in features:
        q = feat["properties"].get("quarter", "unknown")
        ct = feat["properties"].get("change_type", "stable")
        ha = feat["properties"].get("area_ha", 0.0)

        if q not in by_quarter:
            by_quarter[q] = {"loss_ha": 0.0, "gain_ha": 0.0}

        if ct == "loss":
            by_quarter[q]["loss_ha"] += ha
        elif ct == "gain":
            by_quarter[q]["gain_ha"] += ha

    result = []
    for quarter, vals in sorted(by_quarter.items()):
        loss = round(vals["loss_ha"], 4)
        gain = round(vals["gain_ha"], 4)
        result.append({
            "quarter": quarter,
            "loss_ha": loss,
            "gain_ha": gain,
            "net_ha": round(gain - loss, 4),
            "tco2_loss": round(loss * 1000, 2),
        })
    return result


@router.post("/change", response_model=JobResponse)
@limiter.limit("10/minute")
async def submit_change_job(
    request: Request,
    bbox: str = Query(..., description="Bounding box as 'west,south,east,north'"),
    start: str = Query(..., description="Start date ISO format (YYYY-MM-DD)"),
    end: str = Query(..., description="End date ISO format (YYYY-MM-DD)"),
) -> JobResponse:
    """
    Submit an async change detection job.
    Returns job_id immediately; poll GET /api/change/{job_id} for results.
    """
    try:
        coords = [float(x) for x in bbox.split(",")]
        if len(coords) != 4:
            raise ValueError("bbox must have 4 values")
    except (ValueError, AttributeError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid bbox: {exc}") from exc

    job_id = str(uuid.uuid4())
    _jobs[job_id] = {
        "job_id": job_id,
        "status": "pending",
        "result": None,
        "error": None,
        "created_at": time.time(),
    }

    # Run in thread pool so we don't block the event loop
    loop = asyncio.get_event_loop()
    loop.run_in_executor(None, _run_analysis, job_id, coords, start, end)

    return JobResponse(job_id=job_id, status="pending")


@router.get("/change/{job_id}", response_model=JobResponse)
async def get_change_job(job_id: str) -> JobResponse:
    """Poll change detection job status and retrieve result when complete."""
    job = _jobs.get(job_id)
    if not job:
        raise HTTPException(status_code=404, detail=f"Job {job_id!r} not found")

    return JobResponse(
        job_id=job["job_id"],
        status=job["status"],
        result=job.get("result"),
        error=job.get("error"),
    )


@router.get("/timeseries")
@limiter.limit("10/minute")
async def get_timeseries(
    request: Request,
    bbox: str = Query(..., description="Bounding box as 'west,south,east,north'"),
    start: str = Query(default="2020-01-01", description="Start date ISO format"),
    end: str = Query(default="2024-12-31", description="End date ISO format"),
) -> dict[str, Any]:
    """
    Return quarterly time-series aggregates for a bbox (synchronous, small AOI recommended).
    Runs full analysis inline — expect 30-90s for GEE compute.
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
        ts = _build_timeseries(fc["features"])
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(status_code=500, detail=f"Analysis failed: {exc}") from exc

    return {
        "type": "timeseries",
        "bbox": coords,
        "start": start,
        "end": end,
        "quarters": ts,
        "metadata": fc.get("metadata", {}),
    }
