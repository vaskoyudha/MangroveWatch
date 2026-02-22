# MangroveWatch

> **Satellite-driven mangrove deforestation intelligence for Indonesia.**  
> Sentinel-2 time-series analysis → change detection → concession attribution → carbon loss → shareable NGO reports.

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

---

## Screenshots

| Initial Load | Map View |
|---|---|
| ![Sidebar with analysis controls and layer toggles](docs/screenshots/01-initial-load.png) | ![Full-screen map with collapsed sidebar](docs/screenshots/02-map-loaded.png) |

*Left: Analysis sidebar with AOI selector, date-range picker, and layer manager. Right: Full-screen MapLibre GL map centered on Borneo and Sulawesi.*

---

## What It Does

MangroveWatch connects satellite imagery to accountability. It ingests Sentinel-2 multispectral scenes from Google Earth Engine, computes monthly NDVI/NDWI change indices over Indonesia's coastline, and runs a pixel-level classification to distinguish mangrove loss, gain, and stable cover.

Each detected change patch is then cross-referenced against company concession boundaries via spatial intersection — attributing deforestation events to specific license holders. A carbon calculator converts area loss into tCO₂e estimates using IPCC-derived above/below-ground biomass factors. The full analysis chain culminates in a downloadable HTML/PDF report ready for environmental NGOs and journalists.

**Key capabilities:**

- **Monthly change detection** — Sentinel-2 NDVI + NDWI indices, thresholded into loss / gain / stable classes
- **Hexagonal spatial aggregation** — H3 resolution-7 cells for performant front-end rendering via deck.gl
- **Concession attribution** — Spatial join of change patches to GeoJSON concession polygons; percentage overlap and area breakdown per operator
- **Carbon accounting** — Above-ground and below-ground biomass loss in tCO₂e; confidence intervals and per-patch breakdowns
- **Report generation** — Jinja2-templated HTML reports rendered to PDF via Pyppeteer; shareable link or download
- **Interactive map** — MapLibre GL JS basemap, toggleable change / concession / baseline layers, time slider, drill-down panel

---

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Browser (Vite / React 18)           │
│  MapLibre GL JS  ·  deck.gl  ·  H3-js  ·  Recharts     │
│  Sidebar Controls → REST calls → Map & Chart updates    │
└──────────────────────────┬──────────────────────────────┘
                           │ HTTP (port 5173 → 8000)
┌──────────────────────────▼──────────────────────────────┐
│                  FastAPI  (Uvicorn, port 8000)           │
│  /change   /attribution   /carbon   /report   /data     │
│                                                         │
│  ┌──────────────┐  ┌─────────────┐  ┌───────────────┐  │
│  │ GEE Analysis │  │  Concession  │  │    Carbon     │  │
│  │ Sentinel-2   │  │ Attribution  │  │  Calculator   │  │
│  │ NDVI/NDWI    │  │ Spatial Join │  │  tCO₂e/ha    │  │
│  └──────┬───────┘  └──────┬──────┘  └──────┬────────┘  │
│         └─────────────────┴─────────────────┘          │
│                    Report Generator                      │
│              Jinja2 HTML → Pyppeteer PDF                │
└──────────────────────────┬──────────────────────────────┘
                           │
        ┌──────────────────▼─────────────────┐
        │     Google Earth Engine API         │
        │  Sentinel-2 L2A · GMW 2020 Mask     │
        └─────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technology |
|---|---|
| Satellite imagery | Google Earth Engine (Sentinel-2 L2A) |
| Backend framework | FastAPI 0.110 + Uvicorn |
| Geospatial analysis | Shapely, H3, Pyproj |
| Carbon model | IPCC Tier 1 biomass factors (custom `carbon_factors.json`) |
| Report rendering | Jinja2 + Pyppeteer (headless Chromium) |
| Frontend framework | React 18 + TypeScript + Vite |
| Map engine | MapLibre GL JS |
| 3-D / hex layers | deck.gl + H3-js |
| Charts | Recharts |
| Containerisation | Docker Compose (multi-stage builds) |

---

## Quick Start

### Prerequisites

- Docker & Docker Compose v2
- A [Google Earth Engine](https://earthengine.google.com/) service account with a downloaded JSON key

### 1 — Clone & configure

```bash
git clone https://github.com/vaskoyudha/MangroveWatch.git
cd MangroveWatch
cp .env.example .env
```

Open `.env` and fill in your GEE credentials:

```dotenv
GEE_SERVICE_ACCOUNT=your-sa@your-project.iam.gserviceaccount.com
GEE_CREDENTIALS_PATH=/run/secrets/gee-key.json
```

Place your GEE JSON key at the path referenced above (or mount it as a Docker secret).

### 2 — Start the stack

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| API docs (Swagger) | http://localhost:8000/docs |

### 3 — Run an analysis

1. Open http://localhost:5173
2. Select an **Area of Interest** from the dropdown (e.g. *East Kalimantan*)
3. Set a **date range** (e.g. Jan 2023 – Dec 2023)
4. Click **Analyze** — the map updates with change-detection hexagons
5. Click any hexagon to open the **Drill-Down Panel** showing concession attribution and carbon estimates
6. Open the **Report Panel** to download a PDF summary

---

## API Reference

All endpoints are prefixed `/api/v1`. Full interactive docs at `/docs`.

| Method | Path | Description |
|---|---|---|
| `GET` | `/health` | Liveness check |
| `POST` | `/change` | Run Sentinel-2 change detection for an AOI + date range |
| `GET` | `/change/{job_id}` | Poll change detection job status |
| `POST` | `/attribution` | Attribute change patches to concession polygons |
| `POST` | `/carbon` | Calculate carbon loss / gain for attributed patches |
| `POST` | `/report` | Generate HTML/PDF report |
| `GET` | `/data/concessions` | List available concession boundaries |
| `GET` | `/data/baseline` | Serve GMW 2020 baseline mangrove extent |

### Example — change detection request

```bash
curl -X POST http://localhost:8000/api/v1/change \
  -H "Content-Type: application/json" \
  -d '{
    "aoi": "east_kalimantan",
    "start_date": "2023-01-01",
    "end_date": "2023-12-31",
    "resolution": 7
  }'
```

---

## Data Sources

| Dataset | Source | Coverage |
|---|---|---|
| Sentinel-2 L2A multispectral imagery | Google Earth Engine (`COPERNICUS/S2_SR_HARMONIZED`) | Global, 10 m resolution |
| Global Mangrove Watch (GMW) 2020 extent | JAXA / Aberystwyth University | Global coastline |
| Concession boundaries | Mock GeoJSON (demo) — replace with KLHK / Global Forest Watch data | Indonesia |
| Carbon emission factors | IPCC 2006 / 2019 refinement, Tier 1 tropical mangrove values | Global |

> **Demo notice:** The included concession boundaries and simulated analysis results are fictional and intended for demonstration only. For production use, integrate licensed concession data from the Indonesian Ministry of Environment and Forestry (KLHK) or [Global Forest Watch](https://www.globalforestwatch.org/).

---

## Local Development (without Docker)

**Backend**

```bash
cd backend
python -m venv .venv
source .venv/bin/activate        # Windows: .venv\Scripts\activate
pip install -e ".[dev]"
uvicorn app.main:app --reload --port 8000
```

**Frontend**

```bash
cd frontend
npm install
npm run dev                      # Vite dev server on :5173
```

---

## Project Structure

```
MangroveWatch/
├── backend/
│   ├── app/
│   │   ├── main.py              # FastAPI app factory
│   │   ├── config.py            # Settings (Pydantic BaseSettings)
│   │   ├── routes/              # change, attribution, carbon, report, data, health
│   │   ├── analysis/            # sentinel.py, indices.py, change_detection.py, attribution.py
│   │   ├── carbon/              # calculator.py
│   │   ├── gee/                 # auth.py, connection.py
│   │   ├── models/              # schemas.py (Pydantic request/response models)
│   │   └── reports/             # html_template.py, pdf_generator.py
│   ├── Dockerfile
│   └── pyproject.toml
├── frontend/
│   ├── src/
│   │   ├── App.tsx
│   │   ├── api/client.ts        # Axios client, typed against shared/api-schema.json
│   │   ├── hooks/useAnalysis.ts # React Query hooks
│   │   ├── types/api.ts         # TypeScript interfaces
│   │   └── components/
│   │       ├── Map.tsx          # MapLibre GL canvas
│   │       ├── Sidebar.tsx      # Collapsible control panel
│   │       ├── layers/          # ChangeLayer, LayerManager (deck.gl)
│   │       ├── controls/        # AOISelector, DateRangePicker, TimeSlider
│   │       └── panels/          # DrillDownPanel, ReportPanel
│   ├── Dockerfile
│   └── package.json
├── data/
│   ├── concessions/mock_concessions.geojson
│   ├── baseline/gmw_2020_indonesia_extent.geojson
│   └── config/carbon_factors.json
├── shared/api-schema.json        # OpenAPI schema shared between back- and frontend
├── docs/screenshots/             # UI screenshots
├── docker-compose.yml
└── .env.example
```

---

## License

MIT © 2024 Vasco Yudha — see [LICENSE](LICENSE) for full text.
