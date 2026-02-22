# MangroveWatch 🛰️

> **High-Fidelity Satellite Intelligence for Deforestation Accountability.**  
> MangroveWatch transforms Sentinel-2 time-series data into a real-time carbon accountability pipeline, attributing coastal change detection to concession license holders across the Indonesian archipelago.

[![Python](https://img.shields.io/badge/Python-3.11%2B-3776AB?style=flat-square&logo=python&logoColor=white)](https://www.python.org/)
[![FastAPI](https://img.shields.io/badge/FastAPI-0.110-009688?style=flat-square&logo=fastapi&logoColor=white)](https://fastapi.tiangolo.com/)
[![React](https://img.shields.io/badge/React-18-61DAFB?style=flat-square&logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square&logo=docker&logoColor=white)](https://docs.docker.com/compose/)
[![License](https://img.shields.io/badge/License-MIT-green?style=flat-square)](LICENSE)

---

## 🖥️ Satellite Command Center

| Command Center Initialization | Geospatial Context & Analysis |
|:---:|:---:|
| ![Command center initial state showing analysis controls and layer managers](docs/screenshots/01-initial-load.png) | ![Wide-angle geospatial overview showing the Indonesian archipelago on a dark basemap](docs/screenshots/02-map-loaded.png) |
| **Statistical Attribution Engine** | **High-Resolution Monitoring** |
| ![Detailed results panel showing ha loss, gain, and CO2 emissions per concession](docs/screenshots/03-results-panel.png) | ![Full-screen high-fidelity map centered on Borneo's mangrove corridors](docs/screenshots/04-map-fullscreen.png) |

*Vivid, real-time telemetry from Indonesia’s most critical carbon sinks. MangroveWatch provides the high-definition monitoring required for modern environmental accountability.*

---

## 🔬 Platform Capabilities

MangroveWatch bridges the gap between raw satellite imagery and corporate accountability. By ingesting Sentinel-2 multispectral scenes directly from Google Earth Engine, the platform computes monthly NDVI/NDWI change indices to distinguish mangrove loss, gain, and stable cover with pinpoint accuracy.

Each detected change patch is cross-referenced against official concession boundaries, attributing deforestation events to specific license holders. An integrated carbon accountability pipeline converts area loss into tCO₂e estimates using IPCC-derived factors, generating professional-grade reports for environmental NGOs and journalists.

**Key Intelligence Features:**

- **Precision Change Detection** — Sentinel-2 NDVI + NDWI indices, thresholded into loss, gain, and stable cover classes.
- **Hexagonal Spatial Aggregation** — H3 resolution-7 cells for high-performance frontend rendering via deck.gl.
- **Automated Concession Attribution** — Spatial join of change patches to GeoJSON concession polygons for operator breakdown.
- **Carbon Accountability Pipeline** — Above-ground and below-ground biomass loss calculations in tCO₂e with per-patch telemetry.
- **Dynamic Report Engine** — Jinja2-templated HTML reports rendered to PDF via Pyppeteer for rapid distribution.
- **Interactive Command UI** — MapLibre GL JS basemap, toggleable change layers, time-series slider, and detailed drill-down panels.

---

## 📐 Design & Aesthetic

MangroveWatch adopts a **Satellite Command Center** aesthetic, prioritizing data density and visual clarity for high-stakes environmental monitoring.

- **Visual Identity:** Deep slate backgrounds (`#0a0f0e`) contrasted with high-visibility neon accents (`#00d084`).
- **Typography:** **Syne** for bold, industrial headers; **JetBrains Mono** for precise telemetry and coordinate data.
- **Cartography:** Utilizes the **CARTO Dark Matter** basemap to ensure that hexagonal analysis layers remain the primary focal point.

---

## 🏗️ System Architecture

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

## 🛠️ Tech Stack

| Layer | Technology |
|---|---|
| Satellite Imagery | Google Earth Engine (Sentinel-2 L2A) |
| Backend Framework | FastAPI 0.110 + Uvicorn |
| Geospatial Analysis | Shapely, H3, Pyproj |
| Carbon Model | IPCC Tier 1 biomass factors (custom `carbon_factors.json`) |
| Report Rendering | Jinja2 + Pyppeteer (headless Chromium) |
| Frontend Framework | React 18 + TypeScript + Vite |
| Map Engine | MapLibre GL JS |
| 3D / Hex Layers | deck.gl + H3-js |
| Visualization | Recharts |
| Containerization | Docker Compose (multi-stage builds) |

---

## 🚀 Quick Start

### Prerequisites

- Docker & Docker Compose v2
- A [Google Earth Engine](https://earthengine.google.com/) service account with a downloaded JSON key

### 1 — Clone & Configure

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

### 2 — Deploy the Stack

```bash
docker compose up --build
```

| Service | URL |
|---|---|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| API Documentation | http://localhost:8000/docs |

### 3 — Execute Analysis

1. Navigate to http://localhost:5173
2. Select an **Area of Interest** (e.g., *East Kalimantan*)
3. Define a **date range** for analysis
4. Trigger **Analyze** to compute change-detection hexagons
5. Inspect individual hexagons to access **Drill-Down Panels** for concession attribution
6. Access the **Report Panel** to export a PDF intelligence summary

---

## 🔌 API Reference

All endpoints are prefixed `/api/v1`. Full interactive documentation is available at `/docs`.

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

### Example Request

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

## 📊 Data Sources

| Dataset | Source | Coverage |
|---|---|---|
| Sentinel-2 L2A Multispectral Imagery | Google Earth Engine (`COPERNICUS/S2_SR_HARMONIZED`) | Global, 10 m Resolution |
| Global Mangrove Watch (GMW) 2020 | JAXA / Aberystwyth University | Global Coastline |
| Concession Boundaries | Mock GeoJSON (Demo) — Replace with KLHK / GFW Data | Indonesia |
| Carbon Emission Factors | IPCC 2006 / 2019 Refinement, Tier 1 Tropical Mangrove | Global |

> **Demo Notice:** The included concession boundaries and simulated analysis results are fictional and intended for demonstration only. For production use, integrate licensed concession data from the Indonesian Ministry of Environment and Forestry (KLHK) or [Global Forest Watch](https://www.globalforestwatch.org/).

---

## 💻 Local Development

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

## 📁 Project Structure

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
│   │   ├── api/client.ts        # Axios client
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
├── shared/api-schema.json        # OpenAPI schema
├── docs/screenshots/             # UI screenshots
├── docker-compose.yml
└── .env.example
```

---

## 📄 License

MIT © 2024 Vasco Yudha <vascoyudha1@gmail.com> — see [LICENSE](LICENSE) for full text.

---

[Back to top](#mangrovewatch-🛰️)
