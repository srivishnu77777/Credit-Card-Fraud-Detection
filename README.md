# Credit Card Fraud Detection Using Machine Learning (SentinelPay ML)

An end-to-end, full-stack machine learning web application that detects potentially fraudulent credit card transactions, explains predicted risk levels, persists prediction history in **Supabase (PostgreSQL)**, and visualizes both live prediction statistics and offline dataset/model benchmarks inside a modern **React + Tailwind CSS + Recharts** financial security dashboard.

> **Educational Disclaimer:** This project is built strictly as an **educational demonstration** of machine learning and full-stack software engineering. It is **not** a production banking authorization system and must never be used to approve or decline real financial transactions.

---

## Table of Contents

1. [Problem Statement & Objectives](#1-problem-statement--objectives)
2. [Technologies Used](#2-technologies-used)
3. [Project Architecture](#3-project-architecture)
4. [Folder Structure](#4-folder-structure)
5. [Dataset Description & Features](#5-dataset-description--features)
6. [Data Preprocessing & Leakage Prevention](#6-data-preprocessing--leakage-prevention)
7. [Machine Learning Algorithms & Actual Evaluation Results](#7-machine-learning-algorithms--actual-evaluation-results)
8. [Confusion Matrices & Model Limitations](#8-confusion-matrices--model-limitations)
9. [Frontend Features & Pages](#9-frontend-features--pages)
10. [Backend API Endpoints](#10-backend-api-endpoints)
11. [Supabase Database Schema & Setup](#11-supabase-database-schema--setup)
12. [Windows Setup Instructions](#12-windows-setup-instructions)
13. [Running FastAPI & React Simultaneously](#13-running-fastapi--react-simultaneously)
14. [Testing Instructions](#14-testing-instructions)

---

## 1. Problem Statement & Objectives

Credit card fraud datasets are **severely imbalanced**—more than 99.8% of transactions are legitimate, while less than 0.2% are fraudulent. A naive model that predicts "Genuine" every time achieves over 99.8% accuracy while catching zero fraud.

**Objectives:**
- Inspect, clean, and analyze the real ULB Credit Card Fraud dataset (`creditcard.csv`).
- Prevent data leakage by splitting train/test sets before any scaling or resampling.
- Train and compare multiple classifiers using fraud-appropriate metrics (**Precision, Recall, F1-score, ROC-AUC, Precision-Recall AUC**, and **Confusion Matrices**).
- Serve predictions via a validated **FastAPI** REST API using the exact training preprocessing pipeline saved with **Joblib**.
- Persist transaction predictions safely to **Supabase PostgreSQL** using server-side environment variables only.
- Deliver a dark navy/blue financial security dashboard (**SentinelPay ML**) built with React, Vite, Tailwind CSS, and Recharts.

---

## 2. Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 18, Vite 6, Tailwind CSS 3, Recharts, Lucide React |
| **Backend** | Python 3.12, FastAPI, Uvicorn, Pydantic v2, python-dotenv |
| **Machine Learning** | Pandas, NumPy, Scikit-learn, Imbalanced-learn (SMOTE), Joblib |
| **Database** | Supabase, PostgreSQL (with Row Level Security) |
| **Testing** | Pytest, HTTPX, FastAPI TestClient |

---

## 3. Project Architecture

```text
+--------------------------+        HTTPS / JSON        +-------------------------------+
|  React + Vite Frontend   | -------------------------> |       FastAPI Backend         |
|  (http://localhost:5173) |  GET /health               |   (http://127.0.0.1:8000)     |
|                          |  POST /predict             |                               |
|  - Dashboard             |  GET /transactions         |  - Pydantic Input Validation  |
|  - Transaction Detection |  GET /analytics            |  - Joblib ML Pipeline         |
|  - Transaction History   | <------------------------- |    (RobustScaler + RF Model)  |
|  - Analytics             |                            +---------------+---------------+
|  - About Model           |                                            |
+--------------------------+                                            | Server-Side Secret Key
                                                                        v
                                                        +-------------------------------+
                                                        |    Supabase (PostgreSQL)      |
                                                        |  Table: public.transactions   |
                                                        |  RLS Enabled (service_role)   |
                                                        +-------------------------------+
```

> **Security Design:** Supabase secret credentials live **only** in `backend/.env`. The React frontend communicates solely with FastAPI via `VITE_API_BASE_URL` and contains zero database secrets.

---

## 4. Folder Structure

```text
Credit_Card_Fraud_Detection/
├── .gitignore
├── README.md
├── data/
│   ├── .gitkeep
│   └── raw/
│       └── creditcard.csv                # ULB dataset (ignored by Git)
├── ml/
│   ├── inspect_data.py                   # Schema, missing values, duplicates & class check
│   ├── eda.py                            # Exploratory Data Analysis -> eda_report.json
│   ├── train_models.py                   # Leakage-free training, evaluation & Joblib export
│   └── artifacts/
│       ├── best_fraud_model.joblib       # Saved preprocessing + Random Forest pipeline
│       ├── dataset_summary.json          # Dataset inspection summary
│       ├── eda_report.json               # Amount buckets, hourly stats & correlations
│       ├── model_metrics.json            # Actual evaluation metrics & confusion matrices
│       └── sample_transactions.json      # Anonymized test-set samples for testing/demo
├── backend/
│   ├── .env                              # Local Supabase secrets (ignored by Git)
│   ├── .env.example                      # Safe template for backend environment variables
│   ├── requirements.txt                  # Pinned Python backend & ML dependencies
│   ├── app/
│   │   ├── __init__.py
│   │   ├── config.py                     # Settings & artifact path loader
│   │   ├── schemas.py                    # Pydantic v2 validation & response models
│   │   ├── ml_service.py                 # Joblib pipeline loader & inference service
│   │   ├── database.py                   # Supabase repository for transactions & live stats
│   │   └── main.py                       # FastAPI routes & CORS middleware
│   └── tests/
│       └── test_api.py                   # Automated pytest backend tests
├── supabase/
│   └── schema.sql                        # PostgreSQL table, index, RLS & service_role grants
└── frontend/
    ├── .env                              # Local VITE_API_BASE_URL (ignored by Git)
    ├── .env.example                      # Frontend env template
    ├── index.html
    ├── package.json                      # Includes esbuild-wasm & @rollup/wasm-node overrides
    ├── tailwind.config.js
    ├── postcss.config.js
    ├── vite.config.js
    ├── public/
    │   └── favicon.svg
    └── src/
        ├── App.jsx
        ├── main.jsx
        ├── index.css
        ├── api/
        │   └── client.js
        ├── utils/
        │   └── formatters.js
        ├── components/
        │   ├── Layout.jsx
        │   ├── StatCard.jsx
        │   └── StatusBadge.jsx
        └── pages/
            ├── DashboardPage.jsx
            ├── DetectionPage.jsx
            ├── HistoryPage.jsx
            ├── AnalyticsPage.jsx
            └── AboutModelPage.jsx
```

---

## 5. Dataset Description & Features

- **Source:** [ULB Credit Card Fraud Detection Dataset (Kaggle)](https://www.kaggle.com/datasets/mlg-ulb/creditcardfraud)
- **Raw Dataset:** `284,807` rows × `31` columns (`143.84 MB`), `0` missing values, `1,081` exact duplicate rows (`1,062` genuine, `19` fraud).
- **Cleaned Dataset (after deduplication):** `283,726` unique transactions:
  - `Class = 0` (**Genuine**): `283,253` (`99.8333%`)
  - `Class = 1` (**Fraudulent**): `473` (**`0.1667%`**, imbalance ratio `598.84:1`)
- **30 Input Features:**
  - `Time`: Seconds elapsed between each transaction and the first transaction (`0.0` to `172,792.0`).
  - `V1`–`V28`: 28 numerical **Principal Component Analysis (PCA)** anonymized features protecting cardholder privacy.
  - `Amount`: Transaction amount in EUR (`0.0` to `25,691.16`; genuine median `22.00`, fraud median `9.82`, fraud mean `123.87`).

---

## 6. Data Preprocessing & Leakage Prevention

1. **Duplicate Removal First:** `1,081` exact duplicate rows are removed before splitting so identical records cannot leak across training and test splits.
2. **Stratified Train/Test Split (80/20):** `226,980` training rows (`378` frauds) and `56,746` held-out test rows (`95` frauds) using `random_state=42`.
3. **Scaling Inside Pipeline Only:** `ColumnTransformer` applies `RobustScaler()` strictly to `Time` and `Amount` (median/IQR scaling handles extreme transaction amount outliers cleanly) while passing `V1`–`V28` through unchanged.
4. **Train-Only Imbalance Handling:** Class weights (`class_weight="balanced"` / `"balanced_subsample"`) and `SMOTE(sampling_strategy=0.2)` inside `imblearn.pipeline.Pipeline` operate strictly on training data during `.fit()`.

---

## 7. Machine Learning Algorithms & Actual Evaluation Results

All four candidate pipelines were evaluated on the exact same untouched **held-out test split (`56,746` rows, `95` frauds)**:

| Model | Imbalance Method | Train Time (s) | Precision | Recall | F1-Score | ROC-AUC | PR-AUC |
| :--- | :--- | :---: | :---: | :---: | :---: | :---: | :---: |
| Logistic Regression | `class_weight='balanced'` | `1.30` | `0.0562` | `0.8737` | `0.1057` | `0.9657` | `0.6719` |
| Logistic Regression | `SMOTE (0.2, train-only)` | `1.07` | `0.2203` | `0.8211` | `0.3474` | `0.9641` | `0.6774` |
| Decision Tree | `class_weight='balanced'` | `6.62` | `0.1397` | `0.8000` | `0.2379` | `0.9074` | `0.4966` |
| **Random Forest (Selected)** | `class_weight='balanced_subsample'` | `23.24` | **`0.9324`** | `0.7263` | **`0.8166`** | `0.9412` | **`0.8046`** |

### Why Random Forest (Class-Weighted) Was Selected
- Selected by highest **Precision-Recall AUC (`0.8046`)** and **F1-score (`0.8166`)**, rather than accuracy or ROC-AUC alone.
- Although balanced Logistic Regression achieved higher recall (`0.8737`) and ROC-AUC (`0.9657`), it produced **`1,393` false positives** (`5.62%` precision). Random Forest reduced false alarms to **only `5`** while catching `69/95` frauds (`93.24%` precision).
- Saved artifact: `ml/artifacts/best_fraud_model.joblib` (`1.186 MB`).

---

## 8. Confusion Matrices & Model Limitations

| Model | True Negative (TN) | False Positive (FP) | False Negative (FN) | True Positive (TP) |
| :--- | :---: | :---: | :---: | :---: |
| Logistic Regression (Class-Weighted) | `55,258` | `1,393` | `12` | `83` |
| Logistic Regression (SMOTE) | `56,375` | `276` | `17` | `78` |
| Decision Tree (Class-Weighted) | `56,183` | `468` | `19` | `76` |
| **Random Forest (Selected)** | **`56,646`** | **`5`** | **`26`** | **`69`** |

**Model & Dataset Limitations:**
- **Anonymized PCA Features (`V1`–`V28`):** Original attributes (merchant name, cardholder identity, location, device) are replaced by PCA projections, so the UI operates on the true 30-feature numerical schema rather than fabricated merchant fields.
- **Recall vs. False-Alarm Trade-Off:** `26` of `95` test frauds were missed (`FN = 26`) at the default `0.5` probability threshold in exchange for very low false alarms (`FP = 5`).
- **Static 2013 Dataset:** Real-world fraud patterns drift over time and require continuous monitoring, threshold tuning, and multi-layered banking controls.

---

## 9. Frontend Features & Pages

- **Dashboard:** Live KPI cards (`Total`, `Genuine`, `Fraudulent`, `Detection Rate`), live distribution donut chart, risk-score bar chart, and recent transaction activity table.
- **Transaction Detection:** Validated form for all 30 features (`Time`, `V1`–`V28`, `Amount`), highlighted top-correlated PCA features (`V17`, `V14`, `V12`, `V10`, `V16`), real test-set sample presets, probability bar, risk level badge, and Supabase persistence status.
- **Transaction History:** Live records from `GET /transactions` with search, `All / Genuine / Fraudulent` filtering, clickable record inspection, and empty states.
- **Analytics:** Strictly separates **Live Analyzed Statistics (Supabase)** from **Offline ML Benchmarks & ULB Dataset EDA** charts powered by Recharts.
- **About Model:** Explains the dataset, pipeline, actual test metrics, confusion matrices, and educational limitations.

### Screenshots (Placeholders)
- `docs/screenshots/dashboard.png` — *Dashboard overview with live KPIs and charts*
- `docs/screenshots/detection.png` — *Transaction Detection form with 30 ULB inputs and risk output*
- `docs/screenshots/history.png` — *Transaction History table with search and Genuine/Fraud filters*
- `docs/screenshots/analytics.png` — *Live vs. Offline ML Analytics charts*
- `docs/screenshots/about-model.png` — *Model evaluation summary and limitations*

---

## 10. Backend API Endpoints

| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Returns API, ML model (`best_fraud_model.joblib`), and Supabase connection status |
| `POST` | `/predict` | Validates 30 features, runs saved pipeline, returns prediction + fraud probability + explanation, and saves to Supabase |
| `GET` | `/transactions` | Retrieves saved prediction history from Supabase (`limit`, `offset`, `prediction`, `search`) |
| `GET` | `/analytics` | Returns live Supabase transaction stats, real ML metrics (`model_metrics.json`), EDA stats (`eda_report.json`), and test samples |

Interactive API documentation is available at `http://127.0.0.1:8000/docs` when FastAPI is running.

---

## 11. Supabase Database Schema & Setup

1. Create a Supabase project and open **SQL Editor -> + New query**.
2. Run the SQL in `supabase/schema.sql`:
   - Creates `public.transactions` (`id`, `transaction_amount`, `prediction`, `fraud_probability`, `created_at`).
   - Adds descending index `idx_transactions_created_at`.
   - Enables **Row Level Security (RLS)** to block public `anon` access.
   - Grants `SELECT, INSERT, UPDATE, DELETE` on `public.transactions` to `service_role`.
3. Copy `backend/.env.example` to `backend/.env` and fill in your **Project URL** (`https://<project-ref>.supabase.co`) and **server-side secret key** (`SUPABASE_KEY`). Never place secret keys in `frontend/.env` or commit `.env` files to GitHub.

---

## 12. Windows Setup Instructions

### Prerequisites
- Python 3.12 (installed via `uv` or [python.org](https://www.python.org/downloads/))
- Node.js 20+ (`v24.18.0` verified) & `npm`
- Dataset `creditcard.csv` placed at `data/raw/creditcard.csv`

### Backend & ML Setup
```powershell
python3.12 -m venv backend\.venv
backend\.venv\Scripts\python.exe -m pip install -r backend\requirements.txt
Copy-Item backend\.env.example backend\.env
# Edit backend\.env with your SUPABASE_URL and SUPABASE_KEY
```

*(Note: On Windows systems with Application Control enabled, use `backend\.venv\Scripts\python.exe -m pip` instead of `pip.exe`.)*

### Optional: Re-run Inspection, EDA, and ML Training
```powershell
backend\.venv\Scripts\python.exe ml\inspect_data.py
backend\.venv\Scripts\python.exe ml\eda.py
backend\.venv\Scripts\python.exe ml\train_models.py
```

### Frontend Setup
```powershell
Copy-Item frontend\.env.example frontend\.env
npm.cmd --prefix frontend install
```

*(Note: `frontend/package.json` configures `esbuild-wasm` and `@rollup/wasm-node` overrides so Vite runs smoothly on Windows even when native unsigned `.exe`/`.node` binaries are restricted. Use `npm.cmd` in PowerShell if `.ps1` script execution is restricted.)*

---

## 13. Running FastAPI & React Simultaneously

Open **two PowerShell terminals** in `Credit_Card_Fraud_Detection`:

**Terminal 1 — FastAPI Backend (`http://127.0.0.1:8000`):**
```powershell
backend\.venv\Scripts\python.exe -m uvicorn app.main:app --app-dir backend --reload
```

**Terminal 2 — React + Vite Frontend (`http://localhost:5173`):**
```powershell
npm.cmd --prefix frontend run dev
```

Open **http://localhost:5173** in your browser.

---

## 14. Testing Instructions

- **Backend Automated Tests (`pytest`):**
  ```powershell
  backend\.venv\Scripts\python.exe -m pytest backend\tests\test_api.py -v
  ```
- **Frontend Production Build Check:**
  ```powershell
  npm.cmd --prefix frontend run build
  ```
