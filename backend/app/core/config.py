from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    database_url: str
    openai_api_key: str
    nvidia_api_key: str
    cors_origins: str = ""
    config_encryption_key: str = ""
    ollama_base_url: str = "http://127.0.0.1:11434"
    ollama_model: str = "llama3.2:3b"
    ollama_api_key: str = ""

    class Config:
        env_file = ".env"


settings = Settings()