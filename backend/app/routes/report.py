"""
Report generation API endpoints.

GET /api/report?bbox=&start=&end=&format=html|pdf

Aggregates change detection + attribution + carbon data, then renders
either a self-contained HTML report or a PDF (via pyppeteer).

Report IDs are deterministic (sha256 of bbox+start+end) so the same
parameters always produce the same shareable URL.
"""

from __future__ import annotations

import hashlib
import json
import logging
from typing import Any

from fastapi import APIRouter, HTTPException, Query, Request
from fastapi.responses import HTMLResponse, Response
from slowapi import Limiter
from slowapi.util import get_remote_address

from app.analysis.attribution import attribute_changes
from app.analysis.change_detection import detect_changes
from app.analysis.indices import compute_indices_for_composites
from app.analysis.sentinel import query_sentinel2
from app.reports.html_template import render_html_report

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/api", tags=["report"])
limiter = Limiter(key_func=get_remote_address)


def _make_report_id(bbox: list[float], start: str, end: str) -> str:
    """Deterministic report ID from bbox + date range."""
    key = json.dumps({"bbox": bbox, "start": start, "end": end}, sort_keys=True)
    return hashlib.sha256(key.encode()).hexdigest()[:16]


async def _gather_data(
    bbox: list[float], start: str, end: str
) -> tuple[list[dict[str, Any]], list[dict[str, Any]], list[dict[str, Any]]]:
    """
    Run GEE analysis and attribution, return (change_features, timeseries, carbon_summary).
    Raises HTTPException on analysis failure.
    """
    try:
        sentinel_result = query_sentinel2(bbox, start, end)
        composites_with_indices = compute_indices_for_composites(
            sentinel_result["composites"]
        )
        fc = detect_changes(composites_with_indices, bbox)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc
    except Exception as exc:
        raise HTTPException(
            status_code=500, detail=f"GEE analysis failed: {type(exc).__name__}: {exc}"
        ) from exc

    change_features: list[dict[str, Any]] = fc.get("features", [])

    # Build timeseries from change features grouped by quarter
    quarters_map: dict[str, dict[str, float]] = {}
    for feat in change_features:
        props = feat.get("properties", {})
        q = props.get("quarter", "unknown")
        ct = props.get("change_type", "")
        ha = float(props.get("area_ha", 0.0))
        if q not in quarters_map:
            quarters_map[q] = {"loss_ha": 0.0, "gain_ha": 0.0}
        if ct == "loss":
            quarters_map[q]["loss_ha"] += ha
        elif ct == "gain":
            quarters_map[q]["gain_ha"] += ha

    timeseries = [
        {
            "quarter": q,
            "loss_ha": round(v["loss_ha"], 4),
            "gain_ha": round(v["gain_ha"], 4),
            "net_ha": round(v["gain_ha"] - v["loss_ha"], 4),
            "tco2_loss": round(v["loss_ha"] * 1000.0, 2),
        }
        for q, v in sorted(quarters_map.items())
    ]

    # Attribution on loss features only
    loss_features = [
        f for f in change_features
        if f.get("properties", {}).get("change_type") == "loss"
    ]
    attributed = attribute_changes(loss_features)

    # Build per-company carbon summary
    carbon_by_company: dict[str, dict[str, Any]] = {}
    for feat in attributed:
        props = feat.get("properties", {})
        company = props.get("company_name", "Unattributed")
        tco2 = float(props.get("tco2_loss", 0.0))
        overlap_ha = float(props.get("overlap_ha", props.get("area_ha", 0.0)))
        if company not in carbon_by_company:
            carbon_by_company[company] = {
                "company_name": company,
                "concession_type": props.get("concession_type"),
                "total_loss_ha": 0.0,
                "total_tco2": 0.0,
                "patch_count": 0,
            }
        carbon_by_company[company]["total_loss_ha"] += overlap_ha
        carbon_by_company[company]["total_tco2"] += tco2
        carbon_by_company[company]["patch_count"] += 1

    for entry in carbon_by_company.values():
        entry["total_loss_ha"] = round(entry["total_loss_ha"], 4)
        entry["total_tco2"] = round(entry["total_tco2"], 2)

    carbon_summary = sorted(
        carbon_by_company.values(),
        key=lambda x: x["total_tco2"],
        reverse=True,
    )

    return change_features, timeseries, carbon_summary


@router.get("/report")
@limiter.limit("5/minute")
async def get_report(
    request: Request,
    bbox: str = Query(..., description="Bounding box as 'west,south,east,north'"),
    start: str = Query(..., description="Start date ISO format (YYYY-MM-DD)"),
    end: str = Query(..., description="End date ISO format (YYYY-MM-DD)"),
    format: str = Query("html", description="Output format: 'html' or 'pdf'"),
) -> Response:
    """
    Generate a shareable MangroveWatch report for the given AOI and date range.

    - format=html (default): returns self-contained HTML, shareable by URL
    - format=pdf: returns PDF bytes (application/pdf)

    Note: Runs full GEE analysis (30-90s). Heavy endpoint, rate-limited to 5/min.
    """
    # Parse and validate bbox
    try:
        coords = [float(x) for x in bbox.split(",")]
        if len(coords) != 4:
            raise ValueError("bbox must have 4 values")
    except (ValueError, AttributeError) as exc:
        raise HTTPException(status_code=422, detail=f"Invalid bbox: {exc}") from exc

    output_format = format.lower().strip()
    if output_format not in ("html", "pdf"):
        raise HTTPException(status_code=422, detail="format must be 'html' or 'pdf'")

    report_id = _make_report_id(coords, start, end)

    change_features, timeseries, carbon_summary = await _gather_data(coords, start, end)

    html = render_html_report(
        bbox=coords,
        start=start,
        end=end,
        report_id=report_id,
        change_features=change_features,
        timeseries=timeseries,
        carbon_summary=carbon_summary,
    )

    if output_format == "html":
        return HTMLResponse(
            content=html,
            status_code=200,
            headers={
                "Content-Disposition": f'inline; filename="mangrove-report-{report_id}.html"',
                "Cache-Control": "public, max-age=3600",
            },
        )

    # PDF path
    try:
        from app.reports.pdf_generator import render_pdf

        pdf_bytes = await render_pdf(html)
    except RuntimeError as exc:
        logger.warning("PDF generation unavailable: %s", exc)
        raise HTTPException(
            status_code=503,
            detail=f"PDF generation unavailable: {exc}. Use format=html instead.",
        ) from exc

    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": f'attachment; filename="mangrove-report-{report_id}.pdf"',
            "Cache-Control": "public, max-age=3600",
        },
    )
