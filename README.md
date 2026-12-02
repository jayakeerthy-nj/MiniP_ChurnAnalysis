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
- **Backend**: Node.js + Express + TypeScript + Mongoose + JWT + Zod (Dev: `5000`/`5001`, Docker: `5001:5000`)
- **ML Service**: Python 3.9+ + FastAPI + XGBoost + CatBoost + LightGBM + Scikit-Learn + SHAP (Dev: `8000`, Docker: `8001:8000`)
- **Database**: MongoDB / MongoDB Atlas (`State`, `Branch`, `User`, `Customer`, `CustomerFeatures`, `Account`, `Transaction`, `Complaint`, `DigitalInteraction`, `Prediction`, `Segment`, `ModelVersion`, `AuditLog`)
- **AI Synthesis**: Google Gemini API (backend-only with rule-based fallback)

---

## 3. Repository Structure

```
miniP/
├── frontend/
│   ├── public/                   # favicon.svg (cmd. mark), architecture.html
│   ├── src/
│   │   ├── components/
│   │   │   ├── common/           # CmdLogo, ModelSelector, ErrorBanner, ErrorBoundary
│   │   │   ├── hierarchy/        # HierarchyMetricsGrid
│   │   │   ├── layout/           # Sidebar, Header, HierarchyBreadcrumb, PageHeader
│   │   │   ├── motion/           # ScrollPrimitives (ScrollProgressBar, Perspective3DShowcase, FloatingScrollNav)
│   │   │   ├── dashboard/        # KPIGrid, RiskOverview, ChurnTrend, HighRiskCustomers, QuickActions
│   │   │   ├── customers/        # CustomerTable, CustomerCard, CustomerRiskBadge
│   │   │   ├── charts/           # ChurnChart, RiskChart, SegmentChart, EngagementChart
│   │   │   └── ui/               # button, card, badge, Modal, Table, Loading
│   │   ├── pages/                # Landing, Login, Dashboard, NationalDashboard, StateDashboard, BranchDashboard,
│   │   │                         # StatesDirectory, BranchesDirectory, Customers, CustomerDetail, Segments,
│   │   │                         # Risk, ChurnAnalytics, Recommendations, Simulator, Reports, Admin
│   │   ├── context/              # AuthContext, ModelContext
│   │   └── services/api.js       # Axios API client (with organizationApi & analyticsApi)
│   ├── nginx.conf                # Production SPA + /api reverse proxy
│   └── Dockerfile
├── backend/
│   ├── src/
│   │   ├── config/               # env.ts, db.ts
│   │   ├── middleware/           # auth.ts, rbac.ts, hierarchy.ts, audit.ts, errorHandler.ts
│   │   ├── models/               # State, Branch, User, Customer, CustomerFeatures, Account, etc.
│   │   ├── services/             # analyticsService, hierarchicalAnalytics, organizationService, mlClientService, geminiService
│   │   ├── controllers/          # auth, organization, analytics, customer, recommendation, simulator, report, admin
│   │   ├── routes/               # Express route modules
│   │   ├── scripts/              # organizationData.ts, seed.ts, migrateHierarchy.ts
│   │   └── tests/                # hierarchy.test.ts (unit/RBAC), api.test.ts (MongoDB integration)
│   └── Dockerfile
├── ml-service/
│   ├── app/                      # FastAPI app (main.py) & feature pipeline
│   ├── artifacts/                # Trained ensemble, scaler, K-Means, SHAP, thresholds
│   ├── training/                 # train.py
│   ├── data_generator.py         # Neutral 25,000-account hierarchical dataset generator
│   ├── score_dataset.py          # Vectorized ML scoring across data/customerFeatures.json
│   ├── tests/test_ml.py          # 15 pytest specs
│   └── Dockerfile
├── data/                         # 25k synthetic dataset (~50 MB on disk, <400 MB Atlas budget)
├── docker-compose.yml
├── decisions.md
└── rules.md
```

---

## 4. Hierarchy-Aware RBAC & Demo Accounts

Organizational scope is resolved server-side from the authenticated user's JWT (`resolveHierarchyScope`) and enforced across analytics, customers, CSV exports, simulations, and AI summaries:

| Profile | Email | Password | Role | Hierarchy Level | Scope |
|---|---|---|---|---|---|
| **National Administrator** | `admin@bank.com` | `Admin@123` | `ADMIN` | `NATIONAL` | All 5 states, 100 branches |
| **National Risk Analyst** | `analyst@bank.com` | `Analyst@123` | `ANALYST` | `NATIONAL` | All 5 states, 100 branches |
| **Karnataka State Manager** | `ka.manager@bank.com` | `State@123` | `MANAGER` | `STATE` | `ST-KA` (20 branches) |
| **Maharashtra State Manager** | `mh.manager@bank.com` | `State@123` | `MANAGER` | `STATE` | `ST-MH` (20 branches) |
| **Bengaluru Branch Manager** | `blr.manager@bank.com` | `Branch@123` | `MANAGER` | `BRANCH` | `BR-KA-001` |
| **Mumbai BKC Branch Manager** | `bom.manager@bank.com` | `Branch@123` | `MANAGER` | `BRANCH` | `BR-MH-002` |

---

## 5. Setup & Running

### Local Development
```bash
npm run install:all
cp .env.example .env
cp frontend/.env.example frontend/.env

# Seed 5 states, 100 branches, 7 demo users, and 25,000 ML-scored accounts
npm run seed

# Start ML Service (8000), Backend (5000/5001), and Frontend (5173)
npm run dev
```

To backfill an existing database without wiping it:
```bash
npm --prefix backend run migrate:hierarchy
```

To regenerate the 25,000-account dataset and re-score with trained ML models:
```bash
ml-service/venv/bin/python3 ml-service/data_generator.py
```

### Docker Compose
```bash
docker compose up --build -d
# Frontend: http://localhost:3001
# Backend:  http://localhost:5001/api/health
# ML:       http://localhost:8001/health
```

---

## 6. Build & Verification
```bash
npm run build                        # TypeScript (backend) + Vite (frontend)
npm --prefix backend run test:unit   # Hierarchy & RBAC unit tests (7 tests)
npm run test:ml                      # ML service pytest suite (15 tests)
npm run test:backend                 # Live MongoDB integration suite
```
