"""Model training, comparison, evaluation, and Joblib serialization pipeline.

Trains and evaluates multiple fraud-detection classifiers on the real ULB
creditcard.csv dataset while preventing data leakage:
  1. Removes exact duplicate rows before splitting.
  2. Performs a stratified 80/20 train/test split FIRST.
  3. Fits scaling (RobustScaler on Time & Amount) and optional SMOTE ONLY inside
     training pipelines—never touching the held-out test set.
  4. Evaluates models with Precision, Recall, F1-score, ROC-AUC, PR-AUC, and
     Confusion Matrix, selecting the best model by Precision-Recall AUC.
"""

from __future__ import annotations

import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from imblearn.over_sampling import SMOTE
from imblearn.pipeline import Pipeline as ImblearnPipeline
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (
    accuracy_score,
    average_precision_score,
    confusion_matrix,
    f1_score,
    precision_score,
    recall_score,
    roc_auc_score,
)
from sklearn.model_selection import train_test_split
from sklearn.pipeline import Pipeline as SklearnPipeline
from sklearn.preprocessing import RobustScaler
from sklearn.tree import DecisionTreeClassifier

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_DATASET_PATH = PROJECT_ROOT / "data" / "raw" / "creditcard.csv"
FALLBACK_DATASET_PATH = PROJECT_ROOT / "data" / "creditcard.csv"
DATASET_PATH = RAW_DATASET_PATH if RAW_DATASET_PATH.exists() else FALLBACK_DATASET_PATH

ARTIFACTS_DIR = PROJECT_ROOT / "ml" / "artifacts"
BEST_MODEL_PATH = ARTIFACTS_DIR / "best_fraud_model.joblib"
METRICS_PATH = ARTIFACTS_DIR / "model_metrics.json"
SAMPLES_PATH = ARTIFACTS_DIR / "sample_transactions.json"

FEATURE_COLUMNS = ["Time"] + [f"V{i}" for i in range(1, 29)] + ["Amount"]
SCALE_COLUMNS = ["Time", "Amount"]
PASSTHROUGH_COLUMNS = [f"V{i}" for i in range(1, 29)]
RANDOM_STATE = 42
TEST_SIZE = 0.2


def make_preprocessor() -> ColumnTransformer:
    """Create an unfitted ColumnTransformer so each pipeline fits on train only."""
    return ColumnTransformer(
        transformers=[
            ("scale_time_amount", RobustScaler(), SCALE_COLUMNS),
            ("passthrough_pca", "passthrough", PASSTHROUGH_COLUMNS),
        ],
        remainder="drop",
        verbose_feature_names_out=False,
    )


def build_candidate_models() -> dict[str, dict[str, Any]]:
    """Define candidate pipelines covering Logistic Regression, Decision Tree, and Random Forest."""
    return {
        "logistic_regression_balanced": {
            "display_name": "Logistic Regression (Class-Weighted)",
            "algorithm": "Logistic Regression",
            "imbalance_strategy": "class_weight='balanced'",
            "pipeline": SklearnPipeline(
                steps=[
                    ("preprocessor", make_preprocessor()),
                    (
                        "classifier",
                        LogisticRegression(
                            max_iter=1000,
                            class_weight="balanced",
                            random_state=RANDOM_STATE,
                        ),
                    ),
                ]
            ),
        },
        "logistic_regression_smote": {
            "display_name": "Logistic Regression (SMOTE)",
            "algorithm": "Logistic Regression",
            "imbalance_strategy": "SMOTE (sampling_strategy=0.2, train-only)",
            "pipeline": ImblearnPipeline(
                steps=[
                    ("preprocessor", make_preprocessor()),
                    ("smote", SMOTE(sampling_strategy=0.2, random_state=RANDOM_STATE)),
                    (
                        "classifier",
                        LogisticRegression(
                            max_iter=1000,
                            random_state=RANDOM_STATE,
                        ),
                    ),
                ]
            ),
        },
        "decision_tree_balanced": {
            "display_name": "Decision Tree (Class-Weighted)",
            "algorithm": "Decision Tree",
            "imbalance_strategy": "class_weight='balanced'",
            "pipeline": SklearnPipeline(
                steps=[
                    ("preprocessor", make_preprocessor()),
                    (
                        "classifier",
                        DecisionTreeClassifier(
                            max_depth=8,
                            min_samples_leaf=5,
                            class_weight="balanced",
                            random_state=RANDOM_STATE,
                        ),
                    ),
                ]
            ),
        },
        "random_forest_balanced": {
            "display_name": "Random Forest (Class-Weighted)",
            "algorithm": "Random Forest",
            "imbalance_strategy": "class_weight='balanced_subsample'",
            "pipeline": SklearnPipeline(
                steps=[
                    ("preprocessor", make_preprocessor()),
                    (
                        "classifier",
                        RandomForestClassifier(
                            n_estimators=150,
                            max_depth=14,
                            min_samples_leaf=2,
                            class_weight="balanced_subsample",
                            n_jobs=-1,
                            random_state=RANDOM_STATE,
                        ),
                    ),
                ]
            ),
        },
    }


def evaluate_model(
    pipeline: Any,
    X_test: pd.DataFrame,
    y_test: pd.Series,
) -> dict[str, Any]:
    """Evaluate a fitted pipeline on the untouched test split."""
    infer_start = time.perf_counter()
    y_pred = pipeline.predict(X_test)
    y_prob = pipeline.predict_proba(X_test)[:, 1]
    infer_elapsed = time.perf_counter() - infer_start

    tn, fp, fn, tp = confusion_matrix(y_test, y_pred).ravel()

    return {
        "precision": round(float(precision_score(y_test, y_pred, zero_division=0)), 4),
        "recall": round(float(recall_score(y_test, y_pred, zero_division=0)), 4),
        "f1_score": round(float(f1_score(y_test, y_pred, zero_division=0)), 4),
        "roc_auc": round(float(roc_auc_score(y_test, y_prob)), 4),
        "pr_auc": round(float(average_precision_score(y_test, y_prob)), 4),
        "accuracy_reference_only": round(float(accuracy_score(y_test, y_pred)), 4),
        "confusion_matrix": {
            "tn": int(tn),
            "fp": int(fp),
            "fn": int(fn),
            "tp": int(tp),
        },
        "inference_time_ms": round(infer_elapsed * 1000, 2),
    }


def save_sample_transactions(
    X_test: pd.DataFrame,
    y_test: pd.Series,
    best_pipeline: Any,
) -> None:
    """Save 2 real anonymized test-set examples (1 genuine, 1 fraud) for testing/demo."""
    test_probs = best_pipeline.predict_proba(X_test)[:, 1]

    genuine_indices = np.where((y_test.values == 0) & (test_probs < 0.1))[0]
    fraud_indices = np.where((y_test.values == 1) & (test_probs >= 0.8))[0]

    genuine_idx = int(genuine_indices[0]) if len(genuine_indices) else int(np.where(y_test.values == 0)[0][0])
    fraud_idx = int(fraud_indices[0]) if len(fraud_indices) else int(np.where(y_test.values == 1)[0][0])

    def row_to_dict(idx: int, label: str) -> dict[str, Any]:
        row = X_test.iloc[idx]
        return {
            "label": label,
            "actual_class": int(y_test.iloc[idx]),
            "features": {col: round(float(row[col]), 6) for col in FEATURE_COLUMNS},
        }

    payload = {
        "note": "Anonymized PCA test-set rows from ULB creditcard.csv for API verification and educational demo presets.",
        "samples": [
            row_to_dict(genuine_idx, "Sample Genuine Transaction (Test Set)"),
            row_to_dict(fraud_idx, "Sample Fraudulent Transaction (Test Set)"),
        ],
    }
    SAMPLES_PATH.write_text(json.dumps(payload, indent=2), encoding="utf-8")


def train_and_evaluate(dataset_path: Path = DATASET_PATH) -> dict[str, Any]:
    """Run the end-to-end training and evaluation workflow."""
    if not dataset_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {dataset_path}. Please run Phase 3 first."
        )

    print(f"Loading dataset from: {dataset_path}")
    df = pd.read_csv(dataset_path)
    raw_count = int(len(df))

    # Drop exact duplicates before splitting to prevent duplicate-row leakage
    df_clean = df.drop_duplicates().reset_index(drop=True)
    clean_count = int(len(df_clean))
    removed_duplicates = raw_count - clean_count
    print(f"Removed {removed_duplicates:,} duplicate rows -> {clean_count:,} unique rows.")

    X = df_clean[FEATURE_COLUMNS]
    y = df_clean["Class"].astype(int)

    # Stratified split BEFORE any scaling or resampling
    X_train, X_test, y_train, y_test = train_test_split(
        X,
        y,
        test_size=TEST_SIZE,
        stratify=y,
        random_state=RANDOM_STATE,
    )
    print(
        f"Train split: {len(X_train):,} rows (fraud={int(y_train.sum())}) | "
        f"Test split: {len(X_test):,} rows (fraud={int(y_test.sum())})"
    )

    candidates = build_candidate_models()
    results: list[dict[str, Any]] = []
    fitted_pipelines: dict[str, Any] = {}

    for key, spec in candidates.items():
        print(f"\nTraining: {spec['display_name']} ...")
        train_start = time.perf_counter()
        pipeline = spec["pipeline"]
        pipeline.fit(X_train, y_train)
        train_elapsed = time.perf_counter() - train_start

        metrics = evaluate_model(pipeline, X_test, y_test)
        record = {
            "model_key": key,
            "display_name": spec["display_name"],
            "algorithm": spec["algorithm"],
            "imbalance_strategy": spec["imbalance_strategy"],
            "training_time_sec": round(train_elapsed, 2),
            **metrics,
        }
        results.append(record)
        fitted_pipelines[key] = pipeline

        cm = metrics["confusion_matrix"]
        print(
            f"  Done in {record['training_time_sec']}s | "
            f"PR-AUC={metrics['pr_auc']:.4f} | ROC-AUC={metrics['roc_auc']:.4f} | "
            f"Precision={metrics['precision']:.4f} | Recall={metrics['recall']:.4f} | "
            f"F1={metrics['f1_score']:.4f}"
        )
        print(
            f"  Confusion Matrix -> TN={cm['tn']:,}, FP={cm['fp']:,}, "
            f"FN={cm['fn']:,}, TP={cm['tp']:,}"
        )

    # Select best model by PR-AUC (primary metric for extreme fraud imbalance), then F1-score
    best_record = max(results, key=lambda r: (r["pr_auc"], r["f1_score"]))
    best_key = best_record["model_key"]
    best_pipeline = fitted_pipelines[best_key]

    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(best_pipeline, BEST_MODEL_PATH, compress=3)
    model_size_mb = round(BEST_MODEL_PATH.stat().st_size / (1024 * 1024), 3)

    save_sample_transactions(X_test, y_test, best_pipeline)

    summary = {
        "trained_at_utc": datetime.now(timezone.utc).isoformat(),
        "dataset": {
            "path": str(dataset_path),
            "raw_rows": raw_count,
            "duplicates_removed": removed_duplicates,
            "clean_rows": clean_count,
            "train_rows": int(len(X_train)),
            "train_fraud": int(y_train.sum()),
            "train_genuine": int((y_train == 0).sum()),
            "test_rows": int(len(X_test)),
            "test_fraud": int(y_test.sum()),
            "test_genuine": int((y_test == 0).sum()),
            "test_size_ratio": TEST_SIZE,
            "random_state": RANDOM_STATE,
        },
        "preprocessing": {
            "scaled_features": SCALE_COLUMNS,
            "scaler": "RobustScaler (fitted on training split only)",
            "passthrough_features": PASSTHROUGH_COLUMNS,
            "feature_columns": FEATURE_COLUMNS,
        },
        "selection_criterion": "Highest Precision-Recall AUC (pr_auc), with F1-score as tie-breaker",
        "best_model": {
            **best_record,
            "artifact_path": str(BEST_MODEL_PATH),
            "artifact_size_mb": model_size_mb,
        },
        "models": results,
    }

    METRICS_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print("\n" + "=" * 65)
    print(f"BEST MODEL SELECTED: {best_record['display_name']}")
    print(
        f"PR-AUC={best_record['pr_auc']:.4f}, F1={best_record['f1_score']:.4f}, "
        f"Precision={best_record['precision']:.4f}, Recall={best_record['recall']:.4f}, "
        f"ROC-AUC={best_record['roc_auc']:.4f}"
    )
    print(f"Saved Joblib artifact : {BEST_MODEL_PATH} ({model_size_mb} MB)")
    print(f"Saved metrics report  : {METRICS_PATH}")
    print(f"Saved sample inputs   : {SAMPLES_PATH}")
    print("=" * 65)
    return summary


def main() -> int:
    try:
        train_and_evaluate()
    except FileNotFoundError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
