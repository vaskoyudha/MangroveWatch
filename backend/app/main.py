from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from slowapi import Limiter
from slowapi.util import get_remote_address
from slowapi.middleware import SlowAPIMiddleware

from app.routes.health import router as health_router
from app.routes.carbon import router as carbon_router
from app.routes.change import router as change_router
from app.routes.attribution import router as attribution_router
from app.routes.data import router as data_router
from app.routes.report import router as report_router

# Initialize FastAPI app
app = FastAPI(
    title="MangroveWatch API",
    description="Real-time mangrove forest monitoring via Google Earth Engine",
    version="0.1.0"
)

# Initialize rate limiter
limiter = Limiter(key_func=get_remote_address)
app.state.limiter = limiter
app.add_middleware(SlowAPIMiddleware)

# Add CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)

# Include routers
app.include_router(health_router, tags=["health"])
app.include_router(carbon_router)
app.include_router(change_router)
app.include_router(attribution_router)
app.include_router(data_router)
app.include_router(report_router)
