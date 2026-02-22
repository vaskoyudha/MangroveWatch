from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    gee_service_account_email: str = ""
    gee_private_key_path: str = ""
    aoi_max_area_km2: float = 50000.0
    rate_limit_per_minute: int = 10

    class Config:
        env_file = ".env"


settings = Settings()
