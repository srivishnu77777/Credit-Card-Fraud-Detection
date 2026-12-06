"""Application configuration and artifact paths.

Loads environment variables from backend/.env without ever exposing secrets.
"""

from __future__ import annotations

import os
from dataclasses import dataclass
from pathlib import Path

from dotenv import load_dotenv

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
ARTIFACTS_DIR = PROJECT_ROOT / "ml" / "artifacts"

# Load backend/.env if it exists (safe no-op if absent)
load_dotenv(BACKEND_DIR / ".env")

PLACEHOLDER_VALUES = {
    "",
    "https://your-project-id.supabase.co",
    "your-supabase-service-role-or-secret-key",
}


@dataclass(frozen=True)
class Settings:
    """Immutable runtime settings for the FastAPI server."""

    app_name: str
    app_version: str
    model_path: Path
    metrics_path: Path
    eda_path: Path
    samples_path: Path
    supabase_url: str
    supabase_key: str
    frontend_origins: list[str]

    @property
    def is_supabase_configured(self) -> bool:
        return (
            self.supabase_url not in PLACEHOLDER_VALUES
            and self.supabase_key not in PLACEHOLDER_VALUES
            and self.supabase_url.startswith("https://")
        )


def get_settings() -> Settings:
    """Build settings from environment variables and artifact defaults."""
    raw_origins = os.getenv("FRONTEND_ORIGIN", "http://localhost:5173")
    origins = [origin.strip() for origin in raw_origins.split(",") if origin.strip()]
    if "http://127.0.0.1:5173" not in origins:
        origins.append("http://127.0.0.1:5173")

    return Settings(
        app_name="Credit Card Fraud Detection API",
        app_version="1.0.0",
        model_path=ARTIFACTS_DIR / "best_fraud_model.joblib",
        metrics_path=ARTIFACTS_DIR / "model_metrics.json",
        eda_path=ARTIFACTS_DIR / "eda_report.json",
        samples_path=ARTIFACTS_DIR / "sample_transactions.json",
        supabase_url=os.getenv("SUPABASE_URL", "").strip(),
        supabase_key=os.getenv("SUPABASE_KEY", "").strip(),
        frontend_origins=origins,
    )
