"""Machine learning inference and artifact loader service.

Loads the Joblib pipeline (which bundles RobustScaler preprocessing and the
trained Random Forest classifier) so predictions apply the exact same
preprocessing steps used during training.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from .schemas import TransactionInput

FEATURE_COLUMNS = ["Time"] + [f"V{i}" for i in range(1, 29)] + ["Amount"]
KEY_CORRELATED_FEATURES = ["V17", "V14", "V12", "V10", "V16"]


def _load_json_if_exists(path: Path) -> dict[str, Any]:
    if not path.exists():
        return {}
    return json.loads(path.read_text(encoding="utf-8"))


class FraudModelService:
    """Encapsulates loaded ML pipeline, training metrics, EDA stats, and sample rows."""

    def __init__(
        self,
        model_path: Path,
        metrics_path: Path,
        eda_path: Path,
        samples_path: Path,
    ) -> None:
        self.model_path = model_path
        self.metrics_path = metrics_path
        self.eda_path = eda_path
        self.samples_path = samples_path

        self.pipeline: Any | None = None
        self.metrics: dict[str, Any] = {}
        self.eda: dict[str, Any] = {}
        self.samples: dict[str, Any] = {}

    def load(self) -> None:
        """Load the Joblib pipeline and JSON metadata artifacts from disk."""
        if not self.model_path.exists():
            raise FileNotFoundError(
                f"Trained model artifact not found at {self.model_path}. "
                "Run 'ml/train_models.py' first."
            )
        self.pipeline = joblib.load(self.model_path)
        self.metrics = _load_json_if_exists(self.metrics_path)
        self.eda = _load_json_if_exists(self.eda_path)
        self.samples = _load_json_if_exists(self.samples_path)

    @property
    def is_loaded(self) -> bool:
        return self.pipeline is not None

    @property
    def best_model_name(self) -> str | None:
        return self.metrics.get("best_model", {}).get("display_name")

    def predict(self, payload: TransactionInput) -> dict[str, Any]:
        """Run preprocessing + model inference on a validated transaction."""
        if self.pipeline is None:
            raise RuntimeError("ML model is not loaded.")

        ordered = payload.to_ordered_dict()
        features_df = pd.DataFrame([ordered], columns=FEATURE_COLUMNS)

        pred = int(self.pipeline.predict(features_df)[0])
        fraud_prob = float(self.pipeline.predict_proba(features_df)[0, 1])
        fraud_prob_rounded = round(fraud_prob, 6)

        if fraud_prob >= 0.7:
            risk_level = "High"
        elif fraud_prob >= 0.3:
            risk_level = "Medium"
        else:
            risk_level = "Low"

        label = "Fraudulent" if pred == 1 else "Genuine"
        readable_result = (
            "Potential Fraud Detected" if pred == 1 else "Genuine Transaction"
        )
        explanation = self._build_explanation(ordered, pred, fraud_prob_rounded, risk_level)

        return {
            "transaction_amount": round(ordered["Amount"], 2),
            "prediction": pred,
            "label": label,
            "readable_result": readable_result,
            "fraud_probability": fraud_prob_rounded,
            "risk_level": risk_level,
            "explanation": explanation,
        }

    @staticmethod
    def _build_explanation(
        features: dict[str, float],
        prediction: int,
        fraud_prob: float,
        risk_level: str,
    ) -> str:
        """Create a clear, honest educational explanation of the model output."""
        prob_pct = round(fraud_prob * 100, 2)
        notable_pca = [
            f"{name}={features[name]:.2f}"
            for name in KEY_CORRELATED_FEATURES
            if abs(features[name]) >= 2.0
        ]
        pca_note = (
            f" Strong anomaly values observed in anonymized PCA components ({', '.join(notable_pca)})."
            if notable_pca
            else " Anonymized PCA components (V1-V28) stay close to typical ranges."
        )

        if prediction == 1:
            return (
                f"Flagged as Potential Fraud ({risk_level} risk, {prob_pct}% estimated probability) "
                f"for transaction amount {features['Amount']:.2f}.{pca_note}"
            )
        return (
            f"Classified as Genuine ({risk_level} risk, {prob_pct}% estimated fraud probability) "
            f"for transaction amount {features['Amount']:.2f}.{pca_note}"
        )
