"""Automated tests for the FastAPI backend endpoints and validation."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parent.parent
PROJECT_ROOT = BACKEND_DIR.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.config import Settings  # noqa: E402
from app.main import create_app  # noqa: E402

ARTIFACTS_DIR = PROJECT_ROOT / "ml" / "artifacts"


def _make_test_app(monkeypatch: Any = None) -> tuple[Any, TestClient]:
    """Create a TestClient backed by the real trained Joblib model with DB disabled."""
    test_settings = Settings(
        app_name="Credit Card Fraud Detection API (Test)",
        app_version="1.0.0",
        model_path=ARTIFACTS_DIR / "best_fraud_model.joblib",
        metrics_path=ARTIFACTS_DIR / "model_metrics.json",
        eda_path=ARTIFACTS_DIR / "eda_report.json",
        samples_path=ARTIFACTS_DIR / "sample_transactions.json",
        supabase_url="",
        supabase_key="",
        frontend_origins=["http://localhost:5173"],
    )
    app = create_app(custom_settings=test_settings)
    return app, TestClient(app)


def _load_sample_features() -> list[dict[str, Any]]:
    samples_file = ARTIFACTS_DIR / "sample_transactions.json"
    return json.loads(samples_file.read_text(encoding="utf-8"))["samples"]


def test_health_endpoint() -> None:
    _, client = _make_test_app()
    with client:
        response = client.get("/health")
    assert response.status_code == 200
    data = response.json()
    assert data["status"] == "ok"
    assert data["model_loaded"] is True
    assert data["model_name"] == "Random Forest (Class-Weighted)"
    assert data["database_configured"] is False


def test_predict_genuine_and_fraud_samples() -> None:
    samples = _load_sample_features()
    genuine_payload = samples[0]["features"]
    fraud_payload = samples[1]["features"]

    _, client = _make_test_app()
    with client:
        res_genuine = client.post("/predict", json=genuine_payload)
        res_fraud = client.post("/predict", json=fraud_payload)

    assert res_genuine.status_code == 200
    g_data = res_genuine.json()
    assert g_data["prediction"] == 0
    assert g_data["label"] == "Genuine"
    assert g_data["fraud_probability"] < 0.5
    assert g_data["saved_to_db"] is False

    assert res_fraud.status_code == 200
    f_data = res_fraud.json()
    assert f_data["prediction"] == 1
    assert f_data["label"] == "Fraudulent"
    assert f_data["fraud_probability"] >= 0.5
    assert f_data["risk_level"] == "High"


def test_predict_rejects_invalid_inputs() -> None:
    samples = _load_sample_features()
    bad_amount = dict(samples[0]["features"])
    bad_amount["Amount"] = -25.0

    missing_field = dict(samples[0]["features"])
    del missing_field["V14"]

    _, client = _make_test_app()
    with client:
        res_neg = client.post("/predict", json=bad_amount)
        res_missing = client.post("/predict", json=missing_field)

    assert res_neg.status_code == 422
    assert res_missing.status_code == 422


def test_transactions_without_supabase() -> None:
    _, client = _make_test_app()
    with client:
        response = client.get("/transactions")
    assert response.status_code == 200
    data = response.json()
    assert data["database_configured"] is False
    assert data["total"] == 0
    assert data["transactions"] == []


def test_analytics_returns_real_model_and_eda_metrics() -> None:
    _, client = _make_test_app()
    with client:
        response = client.get("/analytics")
    assert response.status_code == 200
    data = response.json()
    assert data["database_configured"] is False
    assert data["model_metrics"]["best_model"]["display_name"] == "Random Forest (Class-Weighted)"
    assert data["eda_report"]["clean_summary"]["rows"] == 283726
    assert len(data["sample_transactions"]) == 2


def test_predict_and_transactions_with_mocked_supabase() -> None:
    samples = _load_sample_features()
    app, client = _make_test_app()

    class FakeStore:
        is_configured = True

        def check_connection(self) -> bool:
            return True

        def save_transaction(
            self, transaction_amount: float, prediction: int, fraud_probability: float
        ) -> dict[str, Any]:
            return {
                "id": "11111111-1111-1111-1111-111111111111",
                "transaction_amount": transaction_amount,
                "prediction": prediction,
                "fraud_probability": fraud_probability,
                "created_at": "2026-12-06T10:15:00+00:00",
            }

        def list_transactions(
            self, limit: int = 100, offset: int = 0, prediction: int | None = None
        ) -> list[dict[str, Any]]:
            return [
                {
                    "id": "11111111-1111-1111-1111-111111111111",
                    "transaction_amount": 120.5,
                    "prediction": 1,
                    "fraud_probability": 0.95,
                    "created_at": "2026-12-06T10:15:00+00:00",
                }
            ]

        def compute_live_stats(self, recent_limit: int = 10) -> dict[str, Any]:
            return {
                "total_transactions": 1,
                "genuine_transactions": 0,
                "fraudulent_transactions": 1,
                "fraud_detection_rate_pct": 100.0,
                "average_amount": 120.5,
                "average_fraud_probability": 0.95,
                "recent_transactions": self.list_transactions(),
            }

    with client:
        app.state.db_store = FakeStore()
        pred_res = client.post("/predict", json=samples[1]["features"])
        tx_res = client.get("/transactions")

    assert pred_res.status_code == 200
    assert pred_res.json()["saved_to_db"] is True
    assert pred_res.json()["id"] == "11111111-1111-1111-1111-111111111111"

    assert tx_res.status_code == 200
    assert tx_res.json()["database_configured"] is True
    assert tx_res.json()["total"] == 1
    assert tx_res.json()["transactions"][0]["label"] == "Fraudulent"
