# Engineering Constitution & System Rules

Before making ANY change to this project, the AI agent or developer MUST read `rules.md` and follow its rules.

---

## 1. PROJECT IDENTITY

- **Project:** `cmd. - Churn Modeling & Decision Engine` (Hierarchical Banking Customer Risk & Churn Analytics)
- **Purpose:** A multi-level institutional banking analytics platform (`National HQ -> State / Regional HQ -> Bank Branches -> Customers`) combining:
  - Data Analytics
  - Data Visualization
  - Machine Learning
  - Customer Segmentation
  - Churn Prediction
  - Explainable AI (SHAP)
  - GenAI Business Insights (Gemini)
  - Retention Recommendations
  - What-if Simulation

This is NOT a basic CRUD application.

---

## 2. CORE ARCHITECTURE

The intended system flow is strictly structured as follows:

```
Frontend -> Backend -> PostgreSQL
Backend  -> ML Service
Backend  -> Gemini
```

### Core Services:
- `frontend` (React 18 + Vite 8 + JavaScript JSX + Tailwind CSS + Framer Motion)
- `backend` (Express/TypeScript REST API)
- `ml-service` (FastAPI Python Engine)
- `PostgreSQL` (Relational Database via `pg` pool + `src/db/schema.sql`)
- `Gemini` (GenAI Service via Backend)

Do not introduce unnecessary services.

---

## 3. TECHNOLOGY RULES

Respect the existing tech stack:

### Frontend:
- React 18 + Vite 8 (JavaScript JSX)
- Tailwind CSS
- Framer Motion (for scroll-linked & reduced-motion-safe transitions)
- Recharts
- Existing UI components (`lowercase` imports from `components/ui/`)
- Existing icon library (`lucide-react`)

### Backend:
- Node.js
- Express (with `asyncHandler` wrapper for async route handlers)
- TypeScript
- PostgreSQL via `pg` (`Pool`, parameterized SQL, `schema.sql`, `mappers.ts`)
- JWT + `resolveHierarchyScope` middleware (`NATIONAL` | `STATE` | `BRANCH`) + `requireRole`
- bcryptjs
- Zod / Multer / csv-parser
- Helmet
- CORS (strict origin allowlist)

### ML Service:
- Python
- FastAPI
- Pandas
- NumPy
- Scikit-learn (`StandardScaler` applied for `lr_model`, `KMeans`)
- XGBoost, CatBoost, LightGBM (`BankShield-Hybrid` ensemble + `POST /predict/batch`)
- SHAP
- Joblib

### Database:
- **PostgreSQL 16** (Local Docker or Managed Cloud e.g. Aiven with TLS)

### GenAI:
- Google Gemini API (Backend-only)

### Infrastructure:
- Docker / Docker Compose (optional local orchestration)
- Git / GitHub

Do not introduce technologies merely because they are popular.

---

## 4. DO NOT OVERENGINEER

Do NOT introduce:
- Kubernetes
- Kafka
- Redis
- Unnecessary microservices
- Unnecessary APIs
- Unnecessary cloud infrastructure
- Unnecessary databases
- Unnecessary frameworks

Only introduce a new dependency or service if there is a genuine technical requirement.

---

## 5. PRESERVE WORKING FEATURES

NEVER delete or replace working functionality simply to make the project smaller.

Before deleting anything:
1. Search for references across all components.
2. Determine whether it is actually used.
3. Understand its purpose.
4. Check whether another component depends on it.
5. If redundant, consolidate safely.
6. Fix imports and references.
7. Test after making the change.

Do not casually remove:
- Authentication / RBAC
- PostgreSQL tables / schema constraints
- API endpoints
- ML models / ML artifacts
- SHAP explainability
- Segmentation logic
- Gemini service integration
- Dashboard views / functionality
- Recommendations engine
- Simulator

---

## 6. STRUCTURE RULES

Keep the repository logically separated into:
- `frontend/`
- `backend/`
- `ml-service/`
- `data/`

Do NOT flatten folders merely because there are many directories.

Backend separation into `controllers/`, `db/`, `routes/`, `services/`, `middleware/`, `config/`, `utils/` is intentional and MUST be preserved.

Frontend follows standard Vite + React organization (`pages/`, `components/`, `context/`, `services/`, `hooks/`, `utils/`).
ML service must remain separate from the Node backend.

Objectives:
- Logical separation
- Simplicity
- Maintainability
- No code duplication
- Easy onboarding
- Reliable GitHub cloning

---

## 7. MACHINE INDEPENDENCE

The project must work seamlessly on another developer's machine upon cloning.

NEVER introduce:
- Hardcoded C drive or Windows paths
- Hardcoded system usernames
- Hardcoded home directory paths
- WSL-specific absolute paths (`/mnt/...`)
- Machine-specific absolute paths
- Local machine environment assumptions

Prefer:
- Relative file paths
- Environment variables (`process.env` / `os.getenv`)
- Project-root relative resolution
- Portable configurations

If an existing hardcoded machine-specific path is found, refactor it immediately.

---

## 8. ENVIRONMENT VARIABLES

Never hardcode:
- PostgreSQL connection strings / credentials
- Gemini API keys
- JWT secrets
- Machine-specific backend or service URLs
- Private access credentials

Always use `.env` files and maintain `.env.example` templates.

Never commit `.env` or `.env.local` to version control.

Gemini API keys must **NEVER** be exposed to the frontend. NEVER use `VITE_GEMINI_API_KEY`.
Only keep environment variables that are actually used in code.
Production (`NODE_ENV=production`) must fail fast if `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, or `ML_SERVICE_API_KEY` are unset.
Remote SSL PostgreSQL connections (such as Aiven `?sslmode=require`) must be configured via `DATABASE_URL` and optional `DB_SSL_CA_PATH` without hardcoding credentials.

---

## 9. PORTS

Standard ports across the system:
- **Frontend:** `5173` (Vite dev) / `3001:3000` (Docker Nginx)
- **Backend:** `5000` (local dev) / `5001:5000` (Docker)
- **ML Service:** `8000` (local dev) / `8001:8000` (Docker)
- **PostgreSQL:** `5433:5432` (Local Docker host port) or Aiven managed TLS port via `DATABASE_URL`

Do not randomly introduce other ports.
Keep service URLs centralized (e.g. via `BACKEND_URL` / `ML_SERVICE_URL` / `DATABASE_URL`).
Do not scatter raw API URLs throughout frontend components; use the centralized API client.

---

## 10. API FLOW

Expected data flow:
```
Frontend -> Backend -> PostgreSQL
Backend  -> ML Service
Backend  -> Gemini
```

Frontend MUST NOT directly call Gemini or the ML Service.
All frontend requests must flow through the centralized API client (`frontend/src/services/api.js`) to backend endpoints.

---

## 11. ML RULES

### Churn Prediction:
Compare models:
- Logistic Regression
- Random Forest
- XGBoost, CatBoost, LightGBM
- BankShield-Hybrid Ensemble

Use appropriate evaluation metrics:
- Accuracy, Precision, Recall, F1-Score
- ROC-AUC, PR-AUC
- Confusion Matrix

Do not select a model solely based on raw accuracy.
Ensure preprocessing (`StandardScaler` for Logistic Regression) matches training pipelines in both single and batch inference.

### Explainability & Clustering:
- Use **SHAP** for feature importance and prediction explainability.
- Use **K-Means** for customer segmentation.
- Use **Elbow Method** and **Silhouette Score** for clustering validation.

---

## 12. GEMINI RULES

Google Gemini is NOT the churn prediction model.

### Responsibilities:
- **BankShield-Hybrid:** Churn prediction & risk scoring
- **K-Means:** Customer segmentation
- **SHAP:** Model explainability
- **Gemini:** Natural-language business intelligence & executive summaries

Gemini may generate:
- Customer profile summaries
- Segment descriptions & characteristics
- Actionable retention recommendations
- Executive analytical summaries

Gemini must receive structured, factual input data from the backend.
Gemini must **NOT** invent numerical facts or metrics.
The application must remain fully functional even if Gemini is offline or unconfigured.

---

## 13. NO FAKE DATA

Do NOT hardcode fake:
- Customer counts
- Churn percentages
- Risk category percentages
- Segment sizes
- Model accuracy scores
- Financial values or transaction sums

All metrics displayed on dashboards must originate from PostgreSQL aggregations, real analytics pipelines, or actual ML inference output.
Synthetic seed data generated by verified data scripts is acceptable; hardcoded fake dashboard variables are **NOT** acceptable.

---

## 14. WHAT-IF SIMULATION

The What-If Simulator must route inputs to the live ML inference engine.
Do **NOT** hardcode or mock simulation outputs.

When a user alters input parameters (e.g., transaction frequency, digital activity score, complaints count, active products, account balance), the ML model must compute the updated prediction dynamically.
Outputs must clearly state they are model predictions, not guaranteed outcomes.

---

## 15. SECURITY

Authentication and Access Control:
- Uses **JWT** tokens and **bcryptjs** password hashing.
- Protected routes on both frontend and backend.
- **Role-Based Access Control (RBAC)** enforced on the backend (`ADMIN`, `ANALYST`, `MANAGER`) and organizational scope (`NATIONAL`, `STATE`, `BRANCH`).
- Backend MUST enforce RBAC permissions; never rely solely on hiding UI elements.
- `DEMO_PROFILES` and offline mock-token fallbacks in `frontend/src/context/AuthContext.jsx` must remain strictly gated behind `import.meta.env.DEV`.
- `ml-service` validates `X-API-Key` on inference and metrics endpoints.

Security Logging:
- Never log passwords, API keys, JWT secrets, or sensitive customer PII.
- Preserve system audit logging (`audit_logs`) for sensitive administrative actions.

---

## 16. UI RULES

The interface must reflect professional enterprise banking analytics software.

### Design Characteristics:
- Clean, restrained, modern, data-focused
- Enterprise-grade, highly readable, information-dense without clutter

### DO NOT use:
- Purple gradients
- Giant pill buttons
- Fake reviews or marketing banners
- Fake metrics or vague copy
- Emoji icons
- Em dash character
- Excessive animations or cursor effects
- AI-slop or crypto/gaming visual aesthetics
- Excessive rounded cards or dark gradients

### Preferred Aesthetics:
- Clean data tables, interactive charts with clear semantic risk colors, structured typography
- Meaningful vector icons (`lucide-react`)
- Professional banking palette (Dark terminal canvas with semantic emerald/amber/orange/red risk accents)

---

## 17. COPY RULES

Avoid vague marketing language. Use precise, factual product terminology.

- **Avoid:** "Transform your financial future.", "Unlock intelligent banking.", "The future of customer intelligence."
- **Prefer:** "Customer Risk & Churn Analytics", "Identify churn risk, understand customer behavior, and prioritize retention opportunities."

### STRICT PUNCTUATION RULE:
DO NOT use the em dash character. Use commas, periods, colons, parentheses, or separate sentences instead.

---

## 18. DEVELOPMENT WORKFLOW

Before modifying any code:
1. Read `rules.md`.
2. Inspect the relevant existing implementation thoroughly.
3. Search for existing references and usages.
4. Understand dependencies and component impacts.
5. Identify the smallest safe change.
6. Implement the change cleanly.
7. Run relevant builds and test suites.
8. Verify no regressions were introduced.
9. Update project documentation if setup/behavior changed.

Do NOT modify unrelated files.

---

## 19. CHANGE SAFETY

Before making destructive changes, **STOP and verify**.

Destructive actions include:
- Deleting source files or directories
- Changing database schemas (`backend/src/db/schema.sql`) or dropping tables
- Replacing ML models or feature encoders
- Modifying authentication mechanisms or token formats
- Changing API route signatures or return types
- Removing core npm/python dependencies
- Reorganizing main service directories
- Renaming environment variables or configuration keys

Understand full downstream dependencies before executing destructive updates.

---

## 20. DOCUMENTATION

`README.md` must remain up-to-date and developer-friendly.

It must cover:
- Project overview & architecture
- Core features & capabilities
- Directory structure overview
- System requirements (Node, Python, PostgreSQL)
- Environment variable configuration
- Step-by-step setup (Frontend, Backend, ML Service)
- Docker Compose setup
- Troubleshooting & verification commands

If any change impacts setup or execution workflows, update `README.md` immediately.

---

## 21. TESTING

Do NOT mark a task as "fixed" or "complete" unless verified through execution.

Recommended verification steps:
- TypeScript compilation (`npm --prefix backend run build`)
- Vite production build (`npm --prefix frontend run build` / `npm run build`)
- Express backend startup & endpoint responses
- Hierarchy & RBAC unit tests (`npm --prefix backend run test:unit`)
- Frontend component, watchlist & RBAC guard tests (`npm run test:frontend`)
- FastAPI ML service execution (`npm run test:ml`)
- Live PostgreSQL database connection & queries (`npm run test:backend`)
- End-to-end authentication flow & organizational scope isolation
- Dynamic ML prediction, batch scoring, & What-If simulation execution
- Gemini service fallback behavior under invalid API keys

Simulate fresh clone setup whenever modifying dependencies or configuration files.

---

## 22. AI BEHAVIOR

You are an engineer working on an existing codebase, NOT an autonomous redesign agent.

Do NOT:
- Redesign everything from scratch
- Replace working technologies without technical necessity
- Create duplicate services, components, or API endpoints
- Delete working code without detailed impact investigation
- Invent non-existent functionality
- Fabricate test results, metrics, or evaluation data
- Silently modify project architecture

When uncertain: **Inspect first**.
When requirements conflict with existing architecture: **Choose the smallest safe, compliant solution**.
