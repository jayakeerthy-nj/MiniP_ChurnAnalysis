import dotenv from "dotenv";
import path from "path";
import fs from "fs";

// Look for .env in current directory, and fallback to parent directory (project root)
const localEnv = path.resolve(process.cwd(), ".env");
const rootEnv = path.resolve(process.cwd(), "..", ".env");

if (fs.existsSync(localEnv)) {
  dotenv.config({ path: localEnv });
} else if (fs.existsSync(rootEnv)) {
  dotenv.config({ path: rootEnv });
} else {
  dotenv.config();
}

const nodeEnv = process.env.NODE_ENV || "development";
const isProduction = nodeEnv === "production";

const jwtAccessSecret =
  process.env.JWT_ACCESS_SECRET ||
  (isProduction ? "" : "aegis_dev_access_jwt_key_2026");
const jwtRefreshSecret =
  process.env.JWT_REFRESH_SECRET ||
  (isProduction ? "" : "aegis_dev_refresh_jwt_key_2026");

if (isProduction && (!jwtAccessSecret || !jwtRefreshSecret)) {
  throw new Error(
    "Missing required JWT_ACCESS_SECRET or JWT_REFRESH_SECRET environment variables in production"
  );
}

export const ENV = {
  PORT: parseInt(process.env.PORT || "5000", 10),
  NODE_ENV: nodeEnv,
  DATABASE_URL: process.env.DATABASE_URL || "postgresql://postgres:postgres@127.0.0.1:5433/banking_churn",
  DB_SSL: process.env.DB_SSL === "true",
  DB_SSL_CA_PATH: process.env.DB_SSL_CA_PATH || process.env.PGSSLROOTCERT || "",
  DB_SSL_REJECT_UNAUTHORIZED: process.env.DB_SSL_REJECT_UNAUTHORIZED === "true",
  FRONTEND_URL: process.env.FRONTEND_URL || "http://localhost:5173",
  BACKEND_URL: process.env.BACKEND_URL || "http://localhost:5000",
  JWT_ACCESS_SECRET: jwtAccessSecret,
  JWT_REFRESH_SECRET: jwtRefreshSecret,
  JWT_ACCESS_EXPIRES_IN: process.env.JWT_ACCESS_EXPIRES_IN || "15m",
  JWT_REFRESH_EXPIRES_IN: process.env.JWT_REFRESH_EXPIRES_IN || "7d",
  ML_SERVICE_URL: process.env.ML_SERVICE_URL || "http://127.0.0.1:8000",
  ML_SERVICE_API_KEY: process.env.ML_SERVICE_API_KEY || (isProduction ? "" : "aegis_ml_internal_key"),
  GEMINI_API_KEY: process.env.GEMINI_API_KEY || ""
};

if (isProduction && !ENV.ML_SERVICE_API_KEY) {
  throw new Error("Missing required ML_SERVICE_API_KEY environment variable in production");
}

if (!process.env.GEMINI_API_KEY) {
  console.warn("??  GEMINI_API_KEY is not set. Generative AI summaries will use realistic rule-based fallback responses.");
}
