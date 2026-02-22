# MangroveWatch

Real-time mangrove forest monitoring and carbon tracking via Google Earth Engine.

## Prerequisites

- Python 3.11+
- Node.js 20+
- Docker & Docker Compose
- Google Earth Engine service account credentials

## Quick Start

1. Clone the repository
2. Copy `.env.example` to `.env` and fill in your GEE credentials:
   ```bash
   cp .env.example .env
   # Edit .env and add your GEE service account email and private key path
   ```
3. Start the services:
   ```bash
   docker compose up
   ```
4. Access the application at `http://localhost:5173`

## Architecture

**Backend:** Python 3.11+ with FastAPI and Uvicorn (port 8000)
- Google Earth Engine integration for satellite imagery analysis
- Mangrove forest detection via machine learning models
- Carbon stock calculation and reporting

**Frontend:** React 18 with Vite and TypeScript (port 5173)
- Interactive map visualization with MapLibre GL and Deck.gl
- H3 hexagonal binning for spatial analysis
- Real-time charts and analytics with Recharts

**Data:** 
- GeoJSON-based concession boundaries
- Baseline forest masks and change detection
- SQLite for lightweight persistence

## Project Structure

```
mangrove-watch/
├── backend/           # FastAPI application
│   ├── app/
│   │   ├── routes/    # API endpoints
│   │   ├── gee/       # Google Earth Engine integration
│   │   ├── analysis/  # Forest analysis algorithms
│   │   ├── carbon/    # Carbon calculations
│   │   ├── models/    # Data models
│   │   └── reports/   # Report generation
│   ├── pyproject.toml
│   └── run.py
├── frontend/          # React application
│   ├── src/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── types/
│   │   ├── App.tsx
│   │   └── main.tsx
│   ├── package.json
│   └── vite.config.ts
├── data/              # Data directories
│   ├── concessions/   # Concession boundaries
│   ├── baseline/      # Baseline forest masks
│   └── config/        # Configuration files
├── shared/            # Shared utilities and types
└── .env.example       # Environment template
```

## Development

Backend development:
```bash
cd backend
python -m venv venv
source venv/bin/activate  # or venv\Scripts\activate on Windows
pip install -e .
python run.py
```

Frontend development:
```bash
cd frontend
npm install
npm run dev
```

## License

Proprietary - MangroveWatch
