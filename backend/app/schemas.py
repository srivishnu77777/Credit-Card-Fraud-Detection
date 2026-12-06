"""Pydantic request and response schemas for input validation and API outputs."""

from __future__ import annotations

import math
from typing import Any, Literal

from pydantic import BaseModel, Field, field_validator, model_validator


class TransactionInput(BaseModel):
    """Exact 30 input features expected by the trained ULB fraud-detection pipeline."""

    Time: float = Field(..., ge=0, description="Seconds elapsed since first dataset transaction (>= 0)")
    V1: float
    V2: float
    V3: float
    V4: float
    V5: float
    V6: float
    V7: float
    V8: float
    V9: float
    V10: float
    V11: float
    V12: float
    V13: float
    V14: float
    V15: float
    V16: float
    V17: float
    V18: float
    V19: float
    V20: float
    V21: float
    V22: float
    V23: float
    V24: float
    V25: float
    V26: float
    V27: float
    V28: float
    Amount: float = Field(..., ge=0, le=1_000_000, description="Transaction amount (>= 0)")

    @model_validator(mode="after")
    def validate_all_finite(self) -> "TransactionInput":
        """Reject NaN or infinite floating-point numbers on any feature."""
        for field_name in self.__class__.model_fields:
            value = getattr(self, field_name)
            if not math.isfinite(value):
                raise ValueError(f"Feature '{field_name}' must be a finite number.")
        return self

    def to_ordered_dict(self) -> dict[str, float]:
        """Return features in the exact column order used during model training."""
        ordered_keys = ["Time"] + [f"V{i}" for i in range(1, 29)] + ["Amount"]
        return {key: float(getattr(self, key)) for key in ordered_keys}


class PredictionResponse(BaseModel):
    """Structured prediction payload returned by POST /predict."""

    id: str | None = None
    transaction_amount: float
    prediction: Literal[0, 1]
    label: Literal["Genuine", "Fraudulent"]
    readable_result: str
    fraud_probability: float = Field(..., ge=0.0, le=1.0)
    risk_level: Literal["Low", "Medium", "High"]
    explanation: str
    saved_to_db: bool
    storage_message: str | None = None
    created_at: str | None = None
    disclaimer: str = (
        "Educational demonstration only — not a production banking authorization system."
    )


class TransactionRecord(BaseModel):
    """Transaction record persisted in Supabase PostgreSQL."""

    id: str
    transaction_amount: float
    prediction: Literal[0, 1]
    label: Literal["Genuine", "Fraudulent"]
    fraud_probability: float
    created_at: str

    @field_validator("prediction", mode="before")
    @classmethod
    def coerce_prediction(cls, value: Any) -> int:
        return int(value)


class TransactionsListResponse(BaseModel):
    """Response schema for GET /transactions."""

    database_configured: bool
    total: int
    transactions: list[TransactionRecord]
    message: str | None = None


class HealthResponse(BaseModel):
    """Response schema for GET /health."""

    status: Literal["ok", "degraded"]
    model_loaded: bool
    model_name: str | None = None
    database_configured: bool
    database_connected: bool
    message: str
