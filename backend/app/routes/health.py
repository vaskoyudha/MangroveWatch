from fastapi import APIRouter
from app.config import settings
from app.gee.auth import init_gee, get_gee_status

router = APIRouter()


@router.get("/health")
async def health_check():
    """Health check endpoint."""
    # Try to initialize GEE on first health check
    init_gee()
    gee_status = get_gee_status()
    return {
        "status": "ok",
        "gee_connected": gee_status["connected"],
        "version": "0.1.0"
    }
