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

- **Frontend**: React 18 + JavaScript (JSX) + Vite 8 + Tailwind CSS + Framer Motion + Recharts + Lucide React (Dev: `5173`, Docker/Nginx: `3001:3000`, Vitest + RTL tests)
- **Backend**: Node.js + Express + TypeScript + `pg` (node-postgres with TLS/Aiven SSL support) + JWT + Zod + Multer (Dev: `5000`, Docker: `5001:5000`)
- **ML Service**: Python 3.9+ + FastAPI + XGBoost + CatBoost + LightGBM + Scikit-Learn + SHAP (Dev: `8000`, Docker: `8001:8000`)
- **Database**: PostgreSQL 16 (Local Docker host port `5433:5432` or Managed Aiven Cloud PostgreSQL over SSL; 13 tables: `states`, `branches`, `users`, `customers`, `customer_features`, `accounts`, `transactions`, `complaints`, `digital_interactions`, `predictions`, `segments`, `model_versions`, `audit_logs`)
- **AI Synthesis**: Google Gemini API (backend-only with rule-based fallback)

---

## 3. Repository Structure

```
MiniP_ChurnAnalysis/
├── frontend/
│   ├── public/                   # favicon.svg (cmd. mark), architecture.html, churn-analytics.html
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/           # CmdLogo, ModelSelector, ErrorBanner, ErrorBoundary, WatchlistControls
│   │   │   ├── hierarchy/        # HierarchyMetricsGrid
│   │   │   ├── layout/           # Sidebar, Header, HierarchyBreadcrumb, PageHeader
│   │   │   ├── motion/           # ScrollPrimitives (ScrollProgressBar, Perspective3DShowcase, FloatingScrollNav)
│   │   │   ├── dashboard/        # KPIGrid, RiskOverview, ChurnTrend, CriticalRiskTrend, HighRiskCustomers, QuickActions
│   │   │   ├── customers/        # CustomerTable, CustomerCard, CustomerRiskBadge
│   │   │   ├── charts/           # SegmentChart
│   │   │   └── ui/               # button, card, badge, Table, Loading, radial-orbital-timeline
│   │   ├── hooks/                # useWatchlistPagination
│   │   ├── pages/                # Landing, Login, Dashboard, NationalDashboard, StateDashboard, BranchDashboard,
│   │   │                         # StatesDirectory, BranchesDirectory, Customers, CustomerDetail, Segments,
│   │   │                         # Risk, Recommendations, Simulator, Reports, Admin
│   │   ├── context/              # AuthContext, ModelContext
│   │   ├── services/api.js       # Axios API client (authApi, customerApi, analyticsApi, organizationApi, etc.)
│   │   └── tests/                # app.test.jsx (Vitest + React Testing Library smoke & RBAC guard tests)
│   ├── nginx.conf                # Production SPA + /api reverse proxy
│   └── Dockerfile
├── backend/
│   ├── src/
│   │   ├── config/               # env.ts, db.ts (PostgreSQL pool, Aiven SSL normalization, schema bootstrap)
│   │   ├── db/                   # schema.sql, mappers.ts
│   │   ├── middleware/           # auth.ts, rbac.ts, hierarchy.ts, audit.ts, errorHandler.ts
│   │   ├── services/             # analyticsService, hierarchicalAnalytics, organizationService, trendService, mlClientService, geminiService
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
│   ├── tests/test_ml.py          # 20 pytest specs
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

### First Step: Create Environment Files from `.env.example`

On every fresh clone, create the gitignored `.env` files from the provided templates before starting any service:

```bash
cp .env.example .env
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env
```

Review the key values after copying:
- **`backend/.env`**:
  - `DATABASE_URL`: Local Docker Postgres (`postgresql://postgres:postgres@127.0.0.1:5433/banking_churn`) or your **Aiven Service URI** (`postgres://avnadmin:<password>@<host>:<port>/defaultdb?sslmode=require`).
  - `DB_SSL_CA_PATH` *(optional, Aiven)*: Path to Aiven's `ca.pem` (e.g. `./ca.pem`) if enforcing strict CA certificate validation.
  - `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET`: Replace placeholder strings with strong secrets (mandatory when `NODE_ENV=production`).
  - `ML_SERVICE_URL` / `ML_SERVICE_API_KEY`: Matches FastAPI (`http://localhost:8000` / `aegis_ml_internal_key`).
  - `GEMINI_API_KEY` *(optional)*: Enables Gemini AI executive summaries (falls back to rule-based summaries if empty).
- **`frontend/.env`**:
  - `VITE_API_URL`: Express backend URL (`http://localhost:5000`).

---

### Option A: Local Development (with PostgreSQL in Docker)

```bash
# 1. Install Node dependencies (root, backend, frontend)
npm run install:all

# 2. Set up Python virtual environment for ML service (first time only)
python3 -m venv ml-service/venv
ml-service/venv/bin/pip install -r ml-service/requirements.txt

# 3. Ensure .env files were created from .env.example (see above)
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
# 1. Create root .env from .env.example (optional custom secrets for Compose)
cp .env.example .env

# 2. Build and start PostgreSQL, ML Service, Backend, and Frontend
docker compose up --build -d

# 3. Seed PostgreSQL inside the running backend container (first run)
docker compose exec backend node dist/scripts/seed.js
```

Service URLs in Docker Compose:
- **Frontend**: http://localhost:3001
- **Backend API**: http://localhost:5001/api/health
- **ML Service**: http://localhost:8001/health
- **PostgreSQL**: `localhost:5433` (DB: `banking_churn`, user: `postgres`)

### Option C: Managed Cloud PostgreSQL (Aiven)

1. Ensure `.env` files exist (`cp backend/.env.example backend/.env` and `cp frontend/.env.example frontend/.env`) and Node/Python dependencies are installed (`npm run install:all` + `ml-service/venv`).
2. In the **Aiven Console**, copy the PostgreSQL **Service URI** (`postgres://avnadmin:<password>@<host>:<port>/defaultdb?sslmode=require`) and set it as `DATABASE_URL` in `backend/.env`.
   - *(Optional)* Download Aiven's `ca.pem` into `backend/ca.pem` and uncomment `DB_SSL_CA_PATH=./ca.pem` in `backend/.env`.
3. **If setting up Aiven for the first time**, create tables and seed all 25,000 accounts:
   ```bash
   npm run seed
   ```
   *(If a teammate already seeded the shared Aiven database, skip `npm run seed` so existing data isn't reset.)*
4. Start all services locally connected to Aiven:
   ```bash
   npm run dev
   ```

### Common Troubleshooting

- **`connect ECONNREFUSED 127.0.0.1:5433` during `npm run seed`:** Make sure PostgreSQL is running (`docker compose up -d postgres`) and wait a few seconds for the container healthcheck. If using a local native/Homebrew Postgres installation on port `5432` instead of Docker, update `DATABASE_URL` in `backend/.env` to port `5432` or point it to Aiven.
- **Missing schema on fresh clone:** Ensure `backend/src/db/schema.sql` is present (whitelisted in `.gitignore` via `!backend/src/db/schema.sql`).

---

## 7. Build & Verification

```bash
npm run build                        # TypeScript + schema.sql copy (backend) + Vite (frontend)
npm --prefix backend run test:unit   # Hierarchy & RBAC unit tests (7 tests)
npm run test:frontend                # Frontend Vitest + RTL tests (9 tests)
npm run test:ml                      # ML service pytest suite (20 tests)
npm run test:backend                 # Live PostgreSQL integration suite (5 tests)
npm test                             # Runs test:backend + test:frontend + test:ml
```
