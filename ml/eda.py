"""Exploratory Data Analysis (EDA) for the ULB Credit Card Fraud dataset.

Reads the real creditcard.csv file, checks data quality, compares Genuine (0)
vs Fraudulent (1) transactions across amount, time, and PCA features, and
saves a structured JSON report for our analytics dashboard.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

PROJECT_ROOT = Path(__file__).resolve().parent.parent
RAW_DATASET_PATH = PROJECT_ROOT / "data" / "raw" / "creditcard.csv"
FALLBACK_DATASET_PATH = PROJECT_ROOT / "data" / "creditcard.csv"
DATASET_PATH = RAW_DATASET_PATH if RAW_DATASET_PATH.exists() else FALLBACK_DATASET_PATH
EDA_REPORT_PATH = PROJECT_ROOT / "ml" / "artifacts" / "eda_report.json"

AMOUNT_BINS = [0.0, 10.0, 50.0, 200.0, 1000.0, float("inf")]
AMOUNT_LABELS = ["0-10", "10-50", "50-200", "200-1000", "1000+"]


def summarize_amount(series: pd.Series) -> dict[str, float]:
    """Compute descriptive statistics for transaction amounts."""
    return {
        "count": int(series.count()),
        "min": round(float(series.min()), 2),
        "p25": round(float(series.quantile(0.25)), 2),
        "median": round(float(series.median()), 2),
        "mean": round(float(series.mean()), 2),
        "p75": round(float(series.quantile(0.75)), 2),
        "p95": round(float(series.quantile(0.95)), 2),
        "max": round(float(series.max()), 2),
    }


def run_eda(dataset_path: Path = DATASET_PATH) -> dict[str, Any]:
    """Perform EDA on creditcard.csv and return structured findings."""
    if not dataset_path.exists():
        raise FileNotFoundError(
            f"Dataset not found at {dataset_path}. Run Phase 3 inspection first."
        )

    df = pd.read_csv(dataset_path)

    # 1. Data quality checks
    raw_rows = int(len(df))
    missing_values = int(df.isna().sum().sum())
    negative_amounts = int((df["Amount"] < 0).sum())
    invalid_classes = int((~df["Class"].isin([0, 1])).sum())

    dup_mask = df.duplicated()
    total_duplicates = int(dup_mask.sum())
    fraud_duplicates = int(df.loc[dup_mask, "Class"].sum())
    genuine_duplicates = total_duplicates - fraud_duplicates

    # Deduplicated view used for clean modeling
    df_clean = df.drop_duplicates().reset_index(drop=True)
    clean_rows = int(len(df_clean))
    clean_genuine = int((df_clean["Class"] == 0).sum())
    clean_fraud = int((df_clean["Class"] == 1).sum())

    # 2. Amount distribution by class (on deduplicated data)
    genuine_amounts = df_clean.loc[df_clean["Class"] == 0, "Amount"]
    fraud_amounts = df_clean.loc[df_clean["Class"] == 1, "Amount"]

    # Amount buckets to compare fraud rate across transaction sizes
    bucket_series = pd.cut(
        df_clean["Amount"],
        bins=AMOUNT_BINS,
        labels=AMOUNT_LABELS,
        include_lowest=True,
    )
    amount_buckets = []
    for label in AMOUNT_LABELS:
        mask = bucket_series == label
        total_in_bucket = int(mask.sum())
        fraud_in_bucket = int(df_clean.loc[mask, "Class"].sum())
        genuine_in_bucket = total_in_bucket - fraud_in_bucket
        fraud_rate_pct = (
            round((fraud_in_bucket / total_in_bucket) * 100, 4)
            if total_in_bucket > 0
            else 0.0
        )
        amount_buckets.append(
            {
                "range": label,
                "total": total_in_bucket,
                "genuine": genuine_in_bucket,
                "fraud": fraud_in_bucket,
                "fraud_rate_pct": fraud_rate_pct,
            }
        )

    # 3. Hourly pattern across the 24-hour cycle (Time is seconds since first tx)
    df_clean["hour_of_day"] = ((df_clean["Time"] // 3600) % 24).astype(int)
    hourly_stats = []
    for hour in range(24):
        hour_slice = df_clean[df_clean["hour_of_day"] == hour]
        total_h = int(len(hour_slice))
        fraud_h = int((hour_slice["Class"] == 1).sum())
        genuine_h = total_h - fraud_h
        fraud_rate_h = round((fraud_h / total_h) * 100, 4) if total_h > 0 else 0.0
        hourly_stats.append(
            {
                "hour": hour,
                "total": total_h,
                "genuine": genuine_h,
                "fraud": fraud_h,
                "fraud_rate_pct": fraud_rate_h,
            }
        )

    # 4. Top features correlated with Class (Pearson correlation)
    feature_cols = [c for c in df_clean.columns if c not in ("Class", "hour_of_day")]
    correlations = (
        df_clean[feature_cols]
        .corrwith(df_clean["Class"])
        .dropna()
    )
    top_correlated = (
        correlations.reindex(correlations.abs().sort_values(ascending=False).index)
        .head(10)
    )
    top_feature_correlations = [
        {
            "feature": str(feat),
            "correlation": round(float(val), 4),
            "abs_correlation": round(float(abs(val)), 4),
        }
        for feat, val in top_correlated.items()
    ]

    return {
        "dataset_path": str(dataset_path),
        "raw_summary": {
            "rows": raw_rows,
            "columns": int(df.shape[1]),
            "missing_values": missing_values,
            "negative_amounts": negative_amounts,
            "invalid_classes": invalid_classes,
            "duplicate_rows": total_duplicates,
            "duplicate_genuine": genuine_duplicates,
            "duplicate_fraud": fraud_duplicates,
        },
        "clean_summary": {
            "rows": clean_rows,
            "genuine_count": clean_genuine,
            "fraud_count": clean_fraud,
            "fraud_percentage": round((clean_fraud / clean_rows) * 100, 4),
            "imbalance_ratio": round(float(clean_genuine / clean_fraud), 2),
        },
        "amount_by_class": {
            "genuine": summarize_amount(genuine_amounts),
            "fraud": summarize_amount(fraud_amounts),
        },
        "amount_buckets": amount_buckets,
        "hourly_distribution": hourly_stats,
        "top_feature_correlations": top_feature_correlations,
    }


def print_eda_report(report: dict[str, Any]) -> None:
    """Print readable EDA highlights."""
    raw = report["raw_summary"]
    clean = report["clean_summary"]
    amt_g = report["amount_by_class"]["genuine"]
    amt_f = report["amount_by_class"]["fraud"]

    print("=" * 65)
    print("EXPLORATORY DATA ANALYSIS (EDA) REPORT")
    print("=" * 65)
    print(f"Raw rows              : {raw['rows']:,}")
    print(
        f"Duplicate rows        : {raw['duplicate_rows']:,} "
        f"(Genuine={raw['duplicate_genuine']:,}, Fraud={raw['duplicate_fraud']:,})"
    )
    print(f"Missing / invalid     : missing={raw['missing_values']}, neg_amount={raw['negative_amounts']}")
    print(f"Clean rows after dedup: {clean['rows']:,}")
    print(
        f"Clean class balance   : Genuine={clean['genuine_count']:,} vs "
        f"Fraud={clean['fraud_count']:,} ({clean['fraud_percentage']}% | "
        f"ratio {clean['imbalance_ratio']}:1)"
    )
    print("-" * 65)
    print("Amount Statistics (EUR):")
    print(
        f"  Genuine -> median={amt_g['median']}, mean={amt_g['mean']}, "
        f"p95={amt_g['p95']}, max={amt_g['max']}"
    )
    print(
        f"  Fraud   -> median={amt_f['median']}, mean={amt_f['mean']}, "
        f"p95={amt_f['p95']}, max={amt_f['max']}"
    )
    print("-" * 65)
    print("Amount Buckets (Fraud Rate):")
    for b in report["amount_buckets"]:
        print(
            f"  {b['range']:<8} | total={b['total']:>7,} | fraud={b['fraud']:>3} "
            f"| fraud_rate={b['fraud_rate_pct']}%"
        )
    print("-" * 65)
    print("Top 10 Features Most Correlated with Fraud (Class):")
    for item in report["top_feature_correlations"]:
        print(f"  {item['feature']:<6} : corr = {item['correlation']:+.4f}")
    print("=" * 65)


def main() -> int:
    try:
        report = run_eda()
    except FileNotFoundError as exc:
        print(f"[ERROR] {exc}", file=sys.stderr)
        return 1

    print_eda_report(report)
    EDA_REPORT_PATH.parent.mkdir(parents=True, exist_ok=True)
    EDA_REPORT_PATH.write_text(json.dumps(report, indent=2), encoding="utf-8")
    print(f"Saved EDA report to: {EDA_REPORT_PATH}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
