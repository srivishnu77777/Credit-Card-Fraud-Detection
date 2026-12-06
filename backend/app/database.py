"""Supabase PostgreSQL storage layer for transaction predictions.

Reads credentials strictly from server-side environment variables and degrades
gracefully if Supabase is not configured yet (Phase 7).
"""

from __future__ import annotations

from typing import Any

from supabase import Client, create_client


class SupabaseTransactionStore:
    """Handles persistence and analytics queries against the Supabase 'transactions' table."""

    TABLE_NAME = "transactions"

    def __init__(self, supabase_url: str, supabase_key: str, is_configured: bool) -> None:
        self.is_configured = is_configured
        self._client: Client | None = None
        if is_configured:
            self._client = create_client(supabase_url, supabase_key)

    def check_connection(self) -> bool:
        """Verify whether Supabase responds to a lightweight query."""
        if not self.is_configured or self._client is None:
            return False
        try:
            self._client.table(self.TABLE_NAME).select("id").limit(1).execute()
            return True
        except Exception:
            return False

    def save_transaction(
        self,
        transaction_amount: float,
        prediction: int,
        fraud_probability: float,
    ) -> dict[str, Any] | None:
        """Insert a prediction record into Supabase and return the saved row."""
        if not self.is_configured or self._client is None:
            return None

        payload = {
            "transaction_amount": float(transaction_amount),
            "prediction": int(prediction),
            "fraud_probability": float(fraud_probability),
        }
        response = self._client.table(self.TABLE_NAME).insert(payload).execute()
        rows = response.data or []
        return rows[0] if rows else None

    def list_transactions(
        self,
        limit: int = 100,
        offset: int = 0,
        prediction: int | None = None,
    ) -> list[dict[str, Any]]:
        """Fetch prediction history ordered newest-first."""
        if not self.is_configured or self._client is None:
            return []

        query = (
            self._client.table(self.TABLE_NAME)
            .select("id, transaction_amount, prediction, fraud_probability, created_at")
            .order("created_at", desc=True)
        )
        if prediction in (0, 1):
            query = query.eq("prediction", prediction)

        response = query.range(offset, offset + limit - 1).execute()
        return response.data or []

    def compute_live_stats(self, recent_limit: int = 10) -> dict[str, Any]:
        """Compute live transaction analytics from persisted Supabase rows."""
        if not self.is_configured or self._client is None:
            return {
                "total_transactions": 0,
                "genuine_transactions": 0,
                "fraudulent_transactions": 0,
                "fraud_detection_rate_pct": 0.0,
                "average_amount": 0.0,
                "average_fraud_probability": 0.0,
                "recent_transactions": [],
            }

        response = (
            self._client.table(self.TABLE_NAME)
            .select("id, transaction_amount, prediction, fraud_probability, created_at")
            .order("created_at", desc=True)
            .limit(5000)
            .execute()
        )
        rows = response.data or []
        total = len(rows)
        if total == 0:
            return {
                "total_transactions": 0,
                "genuine_transactions": 0,
                "fraudulent_transactions": 0,
                "fraud_detection_rate_pct": 0.0,
                "average_amount": 0.0,
                "average_fraud_probability": 0.0,
                "recent_transactions": [],
            }

        fraud_count = sum(1 for r in rows if int(r["prediction"]) == 1)
        genuine_count = total - fraud_count
        avg_amount = round(sum(float(r["transaction_amount"]) for r in rows) / total, 2)
        avg_prob = round(sum(float(r["fraud_probability"]) for r in rows) / total, 4)

        return {
            "total_transactions": total,
            "genuine_transactions": genuine_count,
            "fraudulent_transactions": fraud_count,
            "fraud_detection_rate_pct": round((fraud_count / total) * 100, 2),
            "average_amount": avg_amount,
            "average_fraud_probability": avg_prob,
            "recent_transactions": rows[:recent_limit],
        }
