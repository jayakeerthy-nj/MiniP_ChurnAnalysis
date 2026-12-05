import fs from "fs";
import path from "path";
import pg from "pg";
import { ENV } from "./env.js";

const { Pool, types } = pg;

// Return PostgreSQL INT8 (20) and NUMERIC (1700) as JS numbers instead of strings.
types.setTypeParser(20, (val: string) => parseInt(val, 10));
types.setTypeParser(1700, (val: string) => parseFloat(val));

function buildPoolConfig(): pg.PoolConfig {
  const rawUrl = ENV.DATABASE_URL;
  let connectionString = rawUrl;
  let sslConfig: pg.PoolConfig["ssl"] = false;

  try {
    const parsed = new URL(rawUrl);
    const sslMode = (parsed.searchParams.get("sslmode") || "").toLowerCase();
    const isRemoteAiven = parsed.hostname.endsWith(".aivencloud.com");
    const caPath = ENV.DB_SSL_CA_PATH
      ? path.isAbsolute(ENV.DB_SSL_CA_PATH)
        ? ENV.DB_SSL_CA_PATH
        : path.resolve(process.cwd(), ENV.DB_SSL_CA_PATH)
      : "";

    if (caPath && fs.existsSync(caPath)) {
      sslConfig = {
        ca: fs.readFileSync(caPath, "utf8"),
        rejectUnauthorized: true
      };
      parsed.searchParams.delete("sslmode");
      parsed.searchParams.delete("uselibpqcompat");
      connectionString = parsed.toString();
    } else if (sslMode === "disable") {
      sslConfig = false;
    } else if (sslMode || isRemoteAiven || ENV.DB_SSL) {
      // Strip sslmode from URL so pg v8 does not enforce verify-full when no CA file is supplied
      parsed.searchParams.delete("sslmode");
      parsed.searchParams.delete("uselibpqcompat");
      connectionString = parsed.toString();
      sslConfig = {
        rejectUnauthorized: ENV.DB_SSL_REJECT_UNAUTHORIZED
      };
    }
  } catch {
    // Fallback to raw connection string if URL parsing fails
  }

  return {
    connectionString,
    ssl: sslConfig,
    max: 20,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 10000
  };
}

export const pool = new Pool(buildPoolConfig());

function resolveSchemaPath(): string {
  const baseDir = typeof __dirname !== "undefined" ? __dirname : process.cwd();
  const candidates = [
    path.resolve(baseDir, "..", "db", "schema.sql"),
    path.resolve(baseDir, "..", "..", "src", "db", "schema.sql"),
    path.resolve(process.cwd(), "src", "db", "schema.sql"),
    path.resolve(process.cwd(), "backend", "src", "db", "schema.sql")
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new Error("Could not locate PostgreSQL schema.sql");
}

export async function ensureSchema(): Promise<void> {
  const check = await pool.query<{ tbl: string | null }>(`SELECT to_regclass('public.audit_logs') AS tbl`);
  if (check.rows[0]?.tbl) {
    return;
  }
  const schemaSql = fs.readFileSync(resolveSchemaPath(), "utf8");
  await pool.query(schemaSql);
}

export const connectDB = async (): Promise<void> => {
  try {
    await pool.query("SELECT 1");
    await ensureSchema();
    const safeUrl = ENV.DATABASE_URL.replace(/:[^:@]+@/, ":***@");
    console.log(`[Database] PostgreSQL Connected: ${safeUrl}`);
  } catch (error) {
    console.error("[Database] PostgreSQL Connection Error:", error);
    process.exit(1);
  }
};

export const disconnectDB = async (): Promise<void> => {
  await pool.end();
};

export async function query<T extends pg.QueryResultRow = any>(
  text: string,
  params: any[] = []
): Promise<pg.QueryResult<T>> {
  return pool.query<T>(text, params);
}
