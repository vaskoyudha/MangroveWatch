# MangroveWatch — Indonesian Mangrove Deforestation Tracker

## TL;DR

> **Quick Summary**: Build a proof-of-concept web application that uses Google Earth Engine to analyze 10 years of Sentinel-2 satellite imagery across Indonesia, detecting mangrove loss/gain through spectral index thresholding (CMRI/MVI), overlaying results with mock company concession boundaries for attribution, calculating carbon loss using CIFOR literature values, and generating shareable HTML/PDF reports — all rendered in an interactive MapLibre + deck.gl geospatial dashboard.
> 
> **Deliverables**:
> - Python FastAPI backend with GEE integration for satellite analysis
> - React frontend with MapLibre GL JS + deck.gl interactive map
> - Change detection pipeline (CMRI/MVI spectral indices, s2cloudless masking, quarterly composites)
> - Spatial attribution engine (deforestation ∩ mock concession polygons)
> - Carbon loss calculator (literature-based: ~1,000 tCO2/ha)
> - HTML + PDF report generator with embedded maps and charts
> - Docker Compose deployment for one-command setup
> 
> **Estimated Effort**: Large
> **Parallel Execution**: YES — 4 waves
> **Critical Path**: Project scaffold → GEE pipeline → Change detection API → Map UI → Attribution → Reports → Final QA

---

## Context

### Original Request
Indonesian mangrove deforestation tracker. Sentinel-2 satellite time-series analysis → change detection model identifies mangrove loss/gain per month → geospatial map with drill-down to individual forest patches → NLP pipeline cross-references with company concession maps to attribute deforestation → carbon loss calculator → shareable report generator for environmental NGOs.

### Interview Summary
**Key Discussions**:
- **Audience**: Proof-of-concept/demo, not production SaaS
- **Data realism**: Live GEE pipeline with real Sentinel-2 data — not pre-baked samples
- **NLP simplification**: Full NLP pipeline (IndoBERT, Neo4j) descoped to spatial overlay with mock concessions
- **Carbon approach**: Literature-based estimates (CIFOR ~1,000 tCO2/ha) rather than species-specific allometrics
- **Time range**: 10 years (2016–2026) for compelling narrative, requires robust cloud masking
- **Database**: SQLite + GeoJSON for PoC simplicity
- **Auth**: None — fully open demo
- **Reports**: Both HTML (shareable link) and PDF (downloadable)
- **Deployment**: Docker Compose for reproducibility

**Research Findings**:
- **Spectral indices**: CMRI (NDVI − NDWI) for binary mangrove masking, MVI ((NIR−Green)/(SWIR1−Green)) for Sentinel-2 specific detection (Baloloy et al. 2020)
- **Cloud masking**: s2cloudless (COPERNICUS/S2_CLOUD_PROBABILITY) superior to SCL/QA60 in Indonesia
- **Compositing**: Quarterly medians recommended over monthly due to persistent cloud cover
- **Area calculation**: Must use ee.Image.pixelArea() — never WebMercator area math
- **Frontend mapping**: MapLibre GL JS + deck.gl is industry standard for raster+vector+time-series
- **Carbon data**: CIFOR i-Mangrove dashboard, SOC accounts for 70–90% of total mangrove carbon
- **Report capture**: WebGL headless can produce blank maps — safer to embed static ee.Image.getThumbURL thumbnails in HTML/PDF
- **Reference projects**: GMW planetary_computer_s2_alerts, Blue Ventures GEM, gmw_monitoring_demo

### Metis Review
**Identified Gaps (addressed)**:
- **GEE auth model**: Resolved → backend-only service account; credentials never exposed to frontend
- **Latency/compute**: Resolved → on-demand AOI analysis with strict bbox/time caps + async job pattern + caching
- **Cloud/tide false positives**: Resolved → s2cloudless masking + quarterly median composites + "insufficient data" outcomes
- **Attribution misinterpretation**: Resolved → prominent "MOCK DATA" disclaimers in UI + API + reports; company names prefixed MOCK_
- **Mangrove baseline**: Resolved → use GMW 2020 static baseline layer to constrain analysis to known mangrove extent, reducing false positives
- **Report sections**: Resolved → before/after map, time-series chart, attribution table, carbon summary, methods appendix with parameter transparency
- **Output geometry**: Resolved → H3 aggregates for overview, vector polygons for drill-down, raster mask as intermediate

---

## Work Objectives

### Core Objective
Demonstrate an end-to-end pipeline that transforms Sentinel-2 satellite imagery into actionable mangrove deforestation intelligence — spatially attributed to concessions and quantified in carbon loss — for environmental advocacy.

### Concrete Deliverables
- `backend/` — FastAPI server with GEE integration, analysis endpoints, report generation
- `frontend/` — React + Vite app with MapLibre GL JS + deck.gl interactive map
- `data/` — Mock concession GeoJSON, GMW baseline extent, carbon factor config
- `docker-compose.yml` — One-command deployment of full stack
- `.env.example` — GEE service account credentials template

### Definition of Done
- [x] `docker compose up` starts both backend and frontend without errors
- [x] User can select an AOI on the map and a date range, triggering analysis
- [x] Map displays mangrove change (loss in red, gain in green) with drill-down to H3 cells
- [x] Clicking a cell shows attribution (which mock concession, if any)
- [x] Carbon loss summary panel shows tCO2 estimates
- [x] "Generate Report" produces downloadable PDF and shareable HTML with maps, charts, tables
- [x] Time-series slider/animation shows change over 2016–2026

### Must Have
- Live GEE Sentinel-2 analysis (not pre-baked data)
- s2cloudless cloud masking on all imagery
- Quarterly median compositing for robustness
- Area computed via ee.Image.pixelArea() (never WebMercator projection math)
- GMW 2020 baseline layer constraining analysis to known mangrove extent
- Mock concession overlays with clear MOCK_ prefixes on all company names
- Prominent disclaimers in UI and reports: "This demo uses fictional concession data"
- Carbon calculation using published CIFOR emission factors with parameter transparency
- AOI size cap (max ~50,000 km² per request) and date range validation
- Rate limiting on GEE-backed endpoints
- Docker Compose deployment

### Must NOT Have (Guardrails)
- NO trained ML models (Random Forest, U-Net) — threshold-only for PoC
- NO Sentinel-1 SAR fusion — optical only
- NO real company names or real concession data — mock only
- NO IndoBERT, NER, or NLP entity extraction
- NO Neo4j or graph database
- NO PostgreSQL/PostGIS — SQLite only
- NO user authentication system
- NO over-abstracted utility layers or premature framework extraction
- NO excessive JSDoc/comments (code should be self-documenting)
- NO WebMercator area calculations (use pixelArea)

---

## Verification Strategy

> **ZERO HUMAN INTERVENTION** — ALL verification is agent-executed. No exceptions.

### Test Decision
- **Infrastructure exists**: NO (greenfield)
- **Automated tests**: None (QA scenarios only)
- **Framework**: N/A
- **Approach**: Agent-executed QA scenarios using Playwright (UI), curl (API), and Docker for integration

### QA Policy
Every task MUST include agent-executed QA scenarios.
Evidence saved to `.sisyphus/evidence/task-{N}-{scenario-slug}.{ext}`.

- **Frontend/UI**: Use Playwright (playwright skill) — Navigate, interact, assert DOM, screenshot
- **API/Backend**: Use Bash (curl) — Send requests, assert status + response fields
- **Pipeline**: Use Bash (Python scripts) — Run GEE analysis, verify output format
- **Docker**: Use Bash — docker compose up, health checks, integration verification

---

## Execution Strategy

### Parallel Execution Waves

```
Wave 1 (Foundation — all independent, start immediately):
├── Task 1: Project scaffolding + monorepo structure [quick]
├── Task 2: FastAPI backend skeleton + health endpoint [quick]
├── Task 3: React + Vite frontend scaffold with MapLibre [quick]
├── Task 4: GEE authentication module + connection test [quick]
├── Task 5: Mock concession data generation (GeoJSON) [quick]
├── Task 6: TypeScript/Python type definitions + API schema [quick]
└── Task 7: Docker Compose configuration [quick]

Wave 2 (Core pipeline — after Wave 1):
├── Task 8: GEE Sentinel-2 query + s2cloudless + quarterly composites (depends: 4) [deep]
├── Task 9: Spectral index computation — CMRI + MVI (depends: 8) [deep]
├── Task 10: Change detection engine — threshold + temporal diff (depends: 9) [deep]
├── Task 11: MapLibre base map + Indonesia bounds + layer system (depends: 3) [visual-engineering]
├── Task 12: AOI selector + date range picker UI (depends: 3, 6) [visual-engineering]
└── Task 13: Carbon loss calculator module (depends: 6) [quick]

Wave 3 (Integration + Features — after Wave 2):
├── Task 14: Change detection API endpoints (depends: 10, 2) [unspecified-high]
├── Task 15: Spatial attribution engine — deforestation ∩ concessions (depends: 10, 5) [unspecified-high]
├── Task 16: deck.gl change visualization layer + H3 aggregation (depends: 11, 14) [visual-engineering]
├── Task 17: Time-series animation slider (depends: 16) [visual-engineering]
├── Task 18: Attribution + carbon API endpoints (depends: 15, 13) [unspecified-high]
├── Task 19: Drill-down panel — patch details, attribution, carbon (depends: 16, 18) [visual-engineering]
└── Task 20: Frontend API client + data flow wiring (depends: 12, 14, 18) [unspecified-high]

Wave 4 (Reports + Polish — after Wave 3):
├── Task 21: Report data aggregation endpoint (depends: 18, 14) [unspecified-high]
├── Task 22: HTML report template + static map embedding (depends: 21) [visual-engineering]
├── Task 23: PDF generation via Puppeteer (depends: 22) [unspecified-high]
├── Task 24: Report download UI + share link generation (depends: 22, 23) [visual-engineering]
├── Task 25: Disclaimer banners + MOCK labels throughout UI (depends: 19, 24) [quick]
└── Task 26: Docker Compose integration test + final wiring (depends: 7, all) [unspecified-high]

Wave FINAL (After ALL tasks — independent review, 4 parallel):
├── Task F1: Plan compliance audit (oracle)
├── Task F2: Code quality review (unspecified-high)
├── Task F3: Real manual QA (unspecified-high + playwright)
└── Task F4: Scope fidelity check (deep)

Critical Path: T1 → T4 → T8 → T9 → T10 → T14 → T16 → T17/T19 → T21 → T22 → T23 → T26 → F1-F4
Parallel Speedup: ~65% faster than sequential
Max Concurrent: 7 (Wave 1)
```

### Dependency Matrix

| Task | Blocked By | Blocks |
|------|-----------|--------|
| 1 | — | 2, 3, 4, 5, 6, 7 |
| 2 | 1 | 14, 18 |
| 3 | 1 | 11, 12 |
| 4 | 1 | 8 |
| 5 | 1 | 15 |
| 6 | 1 | 12, 13 |
| 7 | 1 | 26 |
| 8 | 4 | 9 |
| 9 | 8 | 10 |
| 10 | 9 | 14, 15 |
| 11 | 3 | 16 |
| 12 | 3, 6 | 20 |
| 13 | 6 | 18 |
| 14 | 10, 2 | 16, 20, 21 |
| 15 | 10, 5 | 18 |
| 16 | 11, 14 | 17, 19 |
| 17 | 16 | — |
| 18 | 15, 13 | 19, 20, 21 |
| 19 | 16, 18 | 25 |
| 20 | 12, 14, 18 | — |
| 21 | 18, 14 | 22 |
| 22 | 21 | 23, 24 |
| 23 | 22 | 24 |
| 24 | 22, 23 | 25 |
| 25 | 19, 24 | 26 |
| 26 | 7, all | F1-F4 |

### Agent Dispatch Summary

| Wave | Tasks | Categories |
|------|-------|-----------|
| 1 | 7 | T1-T7 → `quick` |
| 2 | 6 | T8-T10 → `deep`, T11-T12 → `visual-engineering`, T13 → `quick` |
| 3 | 7 | T14-T15,T18,T20 → `unspecified-high`, T16-T17,T19 → `visual-engineering` |
| 4 | 6 | T21,T23,T26 → `unspecified-high`, T22,T24 → `visual-engineering`, T25 → `quick` |
| FINAL | 4 | F1 → `oracle`, F2 → `unspecified-high`, F3 → `unspecified-high`, F4 → `deep` |

---

## TODOs

### Wave 1 — Foundation (all start immediately after Task 1)

- [x] 1. Project Scaffolding + Monorepo Structure

  **What to do**:
  - Create root project structure: `backend/`, `frontend/`, `data/`, `shared/`
  - Initialize Python project in `backend/` with `pyproject.toml` (Python 3.11+)
  - Configure deps: `fastapi`, `uvicorn`, `earthengine-api`, `geopandas`, `shapely`, `h3`, `Pillow`
  - Initialize React + Vite project in `frontend/` with TypeScript
  - Configure deps: `maplibre-gl`, `@deck.gl/core`, `@deck.gl/layers`, `@deck.gl/geo-layers`, `h3-js`, `recharts`
  - Create `data/` dir with README, `shared/` for API schema definitions
  - Create `.env.example` with: `GEE_SERVICE_ACCOUNT_EMAIL`, `GEE_PRIVATE_KEY_PATH`
  - Create `.gitignore` (venvs, node_modules, .env, __pycache__, GEE keys)
  - Create root `README.md` with overview + quick-start

  **Must NOT do**: No PostGIS, Neo4j, auth libraries. No deep nested abstractions.

  **Recommended Agent Profile**: `quick` | Skills: [] | Pure scaffolding
  **Parallelization**: Wave 1 lead | Blocks: 2-7 | Blocked By: None

  **References**:
  - FastAPI structure: https://fastapi.tiangolo.com/tutorial/bigger-applications/
  - Vite React TS: https://vitejs.dev/guide/#scaffolding-your-first-vite-project

  **QA Scenarios:**
  ```
  Scenario: Project structure is valid
    Tool: Bash
    Steps: ls backend/pyproject.toml && ls frontend/package.json && ls .env.example && grep GEE .env.example
    Expected: All files exist, GEE vars present
    Evidence: .sisyphus/evidence/task-1-structure.txt
  ```
  **Commit**: YES — `chore(init): scaffold monorepo with backend/frontend/data structure`

- [x] 2. FastAPI Backend Skeleton + Health Endpoint

  **What to do**:
  - Create `backend/app/main.py` with FastAPI app, CORS middleware (allow all for PoC)
  - Create `backend/app/routes/health.py` with `GET /health` → `{"status":"ok","gee_connected":false}`
  - Create `backend/app/config.py` using pydantic-settings (env vars: GEE creds, AOI_MAX_AREA_KM2=50000, RATE_LIMIT_PER_MINUTE=10)
  - Add rate limiting skeleton (slowapi or in-memory counter)
  - Create `backend/run.py`: `uvicorn app.main:app --reload --port 8000`

  **Must NOT do**: No auth middleware. No GEE connection yet (Task 4).

  **Recommended Agent Profile**: `quick` | Skills: []
  **Parallelization**: Wave 1 | Blocks: 14, 18 | Blocked By: 1

  **References**:
  - FastAPI CORS: https://fastapi.tiangolo.com/tutorial/cors/
  - slowapi: https://github.com/laurentS/slowapi

  **QA Scenarios:**
  ```
  Scenario: Health endpoint responds
    Tool: Bash (curl)
    Steps: curl -sf http://localhost:8000/health | python -c "import sys,json; d=json.load(sys.stdin); assert d['status']=='ok'"
    Expected: HTTP 200, status=ok
    Evidence: .sisyphus/evidence/task-2-health.txt

  Scenario: CORS headers present
    Tool: Bash (curl)
    Steps: curl -sI -X OPTIONS http://localhost:8000/health -H 'Origin: http://localhost:5173' | grep -i access-control
    Expected: Access-Control-Allow-Origin header present
    Evidence: .sisyphus/evidence/task-2-cors.txt
  ```
  **Commit**: YES — `feat(api): add FastAPI skeleton with health endpoint`

- [x] 3. React + Vite Frontend Scaffold with MapLibre

  **What to do**:
  - Initialize Vite React TypeScript project in `frontend/`
  - Install + configure MapLibre GL JS
  - Create layout: full-screen map with collapsible sidebar panel
  - Initialize map centered on Indonesia (center: [118, -2], zoom: 5)
  - Use free basemap: `https://basemaps.cartocdn.com/gl/positron-gl-style/style.json`
  - Create components: `Map.tsx`, `Sidebar.tsx`, `App.tsx`
  - Configure Vite proxy: `/api/*` → `http://localhost:8000`

  **Must NOT do**: No deck.gl layers (Task 16). No AOI selector (Task 12). No auth.

  **Recommended Agent Profile**: `quick` | Skills: [`frontend-ui-ux`] — Map layout needs spatial UI design
  **Parallelization**: Wave 1 | Blocks: 11, 12 | Blocked By: 1

  **References**:
  - MapLibre GL JS: https://maplibre.org/maplibre-gl-js/docs/
  - Vite proxy: https://vitejs.dev/config/server-options.html#server-proxy

  **QA Scenarios:**
  ```
  Scenario: Map renders Indonesia
    Tool: Playwright
    Steps:
      1. Navigate to http://localhost:5173
      2. Wait for `.maplibregl-canvas` visible (15s timeout)
      3. Screenshot
      4. Assert no console errors with 'Error'
    Expected: MapLibre canvas visible, no JS errors
    Evidence: .sisyphus/evidence/task-3-map-render.png

  Scenario: Sidebar visible
    Tool: Playwright
    Steps: Assert element `[data-testid="sidebar"]` visible
    Expected: Sidebar panel on left
    Evidence: .sisyphus/evidence/task-3-sidebar.png
  ```
  **Commit**: YES — `feat(ui): scaffold React+Vite app with MapLibre base`

- [x] 4. GEE Authentication Module + Connection Test

  **What to do**:
  - Create `backend/app/gee/auth.py` — initialize GEE with service account credentials
  - Use `ee.ServiceAccountCredentials(email, key_file)` + `ee.Initialize(credentials)`
  - Lazy singleton: initialize on first API call, cache connection
  - Create `backend/app/gee/connection.py` with `get_ee()` returning initialized ee module
  - Connection test: `ee.Number(1).getInfo()` to verify GEE responsive
  - Update `/health` to report `gee_connected: true/false`
  - Handle auth failures gracefully — log error, never expose credentials

  **Must NOT do**: No credentials exposed to frontend. Service account only. No analysis logic.

  **Recommended Agent Profile**: `quick` | Skills: []
  **Parallelization**: Wave 1 | Blocks: 8 | Blocked By: 1

  **References**:
  - GEE Python auth: https://developers.google.com/earth-engine/guides/python_install#authentication
  - Service accounts: https://developers.google.com/earth-engine/guides/service_account

  **QA Scenarios:**
  ```
  Scenario: GEE connects with valid credentials
    Tool: Bash (curl)
    Preconditions: Valid GEE service account in .env
    Steps: curl -sf http://localhost:8000/health | python -c "import sys,json; d=json.load(sys.stdin); assert d['gee_connected']==True"
    Expected: gee_connected: true
    Evidence: .sisyphus/evidence/task-4-gee-connected.txt

  Scenario: Graceful failure without credentials
    Tool: Bash (curl)
    Preconditions: Empty/missing GEE env vars
    Steps: curl -sf http://localhost:8000/health (server must not crash, returns gee_connected: false)
    Expected: HTTP 200, gee_connected: false, no stack trace
    Evidence: .sisyphus/evidence/task-4-gee-no-creds.txt
  ```
  **Commit**: YES (groups with T5) — `feat(data): add GEE auth module and mock concession data`

- [x] 5. Mock Concession Data Generation

  **What to do**:
  - Create `data/concessions/mock_concessions.geojson` with 15-20 mock concession polygons
  - Polygons overlapping mangrove areas: Riau, Kalimantan, Papua, Sulawesi
  - Properties: `id`, `company_name` (MOCK_ prefix), `concession_type` (palm_oil/logging/mining/aquaculture), `area_ha`, `province`
  - Example: MOCK_Sawit Nusantara, MOCK_Borneo Timber Corp, MOCK_Papua Mining Ltd
  - Create `data/concessions/README.md` — explains mock data for demo only
  - Create `data/baseline/gmw_2020_indonesia_extent.geojson` — simplified mangrove extent polygon
  - Create `data/config/carbon_factors.json`: `{"tco2_per_ha": 1000, "source": "CIFOR/Murdiyarso et al."}`

  **Must NOT do**: No real company names. No real concession boundaries. All MOCK_ prefixed.

  **Recommended Agent Profile**: `quick` | Skills: []
  **Parallelization**: Wave 1 | Blocks: 15 | Blocked By: 1

  **References**:
  - GeoJSON spec: https://geojson.org/
  - Indonesian mangrove extent: https://www.globalmangrovewatch.org/
  - CIFOR carbon: https://www.cifor-icraf.org/blue-carbon-tpp/intro-i-mangrove/

  **QA Scenarios:**
  ```
  Scenario: Valid GeoJSON with MOCK_ prefixes
    Tool: Bash (Python)
    Steps:
      1. python -c "import json; d=json.load(open('data/concessions/mock_concessions.geojson')); assert len(d['features'])>=15"
      2. python -c "import json; d=json.load(open('data/concessions/mock_concessions.geojson')); assert all(f['properties']['company_name'].startswith('MOCK_') for f in d['features'])"
      3. python -c "import json; d=json.load(open('data/config/carbon_factors.json')); assert d['tco2_per_ha']==1000"
    Expected: All assertions pass
    Evidence: .sisyphus/evidence/task-5-mock-data.txt

  Scenario: Polygons within Indonesia bounds
    Tool: Bash (Python)
    Steps: Verify all coordinates within 94-142°E, 12°S-7°N
    Expected: All features in Indonesia bounding box
    Evidence: .sisyphus/evidence/task-5-coords.txt
  ```
  **Commit**: YES (groups with T4)

- [x] 6. TypeScript/Python Type Definitions + API Schema

  **What to do**:
  - Create `shared/api-schema.json` (OpenAPI 3.1) defining all endpoints:
    - `GET /health`, `GET /api/change`, `GET /api/attribution`, `GET /api/carbon`, `GET /api/report`, `GET /api/timeseries`
  - Create `backend/app/models/schemas.py` — Pydantic models: BBox, ChangeFeature, AttributionResult, CarbonEstimate, TimeSeriesPoint
  - Create `frontend/src/types/api.ts` — matching TypeScript interfaces
  - Define query params: bbox (4 floats), start/end (ISO dates), format (html/pdf), loss_ha (float)

  **Must NOT do**: No auth types. No Neo4j/NLP types.

  **Recommended Agent Profile**: `quick` | Skills: []
  **Parallelization**: Wave 1 | Blocks: 12, 13 | Blocked By: 1

  **References**:
  - OpenAPI 3.1: https://spec.openapis.org/oas/v3.1.0
  - Pydantic models: https://docs.pydantic.dev/latest/concepts/models/

  **QA Scenarios:**
  ```
  Scenario: Schema and types consistent
    Tool: Bash
    Steps:
      1. python -c "import json; json.load(open('shared/api-schema.json'))"
      2. python -c "from app.models.schemas import BBox, ChangeFeature, CarbonEstimate"
      3. grep 'BBox' frontend/src/types/api.ts
    Expected: All parseable/importable
    Evidence: .sisyphus/evidence/task-6-schema.txt
  ```
  **Commit**: YES (groups with T7) — `feat(infra): add API schema, types, and Docker Compose`

- [x] 7. Docker Compose Configuration

  **What to do**:
  - Create `docker-compose.yml`: backend (Python 3.11, port 8000) + frontend (Node 20, port 5173)
  - Create `backend/Dockerfile`: install deps, run uvicorn
  - Create `frontend/Dockerfile`: install deps, run vite dev
  - Mount `data/` as read-only volume in backend
  - Pass GEE creds via env_file, add health check for backend

  **Must NOT do**: No PostgreSQL, Redis, Neo4j services. No nginx proxy.

  **Recommended Agent Profile**: `quick` | Skills: []
  **Parallelization**: Wave 1 | Blocks: 26 | Blocked By: 1

  **References**:
  - Docker Compose: https://docs.docker.com/compose/compose-file/

  **QA Scenarios:**
  ```
  Scenario: Config validates
    Tool: Bash
    Steps: docker compose config --quiet
    Expected: Exit code 0
    Evidence: .sisyphus/evidence/task-7-compose.txt

  Scenario: Images build
    Tool: Bash
    Steps: docker compose build
    Expected: Both images built successfully
    Evidence: .sisyphus/evidence/task-7-build.txt
  ```
  **Commit**: YES (groups with T6)

### Wave 2 — Core Pipeline (after Wave 1)

- [x] 8. GEE Sentinel-2 Query + s2cloudless + Quarterly Composites

  **What to do**:
  - Create `backend/app/analysis/sentinel.py`
  - Implement function to query Sentinel-2 L2A collection for a given bbox + date range via GEE
  - Join with `COPERNICUS/S2_CLOUD_PROBABILITY` (s2cloudless) — filter pixels with cloud probability > 60%
  - Build quarterly median composites (Q1-Q4 per year) from filtered imagery
  - Extract bands: B02 (Blue), B03 (Green), B04 (Red), B08 (NIR), B11 (SWIR1), B12 (SWIR2)
  - Implement AOI size validation (reject > 50,000 km²)
  - Return `insufficient_data` flag when cloud-free pixel count falls below threshold per quarter
  - Use `ee.Image.pixelArea()` for ALL area calculations
  - Apply GMW 2020 baseline mask to constrain analysis to known mangrove extent

  **Must NOT do**: No SAR fusion. No ML models. No direct file downloads — all via GEE server-side compute.

  **Recommended Agent Profile**: `deep` | Skills: [] — Complex GEE API orchestration with cloud masking
  **Parallelization**: Wave 2 | Blocks: 9 | Blocked By: 4

  **References**:
  - GEE Sentinel-2 collection: `COPERNICUS/S2_SR_HARMONIZED`
  - s2cloudless: `COPERNICUS/S2_CLOUD_PROBABILITY`
  - ee.Image.pixelArea(): https://developers.google.com/earth-engine/apidocs/ee-image-pixelarea
  - GMW: https://www.globalmangrovewatch.org/

  **QA Scenarios:**
  ```
  Scenario: Sentinel-2 query returns data for Jakarta mangroves
    Tool: Bash (Python)
    Steps: python -c "from app.analysis.sentinel import query_sentinel2; result = query_sentinel2(bbox=[106.7,-6.3,107.0,-6.0], start='2023-01-01', end='2023-12-31'); assert result is not None; assert 'composites' in result"
    Expected: Non-null result with quarterly composites
    Evidence: .sisyphus/evidence/task-8-sentinel-query.txt

  Scenario: Rejects oversized AOI
    Tool: Bash (Python)
    Steps: Try bbox covering all of Indonesia — assert raises ValueError or returns error
    Expected: AOI validation rejects >50,000 km²
    Evidence: .sisyphus/evidence/task-8-aoi-rejection.txt
  ```
  **Commit**: YES (groups with T9, T10) — `feat(pipeline): implement Sentinel-2 analysis with CMRI/MVI change detection`

- [x] 9. Spectral Index Computation — CMRI + MVI

  **What to do**:
  - Create `backend/app/analysis/indices.py`
  - Implement CMRI calculation: `CMRI = NDVI - NDWI` where `NDVI = (NIR-Red)/(NIR+Red)`, `NDWI = (Green-NIR)/(Green+NIR)`
  - Implement MVI calculation: `MVI = (NIR - Green) / (SWIR1 - Green)` (Baloloy et al. 2020)
  - Compute indices on each quarterly composite from Task 8
  - Handle division-by-zero edge cases (mask invalid pixels)
  - Return index images as ee.Image objects for downstream thresholding

  **Must NOT do**: No ML-based classification. Indices only.

  **Recommended Agent Profile**: `deep` | Skills: [] — Mathematical precision in spectral index computation
  **Parallelization**: Wave 2 | Blocks: 10 | Blocked By: 8

  **References**:
  - CMRI: Gupta et al. (2018) — Combined Mangrove Recognition Index
  - MVI: Baloloy et al. (2020) — Mangrove Vegetation Index for Sentinel-2
  - GEE band math: https://developers.google.com/earth-engine/guides/image_math

  **QA Scenarios:**
  ```
  Scenario: CMRI values in expected range
    Tool: Bash (Python)
    Steps: Compute CMRI for a known mangrove area; assert values between -2 and +2
    Expected: CMRI values within valid range, mangrove areas show positive CMRI
    Evidence: .sisyphus/evidence/task-9-cmri-values.txt

  Scenario: MVI handles edge cases
    Tool: Bash (Python)
    Steps: Feed pixels where SWIR1==Green (division by zero scenario); assert masked/handled
    Expected: No NaN/Inf values, masked as invalid
    Evidence: .sisyphus/evidence/task-9-mvi-edge.txt
  ```
  **Commit**: YES (groups with T8, T10)

- [x] 10. Change Detection Engine — Threshold + Temporal Diff

  **What to do**:
  - Create `backend/app/analysis/change_detection.py`
  - Implement temporal differencing: compare CMRI/MVI between consecutive quarters
  - Apply thresholds to classify: LOSS (significant decrease), GAIN (significant increase), STABLE
  - Configurable thresholds (default CMRI_LOSS_THRESHOLD=-0.3, CMRI_GAIN_THRESHOLD=0.3)
  - Convert raster change mask to vector polygons (ee.Image.reduceToVectors)
  - Compute area of each change patch using ee.Image.pixelArea()
  - Aggregate to H3 cells (resolution 7-8) for overview, keep raw polygons for drill-down
  - Return results as GeoJSON FeatureCollection with properties: `change_type`, `area_ha`, `quarter`, `cmri_delta`, `h3_index`

  **Must NOT do**: No ML classification. Threshold-only. No SAR data.

  **Recommended Agent Profile**: `deep` | Skills: [] — Core analysis logic with GEE raster→vector conversion
  **Parallelization**: Wave 2 | Blocks: 14, 15 | Blocked By: 9

  **References**:
  - ee.Image.reduceToVectors: https://developers.google.com/earth-engine/apidocs/ee-image-reducetovectors
  - H3 Python: https://h3geo.org/docs/

  **QA Scenarios:**
  ```
  Scenario: Detects known deforestation area
    Tool: Bash (Python)
    Steps: Run change detection for a known deforestation hotspot (e.g., Riau 2020); assert loss features returned
    Expected: GeoJSON with features having change_type='loss' and area_ha > 0
    Evidence: .sisyphus/evidence/task-10-change-detection.txt

  Scenario: Returns empty for stable area
    Tool: Bash (Python)
    Steps: Run for a stable forested area; assert minimal/no change features
    Expected: Few or zero change features
    Evidence: .sisyphus/evidence/task-10-stable-area.txt
  ```
  **Commit**: YES (groups with T8, T9)

- [x] 11. MapLibre Base Map + Indonesia Bounds + Layer System

  **What to do**:
  - Create `frontend/src/components/layers/LayerManager.tsx` — manages all map layers
  - Add Indonesia administrative boundary outline (simplified GeoJSON)
  - Add mangrove extent baseline layer (from GMW 2020 data loaded via data/baseline/)
  - Implement layer toggle panel in sidebar: show/hide Indonesia boundary, mangrove baseline, concessions
  - Add zoom-to-Indonesia button
  - Style mangrove baseline as semi-transparent green fill
  - Load mock concession boundaries as a separate toggleable layer (orange outlines)

  **Must NOT do**: No deck.gl layers (Task 16). No analysis results rendering.

  **Recommended Agent Profile**: `visual-engineering` | Skills: [`frontend-ui-ux`]
  **Parallelization**: Wave 2 | Blocks: 16 | Blocked By: 3

  **References**:
  - MapLibre sources/layers: https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/#addsource
  - GeoJSON source: https://maplibre.org/maplibre-style-spec/sources/#geojson

  **QA Scenarios:**
  ```
  Scenario: Layer toggle works
    Tool: Playwright
    Steps:
      1. Navigate to http://localhost:5173
      2. Click layer toggle for 'Mangrove Baseline'
      3. Assert layer visibility changes
      4. Screenshot with layers on and off
    Expected: Layers toggle visibility
    Evidence: .sisyphus/evidence/task-11-layers.png
  ```
  **Commit**: YES (groups with T12, T13) — `feat(ui): add MapLibre layers, AOI selector, carbon calculator`

- [x] 12. AOI Selector + Date Range Picker UI

  **What to do**:
  - Create `frontend/src/components/controls/AOISelector.tsx` — draw rectangle on map for AOI selection
  - Use MapLibre draw control or custom rectangle draw interaction
  - Display selected bbox coordinates in sidebar
  - Create `frontend/src/components/controls/DateRangePicker.tsx` — start/end date inputs
  - Default range: 2023-01-01 to 2023-12-31, valid range: 2016-01-01 to present
  - Create "Analyze" button that collects bbox + date range and triggers API call
  - Show loading spinner during analysis
  - Validate: start < end, bbox is valid, dates within range

  **Must NOT do**: No actual API calls yet (Task 20 wires everything). Just collect params and emit events.

  **Recommended Agent Profile**: `visual-engineering` | Skills: [`frontend-ui-ux`]
  **Parallelization**: Wave 2 | Blocks: 20 | Blocked By: 3, 6

  **References**:
  - MapLibre mouse events: https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/#on
  - Types from Task 6: `frontend/src/types/api.ts` — BBox, DateRange

  **QA Scenarios:**
  ```
  Scenario: Draw AOI rectangle on map
    Tool: Playwright
    Steps:
      1. Navigate to app
      2. Click AOI draw tool button
      3. Drag rectangle on map
      4. Assert bbox coordinates appear in sidebar
    Expected: Bbox values displayed (4 floats)
    Evidence: .sisyphus/evidence/task-12-aoi-draw.png

  Scenario: Date validation rejects invalid range
    Tool: Playwright
    Steps: Set end date before start date, click Analyze
    Expected: Validation error shown, no API call
    Evidence: .sisyphus/evidence/task-12-date-validation.png
  ```
  **Commit**: YES (groups with T11, T13)

- [x] 13. Carbon Loss Calculator Module

  **What to do**:
  - Create `backend/app/carbon/calculator.py`
  - Load carbon factors from `data/config/carbon_factors.json`
  - Implement `calculate_carbon_loss(loss_ha: float) -> CarbonEstimate`
  - Return: `{tco2: loss_ha * factor, factor: 1000, source: 'CIFOR/Murdiyarso et al.', methodology: 'IPCC Wetlands Supplement Tier 1'}`
  - Add parameter transparency: return all calculation inputs in response
  - Create `/api/carbon` endpoint accepting `loss_ha` query param

  **Must NOT do**: No species-specific allometrics. Single factor only.

  **Recommended Agent Profile**: `quick` | Skills: []
  **Parallelization**: Wave 2 | Blocks: 18 | Blocked By: 6

  **References**:
  - Carbon factors from Task 5: `data/config/carbon_factors.json`
  - Pydantic models from Task 6: `backend/app/models/schemas.py` — CarbonEstimate

  **QA Scenarios:**
  ```
  Scenario: Carbon calculation is correct
    Tool: Bash (curl)
    Steps: curl -sf 'http://localhost:8000/api/carbon?loss_ha=100' | python -c "import sys,json; d=json.load(sys.stdin); assert d['tco2']==100000; assert d['factor']==1000"
    Expected: tco2=100000 for 100ha at 1000 tCO2/ha
    Evidence: .sisyphus/evidence/task-13-carbon-calc.txt

  Scenario: Zero area returns zero carbon
    Tool: Bash (curl)
    Steps: curl -sf 'http://localhost:8000/api/carbon?loss_ha=0' | python -c "import sys,json; d=json.load(sys.stdin); assert d['tco2']==0"
    Expected: tco2=0
    Evidence: .sisyphus/evidence/task-13-zero-area.txt
  ```
  **Commit**: YES (groups with T11, T12)

### Wave 3 — Integration + Features (after Wave 2)

- [x] 14. Change Detection API Endpoints

  **What to do**:
  - Create `backend/app/routes/change.py`
  - Implement `GET /api/change` with query params: bbox (4 floats), start (ISO date), end (ISO date)
  - Wire to change detection engine (Task 10) — call GEE analysis, return GeoJSON
  - Implement async job pattern: return job_id immediately, poll for results at `GET /api/change/{job_id}`
  - Add caching layer (in-memory dict keyed by bbox+dates) — avoid re-running same analysis
  - Implement `GET /api/timeseries` — return monthly/quarterly aggregates for a bbox
  - Apply rate limiting from config (Task 2)
  - Return GeoJSON FeatureCollection with change features + metadata (cloud_coverage_pct, quarters_analyzed)

  **Must NOT do**: No ML models. No SAR. Threshold results only.

  **Recommended Agent Profile**: `unspecified-high` | Skills: []
  **Parallelization**: Wave 3 | Blocks: 16, 20, 21 | Blocked By: 10, 2

  **References**:
  - Change detection from Task 10: `backend/app/analysis/change_detection.py`
  - Schemas from Task 6: `backend/app/models/schemas.py` — ChangeFeature
  - FastAPI background tasks: https://fastapi.tiangolo.com/tutorial/background-tasks/

  **QA Scenarios:**
  ```
  Scenario: Change API returns GeoJSON
    Tool: Bash (curl)
    Steps: curl -sf 'http://localhost:8000/api/change?bbox=106.7,-6.3,107.0,-6.0&start=2023-01-01&end=2023-12-31' | python -c "import sys,json; d=json.load(sys.stdin); assert d['type']=='FeatureCollection'"
    Expected: Valid GeoJSON FeatureCollection
    Evidence: .sisyphus/evidence/task-14-change-api.txt

  Scenario: Rate limiting rejects excess requests
    Tool: Bash
    Steps: Send 15 rapid requests; assert some return 429
    Expected: 429 Too Many Requests after limit
    Evidence: .sisyphus/evidence/task-14-rate-limit.txt
  ```
  **Commit**: YES (groups with T15) — `feat(api): add change detection and spatial attribution endpoints`

- [x] 15. Spatial Attribution Engine — Deforestation ∩ Concessions

  **What to do**:
  - Create `backend/app/analysis/attribution.py`
  - Load mock concession polygons from `data/concessions/mock_concessions.geojson`
  - Implement spatial intersection: deforestation polygons ∩ concession polygons using shapely/geopandas
  - For each intersection, compute: overlapping area (ha), percentage of deforestation in concession
  - Return attributed features with properties: `concession_id`, `company_name` (MOCK_), `concession_type`, `overlap_ha`, `overlap_pct`
  - Features NOT in any concession get `company_name: 'Unattributed'`

  **Must NOT do**: No NLP. No corporate graph traversal. Pure geometric intersection.

  **Recommended Agent Profile**: `unspecified-high` | Skills: []
  **Parallelization**: Wave 3 | Blocks: 18 | Blocked By: 10, 5

  **References**:
  - Mock data from Task 5: `data/concessions/mock_concessions.geojson`
  - Shapely intersection: https://shapely.readthedocs.io/en/stable/manual.html#object.intersection
  - GeoPandas overlay: https://geopandas.org/en/stable/docs/user_guide/set_operations.html

  **QA Scenarios:**
  ```
  Scenario: Attribution matches deforestation to mock concession
    Tool: Bash (Python)
    Steps: Run attribution with deforestation polygons overlapping known mock concession; assert company_name starts with MOCK_
    Expected: Attributed features with MOCK_ company names
    Evidence: .sisyphus/evidence/task-15-attribution.txt

  Scenario: Non-overlapping areas marked Unattributed
    Tool: Bash (Python)
    Steps: Run with deforestation polygon outside all concessions; assert company_name='Unattributed'
    Expected: Unattributed label applied
    Evidence: .sisyphus/evidence/task-15-unattributed.txt
  ```
  **Commit**: YES (groups with T14)

- [x] 16. deck.gl Change Visualization Layer + H3 Aggregation

  **What to do**:
  - Create `frontend/src/components/layers/ChangeLayer.tsx`
  - Implement deck.gl `GeoJsonLayer` for change detection results (loss=red, gain=green, stable=transparent)
  - Implement deck.gl `H3HexagonLayer` for overview zoom levels (zoom < 10)
  - Switch between H3 aggregated view (zoomed out) and polygon detail view (zoomed in)
  - Color scale: loss intensity (light red → dark red by area), gain (light green → dark green)
  - Add legend component showing color scale meaning
  - Handle loading state while analysis runs
  - Implement click interaction on features — emit selected feature for drill-down panel (Task 19)

  **Must NOT do**: No time-series animation (Task 17). No drill-down panel (Task 19).

  **Recommended Agent Profile**: `visual-engineering` | Skills: [`frontend-ui-ux`]
  **Parallelization**: Wave 3 | Blocks: 17, 19 | Blocked By: 11, 14

  **References**:
  - deck.gl GeoJsonLayer: https://deck.gl/docs/api-reference/layers/geojson-layer
  - deck.gl H3HexagonLayer: https://deck.gl/docs/api-reference/geo-layers/h3-hexagon-layer
  - Types from Task 6: `frontend/src/types/api.ts` — ChangeFeature

  **QA Scenarios:**
  ```
  Scenario: Change layer renders with correct colors
    Tool: Playwright
    Steps:
      1. Load app with mock change data
      2. Assert red polygons (loss) visible on map
      3. Assert legend component visible
      4. Screenshot
    Expected: Red loss areas, green gain areas, legend visible
    Evidence: .sisyphus/evidence/task-16-change-layer.png

  Scenario: Click on feature emits selection
    Tool: Playwright
    Steps: Click a colored feature on map; assert sidebar updates with feature info
    Expected: Feature details shown in sidebar
    Evidence: .sisyphus/evidence/task-16-feature-click.png
  ```
  **Commit**: YES (groups with T17-T20) — `feat(ui): add deck.gl visualization, time-series, drill-down, API wiring`

- [x] 17. Time-Series Animation Slider

  **What to do**:
  - Create `frontend/src/components/controls/TimeSlider.tsx`
  - Implement slider that steps through quarters (Q1 2016 → Q4 2025)
  - Play/pause button for auto-advance animation (1 quarter per second)
  - Filter displayed change layer to show cumulative changes up to selected quarter
  - Display current quarter label prominently: "Q3 2021"
  - Show summary stats for current view: total loss (ha), total gain (ha)
  - Use Recharts area chart below slider showing loss/gain trend over time

  **Must NOT do**: No report generation. No attribution overlay on timeline.

  **Recommended Agent Profile**: `visual-engineering` | Skills: [`frontend-ui-ux`]
  **Parallelization**: Wave 3 | Blocks: — | Blocked By: 16

  **References**:
  - Recharts AreaChart: https://recharts.org/en-US/api/AreaChart
  - deck.gl dataFilter extension: https://deck.gl/docs/api-reference/extensions/data-filter-extension

  **QA Scenarios:**
  ```
  Scenario: Slider controls timeline
    Tool: Playwright
    Steps:
      1. Drag slider to Q3 2021
      2. Assert quarter label shows "Q3 2021"
      3. Assert map layer filters to show data up to Q3 2021
      4. Click play button, wait 3s
      5. Assert slider has advanced
    Expected: Slider controls map data, play advances automatically
    Evidence: .sisyphus/evidence/task-17-time-slider.png
  ```
  **Commit**: YES (groups with T16, T18-T20)

- [x] 18. Attribution + Carbon API Endpoints

  **What to do**:
  - Create `backend/app/routes/attribution.py`
  - Implement `GET /api/attribution` with same bbox/date params as /api/change
  - Wire to spatial attribution engine (Task 15) — intersect change results with concessions
  - Include carbon estimates per attributed area (use Task 13 calculator)
  - Return GeoJSON with properties: `company_name`, `concession_type`, `overlap_ha`, `tco2_loss`
  - Add disclaimer field in response metadata: `{"disclaimer": "Mock concession data for demonstration only"}`
  - Ensure all company_name fields start with MOCK_

  **Must NOT do**: No NLP attribution. No real company data.

  **Recommended Agent Profile**: `unspecified-high` | Skills: []
  **Parallelization**: Wave 3 | Blocks: 19, 20, 21 | Blocked By: 15, 13

  **References**:
  - Attribution engine from Task 15: `backend/app/analysis/attribution.py`
  - Carbon calculator from Task 13: `backend/app/carbon/calculator.py`

  **QA Scenarios:**
  ```
  Scenario: Attribution API returns mock companies
    Tool: Bash (curl)
    Steps: curl -sf 'http://localhost:8000/api/attribution?bbox=106.7,-6.3,107.0,-6.0&start=2023-01-01&end=2023-12-31' | grep MOCK_
    Expected: Response contains MOCK_ prefixed company names
    Evidence: .sisyphus/evidence/task-18-attribution-api.txt

  Scenario: Disclaimer present in response
    Tool: Bash (curl)
    Steps: curl -sf same endpoint | python -c "import sys,json; d=json.load(sys.stdin); assert 'disclaimer' in d.get('metadata',{})"
    Expected: Disclaimer field in metadata
    Evidence: .sisyphus/evidence/task-18-disclaimer.txt
  ```
  **Commit**: YES (groups with T16, T17, T19, T20)

- [x] 19. Drill-Down Panel — Patch Details, Attribution, Carbon

  **What to do**:
  - Create `frontend/src/components/panels/DrillDownPanel.tsx`
  - Show when user clicks a change feature on the map (from Task 16 click handler)
  - Display: patch area (ha), change type (loss/gain), quarter detected
  - If attributed: show company_name, concession_type, overlap percentage
  - Show carbon estimate: tCO2 lost for this patch
  - Include small before/after satellite thumbnail (use `ee.Image.getThumbURL` via API)
  - Add "close" button to dismiss panel

  **Must NOT do**: No report generation from this panel. No editing of data.

  **Recommended Agent Profile**: `visual-engineering` | Skills: [`frontend-ui-ux`]
  **Parallelization**: Wave 3 | Blocks: 25 | Blocked By: 16, 18

  **References**:
  - Attribution API from Task 18: `GET /api/attribution`
  - Carbon API from Task 13/18: response includes tco2_loss per feature
  - ee.Image.getThumbURL: https://developers.google.com/earth-engine/apidocs/ee-image-getthumburl

  **QA Scenarios:**
  ```
  Scenario: Drill-down shows patch details
    Tool: Playwright
    Steps:
      1. Click a loss patch on the map
      2. Assert drill-down panel appears
      3. Assert panel shows area_ha, change_type, company_name (if attributed)
      4. Assert carbon estimate visible
    Expected: Panel with full patch details
    Evidence: .sisyphus/evidence/task-19-drilldown.png

  Scenario: Close button dismisses panel
    Tool: Playwright
    Steps: Open panel, click close button, assert panel hidden
    Expected: Panel dismissed
    Evidence: .sisyphus/evidence/task-19-close.png
  ```
  **Commit**: YES (groups with T16-T18, T20)

- [x] 20. Frontend API Client + Data Flow Wiring

  **What to do**:
  - Create `frontend/src/api/client.ts` — API client for all backend endpoints
  - Implement functions: `fetchChangeData(bbox, start, end)`, `fetchAttribution(bbox, start, end)`, `fetchCarbon(loss_ha)`, `fetchTimeSeries(bbox)`, `generateReport(bbox, start, end, format)`
  - Wire AOI selector (Task 12) → "Analyze" button → API client → change layer (Task 16)
  - Implement React state management: `useAnalysis` hook managing loading/data/error states
  - Wire analysis results to: change layer, time slider, drill-down panel
  - Add error boundary with user-friendly error messages
  - Handle "insufficient data" response by showing info banner
  - Add loading skeleton/spinner during API calls

  **Must NOT do**: No Redux/Zustand — React state + context is sufficient for PoC.

  **Recommended Agent Profile**: `unspecified-high` | Skills: []
  **Parallelization**: Wave 3 | Blocks: — | Blocked By: 12, 14, 18

  **References**:
  - API schema from Task 6: `shared/api-schema.json`, `frontend/src/types/api.ts`
  - AOI selector from Task 12: emits bbox + dates
  - Change layer from Task 16: consumes GeoJSON data

  **QA Scenarios:**
  ```
  Scenario: Full analysis flow works
    Tool: Playwright
    Steps:
      1. Draw AOI on map
      2. Set date range 2023-01-01 to 2023-12-31
      3. Click "Analyze"
      4. Assert loading spinner appears
      5. Wait for results (timeout: 60s for GEE)
      6. Assert change layer renders on map
    Expected: End-to-end flow from AOI to map visualization
    Evidence: .sisyphus/evidence/task-20-full-flow.png

  Scenario: Error handling for failed API call
    Tool: Playwright
    Steps: Trigger analysis with backend stopped; assert error message shown
    Expected: User-friendly error banner, no crash
    Evidence: .sisyphus/evidence/task-20-error-handling.png
  ```
  **Commit**: YES (groups with T16-T19)

### Wave 4 — Reports + Polish (after Wave 3)

- [x] 21. Report Data Aggregation Endpoint

  **What to do**:
  - Create `backend/app/routes/report.py`
  - Implement `GET /api/report` with params: bbox, start, end, format (html/pdf)
  - Aggregate data from change detection + attribution + carbon for the given AOI/dates
  - Generate report data structure with sections: summary stats, time-series data, attribution breakdown, carbon totals
  - Include methodology appendix text explaining parameters (thresholds, carbon factor, data sources)
  - Generate static map thumbnail via `ee.Image.getThumbURL` for embedding in report
  - For HTML format: return rendered HTML
  - For PDF format: return PDF file (delegated to Task 23)

  **Must NOT do**: No complex template engine. Jinja2 or f-strings sufficient for PoC.

  **Recommended Agent Profile**: `unspecified-high` | Skills: []
  **Parallelization**: Wave 4 | Blocks: 22 | Blocked By: 18, 14

  **References**:
  - Attribution API from Task 18
  - Carbon calculator from Task 13
  - ee.Image.getThumbURL for static maps

  **QA Scenarios:**
  ```
  Scenario: Report endpoint returns HTML
    Tool: Bash (curl)
    Steps: curl -sf 'http://localhost:8000/api/report?bbox=106.7,-6.3,107.0,-6.0&start=2023-01-01&end=2023-12-31&format=html' -o report.html && grep 'MangroveWatch' report.html
    Expected: HTML file with MangroveWatch content
    Evidence: .sisyphus/evidence/task-21-report-html.txt

  Scenario: Report includes methodology section
    Tool: Bash
    Steps: grep -i 'methodology\|CIFOR\|threshold' report.html
    Expected: Methodology section present with parameter transparency
    Evidence: .sisyphus/evidence/task-21-methodology.txt
  ```
  **Commit**: YES (groups with T22-T24) — `feat(reports): add HTML+PDF report generation with embedded maps`

- [x] 22. HTML Report Template + Static Map Embedding

  **What to do**:
  - Create `backend/app/reports/html_template.py` (or `templates/report.html` with Jinja2)
  - Design professional HTML report layout with sections:
    - Header: MangroveWatch logo/title, date range, AOI description
    - Executive summary: total loss (ha), total gain (ha), net change, total tCO2 lost
    - Static map image (from ee.Image.getThumbURL) showing before/after
    - Time-series chart (embedded SVG or base64 image from matplotlib)
    - Attribution table: company, concession_type, overlap_ha, tco2
    - Carbon summary with methodology note
    - Footer: disclaimer ("MOCK DATA"), generation timestamp, data sources
  - Make HTML self-contained (inline CSS, base64 images) for easy sharing
  - Add shareable URL generation: `/reports/{report_id}.html`

  **Must NOT do**: No complex frontend framework for reports. Server-rendered HTML.

  **Recommended Agent Profile**: `visual-engineering` | Skills: [`frontend-ui-ux`] — Report design needs visual polish
  **Parallelization**: Wave 4 | Blocks: 23, 24 | Blocked By: 21

  **References**:
  - Jinja2 templates: https://jinja.palletsprojects.com/
  - Matplotlib to base64: for embedding charts in HTML

  **QA Scenarios:**
  ```
  Scenario: HTML report has all required sections
    Tool: Bash
    Steps: curl report URL, grep for: 'Executive Summary', 'Attribution', 'Carbon', 'Methodology', 'MOCK', 'disclaimer'
    Expected: All sections present
    Evidence: .sisyphus/evidence/task-22-report-sections.txt

  Scenario: Static map image embedded
    Tool: Bash
    Steps: grep 'img' report.html, assert base64 or URL image present
    Expected: Map image embedded in report
    Evidence: .sisyphus/evidence/task-22-map-image.txt
  ```
  **Commit**: YES (groups with T21, T23, T24)

- [x] 23. PDF Generation via Puppeteer

  **What to do**:
  - Create `backend/app/reports/pdf_generator.py`
  - Install Puppeteer (pyppeteer or playwright-python) as backend dependency
  - Render HTML report (from Task 22) in headless browser → capture as PDF
  - Use static map images (NOT WebGL canvas) to avoid blank maps in headless mode
  - Configure PDF: A4 size, print-friendly CSS, proper pagination
  - Store generated PDFs temporarily (in-memory or temp dir) for download
  - Return PDF bytes via `/api/report?format=pdf`

  **Must NOT do**: No WebGL rendering in PDF — use pre-rendered static images only.

  **Recommended Agent Profile**: `unspecified-high` | Skills: []
  **Parallelization**: Wave 4 | Blocks: 24 | Blocked By: 22

  **References**:
  - pyppeteer: https://github.com/pyppeteer/pyppeteer
  - Playwright Python for PDF: https://playwright.dev/python/docs/api/class-page#page-pdf

  **QA Scenarios:**
  ```
  Scenario: PDF generated successfully
    Tool: Bash (curl)
    Steps: curl -sf -o report.pdf 'http://localhost:8000/api/report?bbox=106.7,-6.3,107.0,-6.0&start=2023-01-01&end=2023-12-31&format=pdf' && python -c "f=open('report.pdf','rb'); assert f.read(4)==b'%PDF'"
    Expected: Valid PDF file (starts with %PDF header)
    Evidence: .sisyphus/evidence/task-23-pdf-generated.txt

  Scenario: PDF is non-trivial size
    Tool: Bash
    Steps: Check file size > 10KB
    Expected: PDF has content (not empty/minimal)
    Evidence: .sisyphus/evidence/task-23-pdf-size.txt
  ```
  **Commit**: YES (groups with T21, T22, T24)

- [x] 24. Report Download UI + Share Link Generation

  **What to do**:
  - Create `frontend/src/components/panels/ReportPanel.tsx`
  - Add "Generate Report" button in sidebar (visible after analysis completes)
  - Show report preview (iframe with HTML report) in modal/panel
  - Add download buttons: "Download PDF" and "Download HTML"
  - Implement share link: generate unique URL for HTML report
  - Copy-to-clipboard button for share link
  - Show generation progress/spinner while report is being created

  **Must NOT do**: No email sharing. No social media integration.

  **Recommended Agent Profile**: `visual-engineering` | Skills: [`frontend-ui-ux`]
  **Parallelization**: Wave 4 | Blocks: 25 | Blocked By: 22, 23

  **References**:
  - Report API from Task 21: `GET /api/report?format=html|pdf`
  - API client from Task 20: `frontend/src/api/client.ts`

  **QA Scenarios:**
  ```
  Scenario: Report generation flow
    Tool: Playwright
    Steps:
      1. Complete analysis first
      2. Click "Generate Report" button
      3. Assert loading indicator
      4. Assert report preview appears
      5. Click "Download PDF" — assert download triggers
    Expected: Report generated and downloadable
    Evidence: .sisyphus/evidence/task-24-report-flow.png

  Scenario: Share link copies to clipboard
    Tool: Playwright
    Steps: Click share link button, assert clipboard contains URL
    Expected: URL copied to clipboard
    Evidence: .sisyphus/evidence/task-24-share-link.png
  ```
  **Commit**: YES (groups with T21-T23)

- [x] 25. Disclaimer Banners + MOCK Labels Throughout UI

  **What to do**:
  - Add prominent disclaimer banner at top of app: "⚠️ This demo uses fictional concession data for illustration purposes only. No real company attribution is implied."
  - Ensure ALL company names in UI display with MOCK_ prefix clearly visible
  - Add disclaimer footer to drill-down panel (Task 19)
  - Add disclaimer to report panel (Task 24)
  - Style disclaimers: yellow warning background, clear typography
  - Add tooltip on company names explaining mock nature
  - Review ALL user-facing text for any accidental implication of real attribution

  **Must NOT do**: No dismissible disclaimers — they must always be visible.

  **Recommended Agent Profile**: `quick` | Skills: []
  **Parallelization**: Wave 4 | Blocks: 26 | Blocked By: 19, 24

  **References**:
  - Drill-down from Task 19: `DrillDownPanel.tsx`
  - Report panel from Task 24: `ReportPanel.tsx`

  **QA Scenarios:**
  ```
  Scenario: Disclaimer banner always visible
    Tool: Playwright
    Steps:
      1. Navigate to app
      2. Assert disclaimer banner text contains 'fictional concession data'
      3. Scroll, interact — assert banner remains visible
    Expected: Disclaimer always visible, cannot be dismissed
    Evidence: .sisyphus/evidence/task-25-disclaimer.png

  Scenario: All company names show MOCK_ prefix
    Tool: Playwright
    Steps: Trigger analysis, check drill-down and report for company names
    Expected: Every company name starts with MOCK_
    Evidence: .sisyphus/evidence/task-25-mock-names.png
  ```
  **Commit**: YES (groups with T26) — `feat(polish): add disclaimers, Docker integration, final wiring`

- [x] 26. Docker Compose Integration Test + Final Wiring

  **What to do**:
  - Verify `docker compose up` starts both services from scratch
  - Test full flow via Docker: frontend → backend → GEE → results → map → report
  - Fix any port conflicts, volume mount issues, or env var problems
  - Ensure frontend can reach backend API through Docker networking
  - Verify GEE credentials pass through correctly via env_file
  - Test `docker compose down && docker compose up` (clean restart)
  - Run all API verification commands from Success Criteria section
  - Ensure no hardcoded localhost URLs — use relative paths or Docker service names

  **Must NOT do**: No production optimization. Dev mode is fine for PoC.

  **Recommended Agent Profile**: `unspecified-high` | Skills: []
  **Parallelization**: Wave 4 | Blocks: F1-F4 | Blocked By: 7, all prior tasks

  **References**:
  - Docker Compose from Task 7: `docker-compose.yml`
  - Success Criteria verification commands from plan

  **QA Scenarios:**
  ```
  Scenario: Clean Docker start and full flow
    Tool: Bash
    Steps:
      1. docker compose down -v
      2. docker compose up -d
      3. Wait 30s for services
      4. curl -sf http://localhost:8000/health — assert status ok
      5. curl -sf http://localhost:5173 — assert HTML response
      6. Run all Success Criteria commands
    Expected: All services healthy, all commands pass
    Evidence: .sisyphus/evidence/task-26-integration.txt

  Scenario: Clean restart works
    Tool: Bash
    Steps: docker compose down && docker compose up -d && curl health
    Expected: Services come back up cleanly
    Evidence: .sisyphus/evidence/task-26-restart.txt
  ```
  **Commit**: YES (groups with T25)


- [ ] F1. **Plan Compliance Audit** — `oracle`
  Read the plan end-to-end. For each "Must Have": verify implementation exists (read file, curl endpoint, run command). For each "Must NOT Have": search codebase for forbidden patterns (trained ML imports, real company names, PostGIS, Neo4j, auth middleware). Check evidence files exist in `.sisyphus/evidence/`. Compare deliverables against plan.
  Output: `Must Have [N/N] | Must NOT Have [N/N] | Tasks [N/N] | VERDICT: APPROVE/REJECT`

- [ ] F2. **Code Quality Review** — `unspecified-high`
  Run `python -m py_compile` on all .py files, `npx tsc --noEmit`, and lint checks. Review all changed files for: `as any`/`@ts-ignore`, empty catches, console.log in prod code, commented-out code, unused imports. Check AI slop: excessive comments, over-abstraction, generic names (data/result/item/temp). Verify no GEE credentials are hardcoded.
  Output: `Build [PASS/FAIL] | Lint [PASS/FAIL] | Files [N clean/N issues] | VERDICT`

- [ ] F3. **Real Manual QA** — `unspecified-high` (+ `playwright` skill)
  Start from clean state (`docker compose down -v && docker compose up -d`). Execute EVERY QA scenario from EVERY task — follow exact steps, capture evidence. Test cross-task integration: AOI selection → analysis → map display → drill-down → attribution → carbon → report generation (full flow). Test edge cases: tiny AOI, huge AOI (cap), future dates, no-mangrove region. Save to `.sisyphus/evidence/final-qa/`.
  Output: `Scenarios [N/N pass] | Integration [N/N] | Edge Cases [N tested] | VERDICT`

- [ ] F4. **Scope Fidelity Check** — `deep`
  For each task: read "What to do", read actual code. Verify 1:1 — everything in spec was built (no missing), nothing beyond spec was built (no creep). Check "Must NOT do" compliance: no ML models, no SAR, no real companies, no PostGIS, no auth. Detect cross-task contamination. Flag unaccounted changes.
  Output: `Tasks [N/N compliant] | Contamination [CLEAN/N issues] | Unaccounted [CLEAN/N files] | VERDICT`

---

## Commit Strategy

| After Task(s) | Commit Message | Key Files |
|---------------|---------------|-----------|
| 1 | `chore(init): scaffold monorepo with backend/frontend/data structure` | project root |
| 2 | `feat(api): add FastAPI skeleton with health endpoint` | backend/ |
| 3 | `feat(ui): scaffold React+Vite app with MapLibre base` | frontend/ |
| 4-5 | `feat(data): add GEE auth module and mock concession data` | backend/gee/, data/ |
| 6-7 | `feat(infra): add API schema, types, and Docker Compose` | shared types, docker-compose.yml |
| 8-10 | `feat(pipeline): implement Sentinel-2 analysis with CMRI/MVI change detection` | backend/analysis/ |
| 11-13 | `feat(ui): add MapLibre layers, AOI selector, carbon calculator` | frontend/components/, backend/carbon/ |
| 14-15 | `feat(api): add change detection and spatial attribution endpoints` | backend/routes/ |
| 16-20 | `feat(ui): add deck.gl visualization, time-series, drill-down, API wiring` | frontend/ |
| 21-24 | `feat(reports): add HTML+PDF report generation with embedded maps` | backend/reports/, frontend/ |
| 25-26 | `feat(polish): add disclaimers, Docker integration, final wiring` | across project |

---

## Success Criteria

### Verification Commands
```bash
docker compose up -d                    # Expected: all containers healthy
curl -sf http://localhost:8000/health   # Expected: {"status":"ok","gee_connected":true}
curl -sf "http://localhost:8000/api/change?bbox=106.7,-6.3,107.0,-6.0&start=2023-01-01&end=2023-12-31" | python -m json.tool  # Expected: valid GeoJSON FeatureCollection
curl -sf "http://localhost:8000/api/attribution?bbox=106.7,-6.3,107.0,-6.0&start=2023-01-01&end=2023-12-31" | grep "MOCK_"  # Expected: mock company names
curl -sf "http://localhost:8000/api/carbon?loss_ha=100" | python -m json.tool  # Expected: {"tco2": 100000, "factor": 1000, "source": "CIFOR"}
curl -sf -o report.pdf "http://localhost:8000/api/report?bbox=106.7,-6.3,107.0,-6.0&start=2023-01-01&end=2023-12-31&format=pdf"  # Expected: non-empty PDF
```

### Final Checklist
- [ ] All "Must Have" items present and verified
- [ ] All "Must NOT Have" items absent (grep codebase)
- [ ] Docker Compose starts cleanly from scratch
- [ ] Full user journey works: AOI → Analyze → View → Drill-down → Report
- [ ] No GEE credentials exposed in frontend or committed to repo
- [ ] All MOCK_ disclaimers visible in UI and reports
- [ ] Time-series animation plays through 2016–2026
