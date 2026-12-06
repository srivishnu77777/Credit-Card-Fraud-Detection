"""FastAPI application entry point for Credit Card Fraud Detection."""

from __future__ import annotations

from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, Query, Request
from fastapi.middleware.cors import CORSMiddleware

from .config import Settings, get_settings
from .database import SupabaseTransactionStore
from .ml_service import FraudModelService
from .schemas import (
    HealthResponse,
    PredictionResponse,
    TransactionInput,
    TransactionRecord,
    TransactionsListResponse,
)


def _format_db_row(row: dict[str, Any]) -> TransactionRecord:
    pred = int(row["prediction"])
    return TransactionRecord(
        id=str(row["id"]),
        transaction_amount=round(float(row["transaction_amount"]), 2),
        prediction=1 if pred == 1 else 0,
        label="Fraudulent" if pred == 1 else "Genuine",
        fraud_probability=round(float(row["fraud_probability"]), 6),
        created_at=str(row["created_at"]),
    )


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    settings = custom_settings or get_settings()

    model_service = FraudModelService(
        model_path=settings.model_path,
        metrics_path=settings.metrics_path,
        eda_path=settings.eda_path,
        samples_path=settings.samples_path,
    )
    db_store = SupabaseTransactionStore(
        supabase_url=settings.supabase_url,
        supabase_key=settings.supabase_key,
        is_configured=settings.is_supabase_configured,
    )

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        try:
            model_service.load()
        except FileNotFoundError as exc:
            # Keep app inspectable on /health if model artifact is missing
            app.state.model_load_error = str(exc)
        else:
            app.state.model_load_error = None
        yield

    app = FastAPI(
        title=settings.app_name,
        version=settings.app_version,
        description=(
            "Educational Credit Card Fraud Detection API built with FastAPI, "
            "Scikit-learn, and Supabase."
        ),
        lifespan=lifespan,
    )

    app.state.settings = settings
    app.state.model_service = model_service
    app.state.db_store = db_store
    app.state.model_load_error = None

    app.add_middleware(
        CORSMiddleware,
        allow_origins=settings.frontend_origins,
        allow_credentials=True,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/health", response_model=HealthResponse, tags=["System"])
    def health_check(request: Request) -> HealthResponse:
        """Report API, ML model, and database readiness without leaking secrets."""
        svc: FraudModelService = request.app.state.model_service
        store: SupabaseTransactionStore = request.app.state.db_store

        db_connected = store.check_connection() if store.is_configured else False
        model_ok = svc.is_loaded

        if model_ok and (not store.is_configured or db_connected):
            status = "ok"
            message = (
                "API and ML model are ready."
                if db_connected
                else "API and ML model are ready (Supabase not configured yet)."
            )
        else:
            status = "degraded"
            message = (
                request.app.state.model_load_error
                or "ML model is ready, but Supabase connection failed."
            )

        return HealthResponse(
            status=status,
            model_loaded=model_ok,
            model_name=svc.best_model_name,
            database_configured=store.is_configured,
            database_connected=db_connected,
            message=message,
        )

    @app.post("/predict", response_model=PredictionResponse, tags=["Prediction"])
    def predict_transaction(
        payload: TransactionInput,
        request: Request,
    ) -> PredictionResponse:
        """Predict whether a transaction is Genuine (0) or Fraudulent (1)."""
        svc: FraudModelService = request.app.state.model_service
        store: SupabaseTransactionStore = request.app.state.db_store

        if not svc.is_loaded:
            raise HTTPException(
                status_code=503,
                detail="Machine learning model is not loaded. Run ml/train_models.py first.",
            )

        result = svc.predict(payload)

        saved_to_db = False
        storage_message: str | None = None
        record_id: str | None = None
        created_at: str | None = None

        if store.is_configured:
            try:
                saved_row = store.save_transaction(
                    transaction_amount=result["transaction_amount"],
                    prediction=result["prediction"],
                    fraud_probability=result["fraud_probability"],
                )
                if saved_row is not None:
                    saved_to_db = True
                    record_id = str(saved_row.get("id"))
                    created_at = str(saved_row.get("created_at"))
                    storage_message = "Prediction saved to Supabase."
            except Exception:
                # Never expose raw database credentials or connection strings
                storage_message = (
                    "Prediction computed, but saving to Supabase failed. "
                    "Check database schema and Supabase settings."
                )
        else:
            storage_message = (
                "Prediction computed. Supabase is not configured yet, so history was not persisted."
            )

        return PredictionResponse(
            id=record_id,
            transaction_amount=result["transaction_amount"],
            prediction=result["prediction"],
            label=result["label"],
            readable_result=result["readable_result"],
            fraud_probability=result["fraud_probability"],
            risk_level=result["risk_level"],
            explanation=result["explanation"],
            saved_to_db=saved_to_db,
            storage_message=storage_message,
            created_at=created_at,
        )

    @app.get("/transactions", response_model=TransactionsListResponse, tags=["Transactions"])
    def get_transactions(
        request: Request,
        limit: int = Query(default=100, ge=1, le=500),
        offset: int = Query(default=0, ge=0),
        prediction: int | None = Query(default=None, ge=0, le=1),
        search: str | None = Query(default=None, max_length=64),
    ) -> TransactionsListResponse:
        """Retrieve saved prediction history from Supabase."""
        store: SupabaseTransactionStore = request.app.state.db_store

        if not store.is_configured:
            return TransactionsListResponse(
                database_configured=False,
                total=0,
                transactions=[],
                message="Supabase is not configured yet. Complete Phase 7 to store and view transaction history.",
            )

        try:
            raw_rows = store.list_transactions(
                limit=limit,
                offset=offset,
                prediction=prediction,
            )
        except Exception as exc:
            raise HTTPException(
                status_code=502,
                detail="Failed to fetch transactions from Supabase.",
            ) from exc

        records = [_format_db_row(row) for row in raw_rows]
        if search:
            term = search.strip().lower()
            records = [
                rec
                for rec in records
                if term in rec.id.lower()
                or term in rec.label.lower()
                or term in f"{rec.transaction_amount:.2f}"
            ]

        return TransactionsListResponse(
            database_configured=True,
            total=len(records),
            transactions=records,
        )

    @app.get("/analytics", tags=["Analytics"])
    def get_analytics(request: Request) -> dict[str, Any]:
        """Return live transaction stats alongside real ML training & EDA metrics."""
        svc: FraudModelService = request.app.state.model_service
        store: SupabaseTransactionStore = request.app.state.db_store

        db_error: str | None = None
        if store.is_configured:
            try:
                live_stats = store.compute_live_stats(recent_limit=10)
            except Exception:
                db_error = "Could not fetch live transaction stats from Supabase."
                live_stats = {
                    "total_transactions": 0,
                    "genuine_transactions": 0,
                    "fraudulent_transactions": 0,
                    "fraud_detection_rate_pct": 0.0,
                    "average_amount": 0.0,
                    "average_fraud_probability": 0.0,
                    "recent_transactions": [],
                }
        else:
            live_stats = store.compute_live_stats(recent_limit=10)

        formatted_recent = [
            _format_db_row(row).model_dump()
            for row in live_stats.get("recent_transactions", [])
        ]

        return {
            "database_configured": store.is_configured,
            "database_error": db_error,
            "live_transactions": {
                **live_stats,
                "recent_transactions": formatted_recent,
            },
            "model_metrics": svc.metrics,
            "eda_report": svc.eda,
            "sample_transactions": svc.samples.get("samples", []),
            "disclaimer": (
                "Educational demonstration only. PCA features V1-V28 are anonymized "
                "transformations from the ULB dataset, not real merchant or cardholder fields."
            ),
        }

    return app


app = create_app()
