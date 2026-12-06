"""Dataset inspection and validation script for the ULB Credit Card Fraud dataset."""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_DATASET_PATH = PROJECT_ROOT / "data" / "raw" / "creditcard.csv"
FALLBACK_DATASET_PATH = PROJECT_ROOT / "data" / "creditcard.csv"
DEFAULT_DATASET_PATH = RAW_DATASET_PATH if RAW_DATASET_PATH.exists() else FALLBACK_DATASET_PATH
SUMMARY_OUTPUT_PATH = PROJECT_ROOT / "ml" / "artifacts" / "dataset_summary.json"

EXPECTED_COLUMNS = (
    ["Time"]
    + [f"V{i}" for i in range(1, 29)]
    + ["Amount", "Class"]
)


def inspect_dataset(dataset_path: Path = DEFAULT_DATASET_PATH) -> dict[str, Any]:
    """Validate and summarize creditcard.csv without modifying or fabricating data."""
    if not dataset_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at: {dataset_path}\n"
            "Please download the ULB Credit Card Fraud Detection dataset from:\n"
            "  https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud\n"
            f"Extract 'creditcard.csv' and place it inside: {dataset_path.parent}"
        )

    df = pd.read_csv(dataset_path)

    actual_columns = list(df.columns)
    missing_columns = [col for col in EXPECTED_COLUMNS if col not in actual_columns]
    extra_columns = [col for col in actual_columns if col not in EXPECTED_COLUMNS]

    missing_values_per_col = df.isna().sum()
    total_missing = int(missing_values_per_col.sum())
    duplicate_rows = int(df.duplicated().sum())

    class_counts = (
        df["Class"].value_counts().sort_index().to_dict()
        if "Class" in df.columns
        else {}
    )
    total_rows = int(len(df))
    genuine_count = int(class_counts.get(0, 0))
    fraud_count = int(class_counts.get(1, 0))
    fraud_percentage = round((fraud_count / total_rows) * 100, 4) if total_rows else 0.0

    non_numeric_columns = [
        col for col in df.columns if not pd.api.types.is_numeric_dtype(df[col])
    ]

    summary: dict[str, Any] = {
        "dataset_path": str(dataset_path),
        "file_size_bytes": int(dataset_path.stat().st_size),
        "file_size_mb": round(dataset_path.stat().st_size / (1024 * 1024), 2),
        "num_rows": total_rows,
        "num_columns": int(df.shape[1]),
        "column_names": actual_columns,
        "columns_match_expected": actual_columns == EXPECTED_COLUMNS,
        "missing_columns": missing_columns,
        "extra_columns": extra_columns,
        "non_numeric_columns": non_numeric_columns,
        "total_missing_values": total_missing,
        "duplicate_rows": duplicate_rows,
        "class_distribution": {
            "genuine_0": genuine_count,
            "fraud_1": fraud_count,
            "fraud_percentage": fraud_percentage,
        },
        "amount_stats": {
            "min": round(float(df["Amount"].min()), 2),
            "median": round(float(df["Amount"].median()), 2),
            "mean": round(float(df["Amount"].mean()), 2),
            "max": round(float(df["Amount"].max()), 2),
        }
        if "Amount" in df.columns and total_rows > 0
        else {},
        "time_stats": {
            "min": round(float(df["Time"].min()), 2),
            "max": round(float(df["Time"].max()), 2),
        }
        if "Time" in df.columns and total_rows > 0
        else {},
        "dtypes": {col: str(dtype) for col, dtype in df.dtypes.items()},
    }
    return summary


def print_report(summary: dict[str, Any]) -> None:
    """Print a clean, readable validation report to the console."""
    print("=" * 60)
    print("ULB CREDIT CARD FRAUD DATASET - INSPECTION REPORT")
    print("=" * 60)
    print(f"File path          : {summary['dataset_path']}")
    print(f"File size          : {summary['file_size_mb']} MB ({summary['file_size_bytes']:,} bytes)")
    print(f"Rows x Columns     : {summary['num_rows']:,} x {summary['num_columns']}")
    print(f"Column names       : {', '.join(summary['column_names'])}")
    print(f"Exact schema match : {summary['columns_match_expected']}")
    if summary["missing_columns"]:
        print(f"Missing columns    : {summary['missing_columns']}")
    if summary["extra_columns"]:
        print(f"Extra columns      : {summary['extra_columns']}")
    print(f"Non-numeric cols   : {summary['non_numeric_columns'] or 'None (all numeric)'}")
    print(f"Missing values     : {summary['total_missing_values']}")
    print(f"Duplicate rows     : {summary['duplicate_rows']:,}")
    dist = summary["class_distribution"]
    print("-" * 60)
    print("Class Distribution:")
    print(f"  0 (Genuine)      : {dist['genuine_0']:,}")
    print(f"  1 (Fraudulent)   : {dist['fraud_1']:,} ({dist['fraud_percentage']}%)")
    if summary["amount_stats"]:
        amt = summary["amount_stats"]
        print("-" * 60)
        print(
            f"Amount (EUR)       : min={amt['min']}, median={amt['median']}, "
            f"mean={amt['mean']}, max={amt['max']}"
        )
    if summary["time_stats"]:
        tm = summary["time_stats"]
        print(f"Time (seconds)     : min={tm['min']}, max={tm['max']}")
    print("=" * 60)


def main() -> int:
    try:
        summary = inspect_dataset()
    except FileNotFoundError as exc:
        print(f"[MISSING DATASET] {exc}", file=sys.stderr)
        return 1

    print_report(summary)

    SUMMARY_OUTPUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    SUMMARY_OUTPUT_PATH.write_text(json.dumps(summary, indent=2), encoding="utf-8")
    print(f"Saved inspection summary to: {SUMMARY_OUTPUT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
