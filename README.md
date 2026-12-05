# cmd. - Churn Modeling & Decision Engine

**cmd.** is a hierarchical, multi-level institutional banking customer risk and churn intelligence platform (**National HQ → State / Regional HQ → Bank Branches → Customers**). It monitors attrition, quantifies Revenue at Risk, explains risk drivers via SHAP, and surfaces prescriptive retention strategies using the **BankShield-Hybrid** ML engine.

---

## 1. Project Overview & Organizational Hierarchy

The platform enforces a single analytics engine across three organizational visibility levels:

1. **National Headquarters (`NATIONAL`)**: Organization-wide KPIs across India, state-wise churn heatmap, state comparisons, top 10 highest-churn branches, national segmentation, and drill-down into any state or branch.
2. **State / Regional Headquarters (`STATE`)**: Scoped to an assigned state (e.g., Karnataka, Maharashtra), branch-wise churn & revenue-at-risk comparisons, top 5 highest-churn branches, branch rankings, and drill-down into state branches.
3. **Bank Branches (`BRANCH`)**: Scoped to a single branch, branch KPIs, risk & churn probability distributions, monthly trends, top at-risk customers, Customer 360 profiles, and retention playbooks.

---

## 1.1 BankShield-Hybrid ML Framework

The predictive core runs **BankShield-Hybrid**: a 5-fold stratified stacking ensemble:

- **Base Learners**: **XGBoost**, **CatBoost**, and **LightGBM**
- **Meta-Learner & Calibration**: **Logistic Regression** + **Platt Scaling** (sigmoid)
- **Feature Space**: 39 features (29 core banking features + 10 derived interaction & velocity ratios)
- **Explainability**: Customer-level **SHAP TreeExplainer** attribution
- **Clustering**: **K-Means** customer segmentation across 5 behavioral cohorts
- **Vectorized Batch Scoring**: `POST /predict/batch` computes live risk tiers and Revenue at Risk across all selectable models (`bankshield_hybrid`, `xgboost`, `catboost`, `lightgbm`, `random_forest`, `logistic_regression`, and 2-model combinations)

### Benchmark Summary (Held-Out Test Set, N=2,000)

| Model | Accuracy | Precision | Recall | F1-Score | ROC-AUC | PR-AUC | Brier Score |
|---|---|---|---|---|---|---|---|
| **Logistic Regression** | 95.05% | 75.90% | 92.99% | 0.8358 | 0.9898 | 0.9580 | 0.0355 |
| **Random Forest** | 97.70% | 88.93% | 94.83% | 0.9179 | 0.9960 | 0.9802 | 0.0232 |
| **XGBoost (Baseline)** | 98.25% | 92.75% | 94.46% | 0.9360 | 0.9978 | 0.9883 | 0.0123 |
| **CatBoost** | 98.15% | 92.09% | 94.46% | 0.9326 | 0.9977 | 0.9876 | 0.0134 |
| **LightGBM** | 98.25% | 93.70% | 93.36% | 0.9353 | 0.9977 | 0.9880 | 0.0122 |
| **BankShield-Hybrid (Ensemble)** | **98.45%** | **95.45%** | **92.99%** | **0.9421** | **0.9980** | **0.9889** | **0.0121** |

*Detailed reports: [Model Audit](ml-service/docs/MODEL_AUDIT.md) | [Model Evaluation](ml-service/docs/MODEL_EVALUATION.md) | [Architecture](ml-service/docs/BANKSHIELD_ARCHITECTURE.md)*

---

## 2. Tech Stack

- **Frontend**: React 18 + JavaScript (JSX) + Vite 8 + Tailwind CSS + Framer Motion + Recharts + Lucide React (Dev: `5173`, Docker/Nginx: `3001:3000`)
- **Backend**: Node.js + Express + TypeScript + `pg` (node-postgres) + JWT + Zod + Multer (Dev: `5000`, Docker: `5001:5000`)
- **ML Service**: Python 3.9+ + FastAPI + XGBoost + CatBoost + LightGBM + Scikit-Learn + SHAP (Dev: `8000`, Docker: `8001:8000`)
- **Database**: PostgreSQL 16 (`states`, `branches`, `users`, `customers`, `customer_features`, `accounts`, `transactions`, `complaints`, `digital_interactions`, `predictions`, `segments`, `model_versions`, `audit_logs`) (Docker host port: `5433:5432`)
- **AI Synthesis**: Google Gemini API (backend-only with rule-based fallback)

---

## 3. Repository Structure

```
MiniP_ChurnAnalysis/
├── frontend/
│   ├── public/                   # favicon.svg (cmd. mark), architecture.html, churn-analytics.html
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/           # CmdLogo, ModelSelector, ErrorBanner, ErrorBoundary
│   │   │   ├── hierarchy/        # HierarchyMetricsGrid
│   │   │   ├── layout/           # Sidebar, Header, HierarchyBreadcrumb, PageHeader
│   │   │   ├── motion/           # ScrollPrimitives (ScrollProgressBar, Perspective3DShowcase, FloatingScrollNav)
│   │   │   ├── dashboard/        # KPIGrid, RiskOverview, ChurnTrend, CriticalRiskTrend, HighRiskCustomers, QuickActions
│   │   │   ├── customers/        # CustomerTable, CustomerCard, CustomerRiskBadge
│   │   │   ├── charts/           # SegmentChart
│   │   │   └── ui/               # button, card, badge, Table, Loading, radial-orbital-timeline
│   │   ├── pages/                # Landing, Login, Dashboard, NationalDashboard, StateDashboard, BranchDashboard,
│   │   │                         # StatesDirectory, BranchesDirectory, Customers, CustomerDetail, Segments,
│   │   │                         # Risk, Recommendations, Simulator, Reports, Admin
│   │   ├── context/              # AuthContext, ModelContext
│   │   └── services/api.js       # Axios API client (authApi, customerApi, analyticsApi, organizationApi, etc.)
│   ├── nginx.conf                # Production SPA + /api reverse proxy
│   └── Dockerfile
├── backend/
│   ├── src/
│   │   ├── config/               # env.ts, db.ts (PostgreSQL pool & schema bootstrap)
│   │   ├── db/                   # schema.sql, mappers.ts
│   │   ├── middleware/           # auth.ts, rbac.ts, hierarchy.ts, audit.ts, errorHandler.ts
│   │   ├── services/             # analyticsService, hierarchicalAnalytics, organizationService, mlClientService, geminiService
│   │   ├── controllers/          # auth, organization, analytics, customer, recommendation, simulator, report, admin
│   │   ├── routes/               # Express route modules (wrapped with asyncHandler)
│   │   ├── scripts/              # organizationData.ts, seed.ts, migrateHierarchy.ts
│   │   ├── utils/                # asyncHandler.ts
│   │   └── tests/                # hierarchy.test.ts (unit/RBAC), api.test.ts (PostgreSQL integration)
│   └── Dockerfile
├── ml-service/
│   ├── app/                      # FastAPI app (main.py) & feature pipeline
│   ├── artifacts/                # Trained ensemble, scaler, K-Means, SHAP, thresholds
│   ├── training/                 # train.py
│   ├── data_generator.py         # Neutral 25,000-account hierarchical dataset generator
│   ├── score_dataset.py          # Vectorized ML scoring across data/customerFeatures.json
│   ├── tests/test_ml.py          # 18 pytest specs
│   └── Dockerfile
├── data/                         # 25k synthetic dataset (~47 MB JSON/CSV)
├── docker-compose.yml
├── DESIGN.md
└── rules.md
```

---

## 4. Hierarchy-Aware RBAC & Demo Accounts

Organizational scope is resolved server-side from the authenticated user's JWT (`resolveHierarchyScope`) and enforced across analytics, customers, CSV exports, simulations, and AI summaries (`requireRole(["ADMIN", "ANALYST"])` on `/segments` and `/simulator`):

| Profile | Email | Password | Role | Hierarchy Level | Scope |
|---|---|---|---|---|---|
| **National Administrator** | `admin@bank.com` | `Admin@123` | `ADMIN` | `NATIONAL` | All 5 states, 100 branches |
| **National Risk Analyst** | `analyst@bank.com` | `Analyst@123` | `ANALYST` | `NATIONAL` | All 5 states, 100 branches |
| **Karnataka State Manager** | `ka.manager@bank.com` | `State@123` | `MANAGER` | `STATE` | `ST-KA` (20 branches) |
| **Maharashtra State Manager** | `mh.manager@bank.com` | `State@123` | `MANAGER` | `STATE` | `ST-MH` (20 branches) |
| **Bengaluru Branch Manager** | `blr.manager@bank.com` | `Branch@123` | `MANAGER` | `BRANCH` | `BR-KA-001` |
| **Mumbai BKC Branch Manager** | `bom.manager@bank.com` | `Branch@123` | `MANAGER` | `BRANCH` | `BR-MH-002` |

---

## 5. Prerequisites

- **Node.js** v20+ and `npm`
- **Python** 3.9+ (with `ml-service/venv` or `pip install -r ml-service/requirements.txt`)
- **PostgreSQL 16** (either local Postgres or Docker via `docker compose up -d postgres`)

---

## 6. Setup & Running

### Option A: Local Development (with PostgreSQL in Docker)

```bash
# 1. Install Node dependencies (root, backend, frontend)
npm run install:all

# 2. Set up Python virtual environment for ML service (first time only)
python3 -m venv ml-service/venv
ml-service/venv/bin/pip install -r ml-service/requirements.txt

# 3. Configure environment files
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env

# 4. Start PostgreSQL 16 container (exposes port 5433 -> 5432)
docker compose up -d postgres

# 5. Create tables & seed 5 states, 100 branches, 7 demo users, and 25,000 ML-scored accounts
npm run seed

# 6. Start ML Service (8000), Backend API (5000), and Frontend (5173)
npm run dev
```

Open **http://localhost:5173** in your browser.

To backfill an existing PostgreSQL database without wiping it:
```bash
npm --prefix backend run migrate:hierarchy
```

To regenerate the 25,000-account dataset and re-score with trained ML models:
```bash
ml-service/venv/bin/python3 ml-service/data_generator.py
ml-service/venv/bin/python3 ml-service/score_dataset.py
```

### Option B: Full Docker Compose Stack

```bash
# 1. Build and start PostgreSQL, ML Service, Backend, and Frontend
docker compose up --build -d

# 2. Seed PostgreSQL inside the running backend container (first run)
docker compose exec backend node dist/scripts/seed.js
```

Service URLs in Docker Compose:
- **Frontend**: http://localhost:3001
- **Backend API**: http://localhost:5001/api/health
- **ML Service**: http://localhost:8001/health
- **PostgreSQL**: `localhost:5433` (DB: `banking_churn`, user: `postgres`)

---

## 7. Build & Verification

```bash
npm run build                        # TypeScript + schema.sql copy (backend) + Vite (frontend)
npm --prefix backend run test:unit   # Hierarchy & RBAC unit tests (7 tests)
npm run test:frontend                # Frontend Vitest + RTL tests (9 tests)
npm run test:ml                      # ML service pytest suite (20 tests)
npm run test:backend                 # Live PostgreSQL integration suite (5 tests)
```
