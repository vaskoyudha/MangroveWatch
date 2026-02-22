"""
HTML report generator for MangroveWatch.

Produces a self-contained, portable HTML file with:
- All CSS inline (no external stylesheets)
- Static map thumbnail as base64 PNG
- Time-series chart as base64 SVG via matplotlib
- Attribution table with carbon estimates
- Mandatory MOCK DATA disclaimer
"""

from __future__ import annotations

import base64
import io
import math
from datetime import datetime, timezone
from typing import Any

from jinja2 import Environment

try:
    import matplotlib

    matplotlib.use("Agg")
    import matplotlib.pyplot as plt

    _MPL_AVAILABLE = True
except ImportError:
    _MPL_AVAILABLE = False


# ── Jinja2 template ────────────────────────────────────────────────────────────

_TEMPLATE_SOURCE = """<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>MangroveWatch Report — {{ start }} to {{ end }}</title>
<style>
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { font-family: 'Segoe UI', system-ui, sans-serif; background: #f8fafc; color: #1e293b; font-size: 14px; line-height: 1.5; }
  .page { max-width: 860px; margin: 0 auto; background: #fff; }

  /* ── Header ── */
  .header { background: linear-gradient(135deg, #064e3b 0%, #065f46 60%, #047857 100%); color: #fff; padding: 32px 40px 28px; }
  .header h1 { font-size: 26px; font-weight: 700; letter-spacing: -0.5px; }
  .header .subtitle { font-size: 13px; color: #a7f3d0; margin-top: 6px; }
  .header .meta { margin-top: 14px; display: flex; gap: 24px; font-size: 12px; color: #d1fae5; }
  .header .meta strong { color: #fff; }

  /* ── Disclaimer ── */
  .disclaimer-banner {
    background: #fffbeb; border-bottom: 2px solid #fcd34d;
    padding: 10px 40px; font-size: 12px; color: #92400e; font-weight: 500;
  }
  .disclaimer-banner strong { color: #78350f; }

  /* ── Body ── */
  .body { padding: 32px 40px; display: flex; flex-direction: column; gap: 32px; }

  /* ── Section titles ── */
  .section-title {
    font-size: 11px; font-weight: 700; color: #64748b;
    text-transform: uppercase; letter-spacing: 0.08em;
    margin-bottom: 12px; padding-bottom: 6px;
    border-bottom: 1px solid #e2e8f0;
  }

  /* ── Summary cards ── */
  .summary-grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; }
  .stat-card { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 14px 16px; }
  .stat-card .label { font-size: 11px; color: #94a3b8; margin-bottom: 4px; }
  .stat-card .value { font-size: 20px; font-weight: 700; }
  .stat-card.loss .value { color: #ef4444; }
  .stat-card.gain .value { color: #22c55e; }
  .stat-card.net .value { color: #475569; }
  .stat-card.carbon .value { color: #b45309; }

  /* ── Map thumbnail ── */
  .map-figure { border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; background: #e0f2fe; }
  .map-figure img { width: 100%; display: block; max-height: 320px; object-fit: cover; }
  .map-figure figcaption { padding: 8px 12px; font-size: 11px; color: #64748b; background: #f8fafc; border-top: 1px solid #e2e8f0; }

  /* ── Chart ── */
  .chart-wrap { border: 1px solid #e2e8f0; border-radius: 8px; overflow: hidden; }
  .chart-wrap img { width: 100%; display: block; }

  /* ── Attribution table ── */
  .attr-table { width: 100%; border-collapse: collapse; font-size: 13px; }
  .attr-table th { background: #f1f5f9; padding: 8px 12px; text-align: left; font-size: 11px; color: #64748b; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; border-bottom: 2px solid #e2e8f0; }
  .attr-table td { padding: 8px 12px; border-bottom: 1px solid #f1f5f9; }
  .attr-table tr:last-child td { border-bottom: none; }
  .attr-table .loss-cell { color: #ef4444; font-weight: 600; }
  .attr-table .carbon-cell { color: #b45309; font-weight: 600; }
  .attr-table .company-cell { font-weight: 500; color: #1e40af; }
  .attr-table .unattr { color: #94a3b8; }

  /* ── Methodology ── */
  .methodology { background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 16px 20px; font-size: 12px; color: #475569; line-height: 1.7; }
  .methodology ul { margin: 8px 0 0 18px; }

  /* ── Footer ── */
  .footer { background: #1e293b; color: #94a3b8; padding: 20px 40px; font-size: 11px; display: flex; justify-content: space-between; align-items: center; }
  .footer .brand { font-weight: 600; color: #e2e8f0; }

  @media print {
    body { background: #fff; }
    .page { box-shadow: none; }
  }
</style>
</head>
<body>
<div class="page">

  <!-- ── Disclaimer banner ── -->
  <div class="disclaimer-banner">
    ⚠ <strong>MOCK DATA WARNING</strong> — This report uses synthetic concession boundaries and simulated GEE analysis.
    No real company is implicated. Results are for demonstration purposes only.
  </div>

  <!-- ── Header ── -->
  <header class="header">
    <h1>🌿 MangroveWatch</h1>
    <div class="subtitle">Sentinel-2 Mangrove Change Detection Report · Indonesia</div>
    <div class="meta">
      <span><strong>Period:</strong> {{ start }} → {{ end }}</span>
      <span><strong>AOI:</strong> {{ bbox_str }}</span>
      <span><strong>Generated:</strong> {{ generated_at }}</span>
      <span><strong>Report ID:</strong> {{ report_id }}</span>
    </div>
  </header>

  <div class="body">

    <!-- ── Executive Summary ── -->
    <section>
      <div class="section-title">Executive Summary</div>
      <div class="summary-grid">
        <div class="stat-card loss">
          <div class="label">Mangrove Loss</div>
          <div class="value">{{ total_loss_ha | round(1) }} ha</div>
        </div>
        <div class="stat-card gain">
          <div class="label">Mangrove Gain</div>
          <div class="value">{{ total_gain_ha | round(1) }} ha</div>
        </div>
        <div class="stat-card net">
          <div class="label">Net Change</div>
          <div class="value">{{ net_ha | round(1) }} ha</div>
        </div>
        <div class="stat-card carbon">
          <div class="label">CO₂ Loss</div>
          <div class="value">{{ tco2_formatted }}</div>
        </div>
      </div>
    </section>

    <!-- ── Static map thumbnail ── -->
    {% if map_b64 %}
    <section>
      <div class="section-title">Area of Interest</div>
      <figure class="map-figure">
        <img src="data:image/png;base64,{{ map_b64 }}" alt="AOI map thumbnail" />
        <figcaption>Bounding box: {{ bbox_str }} · Red = Loss, Green = Gain</figcaption>
      </figure>
    </section>
    {% endif %}

    <!-- ── Time-series chart ── -->
    {% if chart_b64 %}
    <section>
      <div class="section-title">Quarterly Change Trend</div>
      <div class="chart-wrap">
        <img src="data:image/svg+xml;base64,{{ chart_b64 }}" alt="Quarterly loss/gain chart" />
      </div>
    </section>
    {% endif %}

    <!-- ── Attribution table ── -->
    {% if carbon_summary %}
    <section>
      <div class="section-title">Deforestation Attribution (Mock Concessions)</div>
      <table class="attr-table">
        <thead>
          <tr>
            <th>#</th>
            <th>Company (MOCK)</th>
            <th>Concession Type</th>
            <th>Loss Area</th>
            <th>CO₂ Loss</th>
            <th>Patches</th>
          </tr>
        </thead>
        <tbody>
          {% for row in carbon_summary %}
          <tr>
            <td>{{ loop.index }}</td>
            <td class="{% if row.company_name == 'Unattributed' %}unattr{% else %}company-cell{% endif %}">
              {{ row.company_name }}
            </td>
            <td>{{ row.concession_type | default('—') | replace('_', ' ') | title }}</td>
            <td class="loss-cell">{{ row.total_loss_ha | round(2) }} ha</td>
            <td class="carbon-cell">{{ row.total_tco2 | round(0) | int }} tCO₂</td>
            <td>{{ row.patch_count }}</td>
          </tr>
          {% endfor %}
        </tbody>
      </table>
    </section>
    {% endif %}

    <!-- ── Carbon Methodology ── -->
    <section>
      <div class="section-title">Carbon Calculation Methodology</div>
      <div class="methodology">
        <strong>Carbon stock factor:</strong> 1,000 tCO₂/ha (CIFOR/Murdiyarso et al., 2015)<br/>
        <strong>Methodology:</strong> IPCC Wetlands Supplement Tier 1 approach
        <ul>
          <li>Change detection uses CMRI (Combined Mangrove Recognition Index) threshold analysis on Sentinel-2 composites</li>
          <li>Quarterly median composites with s2cloudless cloud masking (≤20% cloud cover)</li>
          <li>Loss classified as patches where CMRI drops below –0.15 between consecutive quarters</li>
          <li>Carbon loss = loss_ha × 1,000 tCO₂/ha (soil + biomass combined)</li>
          <li>Attribution uses spatial intersection of change patches with mock concession boundaries</li>
        </ul>
        <br/>
        <em>⚠ This PoC uses mock concession boundaries and simulated GEE outputs. Not for policy use.</em>
      </div>
    </section>

  </div><!-- /.body -->

  <!-- ── Footer ── -->
  <footer class="footer">
    <div>
      <div class="brand">MangroveWatch</div>
      <div>Sentinel-2 · Google Earth Engine · CIFOR Carbon Factors</div>
    </div>
    <div style="text-align:right;">
      <div>{{ generated_at }}</div>
      <div style="color:#ef4444;font-weight:600;margin-top:2px;">⚠ MOCK DATA — Demo only</div>
    </div>
  </footer>

</div><!-- /.page -->
</body>
</html>
"""

_env = Environment(autoescape=True)
_template = _env.from_string(_TEMPLATE_SOURCE)


# ── Chart generator ────────────────────────────────────────────────────────────

def _make_chart_b64(timeseries: list[dict[str, Any]]) -> str | None:
    """Render quarterly loss/gain bar chart via matplotlib → base64 SVG."""
    if not _MPL_AVAILABLE or not timeseries:
        return None

    quarters = [p["quarter"].replace("-Q", " Q") for p in timeseries]
    losses = [p.get("loss_ha", 0.0) for p in timeseries]
    gains = [p.get("gain_ha", 0.0) for p in timeseries]

    x = range(len(quarters))
    width = 0.38

    fig, ax = plt.subplots(figsize=(8, 2.8))
    ax.bar([xi - width / 2 for xi in x], losses, width=width, color="#ef4444", alpha=0.85, label="Loss")
    ax.bar([xi + width / 2 for xi in x], gains, width=width, color="#22c55e", alpha=0.85, label="Gain")

    ax.set_xticks(list(x))
    ax.set_xticklabels(quarters, rotation=35, ha="right", fontsize=8)
    ax.set_ylabel("Area (ha)", fontsize=9)
    ax.tick_params(axis="y", labelsize=8)
    ax.legend(fontsize=8)
    ax.set_title("Quarterly Mangrove Change", fontsize=10, pad=8)
    ax.spines[["top", "right"]].set_visible(False)
    fig.tight_layout()

    buf = io.BytesIO()
    fig.savefig(buf, format="svg", bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return base64.b64encode(buf.read()).decode("utf-8")


# ── Map thumbnail placeholder ──────────────────────────────────────────────────

def _make_map_b64_placeholder(bbox: list[float]) -> str:
    """
    Generate a simple placeholder map PNG via matplotlib showing the AOI bbox.
    In a real deployment this would call ee.Image.getThumbURL, but for the PoC
    we render a schematic rectangle on a light blue background.
    """
    if not _MPL_AVAILABLE:
        return ""

    west, south, east, north = bbox
    margin_x = max((east - west) * 0.15, 0.5)
    margin_y = max((north - south) * 0.15, 0.5)

    fig, ax = plt.subplots(figsize=(6, 3))
    ax.set_facecolor("#e0f2fe")
    fig.patch.set_facecolor("#e0f2fe")

    # Draw AOI rectangle
    from matplotlib.patches import FancyBboxPatch
    rect = FancyBboxPatch(
        (west, south), east - west, north - south,
        boxstyle="round,pad=0.01",
        linewidth=2, edgecolor="#0369a1", facecolor="#bae6fd", alpha=0.6,
    )
    ax.add_patch(rect)
    ax.text(
        (west + east) / 2, (south + north) / 2,
        "AOI", ha="center", va="center", fontsize=13, color="#0c4a6e", fontweight="bold",
    )

    ax.set_xlim(west - margin_x, east + margin_x)
    ax.set_ylim(south - margin_y, north + margin_y)
    ax.set_xlabel("Longitude", fontsize=8)
    ax.set_ylabel("Latitude", fontsize=8)
    ax.tick_params(labelsize=7)
    ax.spines[["top", "right"]].set_visible(False)
    ax.set_title("Area of Interest · Indonesia", fontsize=9)
    fig.tight_layout()

    buf = io.BytesIO()
    fig.savefig(buf, format="png", dpi=96, bbox_inches="tight")
    plt.close(fig)
    buf.seek(0)
    return base64.b64encode(buf.read()).decode("utf-8")


# ── Public API ─────────────────────────────────────────────────────────────────

def render_html_report(
    bbox: list[float],
    start: str,
    end: str,
    report_id: str,
    change_features: list[dict[str, Any]],
    timeseries: list[dict[str, Any]],
    carbon_summary: list[dict[str, Any]],
) -> str:
    """
    Render a complete self-contained HTML report string.

    Args:
        bbox: [west, south, east, north]
        start: ISO date string
        end: ISO date string
        report_id: unique identifier for this report
        change_features: list of GeoJSON features with change_type / area_ha
        timeseries: list of TimeSeriesPoint dicts
        carbon_summary: per-company attribution summary from attribution endpoint

    Returns:
        HTML string (self-contained, no external resources)
    """
    total_loss_ha = sum(
        f["properties"].get("area_ha", 0.0)
        for f in change_features
        if f.get("properties", {}).get("change_type") == "loss"
    )
    total_gain_ha = sum(
        f["properties"].get("area_ha", 0.0)
        for f in change_features
        if f.get("properties", {}).get("change_type") == "gain"
    )
    total_tco2 = sum(e.get("total_tco2", 0.0) for e in carbon_summary)
    net_ha = total_gain_ha - total_loss_ha

    # Format carbon display
    if total_tco2 >= 1000:
        tco2_formatted = f"{total_tco2 / 1000:.1f}k tCO₂"
    else:
        tco2_formatted = f"{math.floor(total_tco2)} tCO₂"

    bbox_str = f"{bbox[0]:.2f}, {bbox[1]:.2f}, {bbox[2]:.2f}, {bbox[3]:.2f}"
    generated_at = datetime.now(tz=timezone.utc).strftime("%Y-%m-%d %H:%M UTC")

    chart_b64 = _make_chart_b64(timeseries)
    map_b64 = _make_map_b64_placeholder(bbox)

    return _template.render(
        start=start,
        end=end,
        bbox_str=bbox_str,
        report_id=report_id,
        generated_at=generated_at,
        total_loss_ha=total_loss_ha,
        total_gain_ha=total_gain_ha,
        net_ha=net_ha,
        tco2_formatted=tco2_formatted,
        carbon_summary=carbon_summary,
        map_b64=map_b64,
        chart_b64=chart_b64,
    )
