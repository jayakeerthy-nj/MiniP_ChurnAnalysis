-- =============================================================================
-- cmd. Churn Modeling & Decision Engine — PostgreSQL Schema
-- =============================================================================

CREATE TABLE IF NOT EXISTS states (
  state_id    TEXT PRIMARY KEY,
  state_name  TEXT NOT NULL,
  state_code  TEXT NOT NULL UNIQUE,
  region      TEXT NOT NULL CHECK (region IN ('North', 'South', 'East', 'West', 'Central')),
  country     TEXT NOT NULL DEFAULT 'India',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS branches (
  branch_id    TEXT PRIMARY KEY,
  branch_name  TEXT NOT NULL,
  branch_code  TEXT NOT NULL UNIQUE,
  state_id     TEXT NOT NULL REFERENCES states(state_id) ON DELETE RESTRICT,
  city         TEXT NOT NULL,
  address      TEXT NOT NULL,
  manager_name TEXT NOT NULL,
  status       TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'INACTIVE')),
  created_at   TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_branches_state ON branches(state_id);
CREATE INDEX IF NOT EXISTS idx_branches_state_status ON branches(state_id, status);

CREATE TABLE IF NOT EXISTS users (
  user_id              TEXT PRIMARY KEY,
  name                 TEXT NOT NULL,
  email                TEXT NOT NULL UNIQUE,
  password_hash        TEXT NOT NULL,
  role                 TEXT NOT NULL DEFAULT 'ANALYST' CHECK (role IN ('ADMIN', 'ANALYST', 'MANAGER')),
  hierarchy_level      TEXT NOT NULL DEFAULT 'NATIONAL' CHECK (hierarchy_level IN ('NATIONAL', 'STATE', 'BRANCH')),
  state_id             TEXT REFERENCES states(state_id) ON DELETE SET NULL,
  branch_id            TEXT REFERENCES branches(branch_id) ON DELETE SET NULL,
  assigned_permissions TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  title                TEXT,
  branch               TEXT,
  created_at           TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_hierarchy ON users(hierarchy_level, state_id, branch_id);

CREATE TABLE IF NOT EXISTS customers (
  customer_id    TEXT PRIMARY KEY,
  name           TEXT NOT NULL,
  age            INTEGER NOT NULL,
  gender         TEXT NOT NULL,
  income         DOUBLE PRECISION NOT NULL,
  occupation     TEXT NOT NULL,
  city           TEXT NOT NULL,
  credit_score   INTEGER NOT NULL,
  tenure_months  INTEGER NOT NULL,
  account_status TEXT NOT NULL DEFAULT 'ACTIVE' CHECK (account_status IN ('ACTIVE', 'CHURNED', 'DORMANT')),
  state_id       TEXT REFERENCES states(state_id) ON DELETE SET NULL,
  branch_id      TEXT REFERENCES branches(branch_id) ON DELETE SET NULL,
  created_at     TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at     TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_state_branch ON customers(state_id, branch_id);
CREATE INDEX IF NOT EXISTS idx_customers_branch_status ON customers(branch_id, account_status);
CREATE INDEX IF NOT EXISTS idx_customers_city ON customers(city);
CREATE INDEX IF NOT EXISTS idx_customers_name ON customers(name);

CREATE TABLE IF NOT EXISTS customer_features (
  customer_id              TEXT PRIMARY KEY REFERENCES customers(customer_id) ON DELETE CASCADE,
  current_balance          DOUBLE PRECISION NOT NULL,
  average_balance          DOUBLE PRECISION NOT NULL,
  minimum_balance          DOUBLE PRECISION NOT NULL,
  maximum_balance          DOUBLE PRECISION NOT NULL,
  balance_volatility       DOUBLE PRECISION NOT NULL,
  average_transaction_value DOUBLE PRECISION NOT NULL,
  monthly_transaction_value DOUBLE PRECISION NOT NULL,
  transactions_per_month   DOUBLE PRECISION NOT NULL,
  days_since_last_transaction INTEGER NOT NULL,
  monthly_active_days      INTEGER NOT NULL,
  transaction_growth_rate  DOUBLE PRECISION NOT NULL,
  engagement_score         DOUBLE PRECISION NOT NULL,
  engagement_category      TEXT NOT NULL DEFAULT 'Medium',
  score_breakdown          JSONB NOT NULL DEFAULT '{}'::JSONB,
  number_of_products       INTEGER NOT NULL,
  has_credit_card          BOOLEAN NOT NULL DEFAULT FALSE,
  has_loan                 BOOLEAN NOT NULL DEFAULT FALSE,
  has_investment           BOOLEAN NOT NULL DEFAULT FALSE,
  has_insurance            BOOLEAN NOT NULL DEFAULT FALSE,
  complaint_count          INTEGER NOT NULL DEFAULT 0,
  complaints_last_90_days  INTEGER NOT NULL DEFAULT 0,
  unresolved_complaints    INTEGER NOT NULL DEFAULT 0,
  average_resolution_time  DOUBLE PRECISION NOT NULL DEFAULT 0,
  digital_usage_percentage DOUBLE PRECISION NOT NULL,
  mobile_login_frequency   DOUBLE PRECISION NOT NULL,
  web_login_frequency      DOUBLE PRECISION NOT NULL,
  digital_session_duration DOUBLE PRECISION NOT NULL,
  age                      INTEGER NOT NULL,
  income                   DOUBLE PRECISION NOT NULL,
  credit_score             INTEGER NOT NULL,
  tenure_months            INTEGER NOT NULL,
  churn                    INTEGER NOT NULL DEFAULT 0,
  predicted_churn_prob     DOUBLE PRECISION,
  predicted_risk_level     TEXT CHECK (predicted_risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  cluster                  INTEGER,
  state_id                 TEXT REFERENCES states(state_id) ON DELETE SET NULL,
  branch_id                TEXT REFERENCES branches(branch_id) ON DELETE SET NULL
);

CREATE INDEX IF NOT EXISTS idx_cf_risk ON customer_features(predicted_risk_level);
CREATE INDEX IF NOT EXISTS idx_cf_prob ON customer_features(predicted_churn_prob DESC);
CREATE INDEX IF NOT EXISTS idx_cf_cluster ON customer_features(cluster);
CREATE INDEX IF NOT EXISTS idx_cf_state_branch ON customer_features(state_id, branch_id);

CREATE TABLE IF NOT EXISTS accounts (
  account_id   TEXT PRIMARY KEY,
  customer_id  TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  account_type TEXT NOT NULL,
  balance      DOUBLE PRECISION NOT NULL,
  opened_at    TIMESTAMPTZ NOT NULL,
  status       TEXT NOT NULL DEFAULT 'ACTIVE',
  branch       TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_accounts_customer ON accounts(customer_id);

CREATE TABLE IF NOT EXISTS transactions (
  transaction_id   TEXT PRIMARY KEY,
  customer_id      TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  date             TIMESTAMPTZ NOT NULL,
  amount           DOUBLE PRECISION NOT NULL,
  transaction_type TEXT NOT NULL,
  channel          TEXT NOT NULL,
  category         TEXT NOT NULL,
  merchant         TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_transactions_customer_date ON transactions(customer_id, date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON transactions(date);

CREATE TABLE IF NOT EXISTS complaints (
  complaint_id    TEXT PRIMARY KEY,
  customer_id     TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  category        TEXT NOT NULL,
  severity        TEXT NOT NULL CHECK (severity IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  status          TEXT NOT NULL CHECK (status IN ('OPEN', 'IN_PROGRESS', 'RESOLVED')),
  created_at      TIMESTAMPTZ NOT NULL,
  resolved_at     TIMESTAMPTZ,
  resolution_time DOUBLE PRECISION
);

CREATE INDEX IF NOT EXISTS idx_complaints_customer_created ON complaints(customer_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_complaints_status ON complaints(status);

CREATE TABLE IF NOT EXISTS digital_interactions (
  interaction_id   TEXT PRIMARY KEY,
  customer_id      TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  date             TIMESTAMPTZ NOT NULL,
  platform         TEXT NOT NULL,
  login_count      INTEGER NOT NULL,
  session_duration DOUBLE PRECISION NOT NULL,
  feature_used     TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_digital_customer_date ON digital_interactions(customer_id, date DESC);

CREATE TABLE IF NOT EXISTS predictions (
  prediction_id      TEXT PRIMARY KEY,
  customer_id        TEXT NOT NULL REFERENCES customers(customer_id) ON DELETE CASCADE,
  churn_probability  DOUBLE PRECISION NOT NULL,
  risk_level         TEXT NOT NULL CHECK (risk_level IN ('LOW', 'MEDIUM', 'HIGH', 'CRITICAL')),
  top_risk_factors   JSONB NOT NULL DEFAULT '[]'::JSONB,
  protective_factors JSONB NOT NULL DEFAULT '[]'::JSONB,
  model_version      TEXT NOT NULL,
  timestamp          TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_predictions_customer ON predictions(customer_id, timestamp DESC);

CREATE TABLE IF NOT EXISTS segments (
  cluster_id        INTEGER PRIMARY KEY,
  label             TEXT NOT NULL,
  color             TEXT NOT NULL,
  description       TEXT NOT NULL,
  size              INTEGER NOT NULL,
  percentage        DOUBLE PRECISION NOT NULL,
  avg_balance       DOUBLE PRECISION NOT NULL,
  avg_engagement    DOUBLE PRECISION NOT NULL,
  churn_rate        DOUBLE PRECISION NOT NULL,
  avg_complaints    DOUBLE PRECISION NOT NULL,
  digital_usage     DOUBLE PRECISION NOT NULL,
  avg_products      DOUBLE PRECISION NOT NULL,
  avg_income        DOUBLE PRECISION NOT NULL,
  avg_tenure_months DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS model_versions (
  model_version      TEXT PRIMARY KEY,
  current_model      TEXT NOT NULL,
  training_timestamp TIMESTAMPTZ NOT NULL,
  dataset_size       INTEGER NOT NULL,
  features_count     INTEGER NOT NULL,
  evaluation_metrics JSONB NOT NULL DEFAULT '{}'::JSONB,
  feature_importance JSONB NOT NULL DEFAULT '[]'::JSONB,
  silhouette_score   DOUBLE PRECISION NOT NULL
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id         BIGSERIAL PRIMARY KEY,
  user_id    TEXT NOT NULL,
  user_name  TEXT NOT NULL,
  role       TEXT NOT NULL,
  action     TEXT NOT NULL CHECK (action IN (
    'LOGIN', 'LOGOUT', 'FAILED_LOGIN', 'CUSTOMER_VIEW', 'PREDICTION_GENERATED',
    'REPORT_EXPORTED', 'DATA_UPLOADED', 'MODEL_TRAINED', 'USER_CREATED', 'PERMISSION_CHANGED'
  )),
  resource   TEXT,
  timestamp  TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  success    BOOLEAN NOT NULL DEFAULT TRUE,
  metadata   JSONB NOT NULL DEFAULT '{}'::JSONB
);

CREATE INDEX IF NOT EXISTS idx_audit_timestamp ON audit_logs(timestamp DESC);
CREATE INDEX IF NOT EXISTS idx_audit_user ON audit_logs(user_id);
