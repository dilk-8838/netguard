from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    openai_api_key: str
    nvidia_api_key: str
    cors_origins: str = ""
    config_encryption_key: str = ""

    class Config:
        env_file = ".env"


settings = Settings()