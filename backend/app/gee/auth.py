import logging
import ee
from app.config import settings

logger = logging.getLogger(__name__)

_gee_initialized = False
_gee_error: str | None = None


def init_gee() -> bool:
    """Initialize GEE with service account credentials. Returns True if successful."""
    global _gee_initialized, _gee_error
    if _gee_initialized:
        return True
    try:
        if not settings.gee_service_account_email or not settings.gee_private_key_path:
            _gee_error = "GEE credentials not configured"
            logger.warning(_gee_error)
            return False
        credentials = ee.ServiceAccountCredentials(
            settings.gee_service_account_email,
            settings.gee_private_key_path
        )
        ee.Initialize(credentials)
        # Quick connectivity test
        ee.Number(1).getInfo()
        _gee_initialized = True
        _gee_error = None
        logger.info("GEE initialized successfully")
        return True
    except Exception as e:
        _gee_error = str(e)
        logger.error(f"GEE initialization failed: {e}")
        return False


def get_gee_status() -> dict:
    """Return GEE connection status (never raises)."""
    return {
        "connected": _gee_initialized,
        "error": _gee_error if not _gee_initialized else None,
    }
