import ee
from app.gee.auth import init_gee, _gee_initialized


def get_ee():
    """Get initialized ee module. Raises RuntimeError if not initialized."""
    if not _gee_initialized:
        if not init_gee():
            raise RuntimeError("Google Earth Engine is not available")
    return ee
