import fs from "fs";
import path from "path";
import pg from "pg";
import { ENV } from "./env.js";

const { Pool, types } = pg;

// Return PostgreSQL INT8 (20) and NUMERIC (1700) as JS numbers instead of strings.
types.setTypeParser(20, (val: string) => parseInt(val, 10));
types.setTypeParser(1700, (val: string) => parseFloat(val));

export const pool = new Pool({
  connectionString: ENV.DATABASE_URL,
  max: 20,
  idleTimeoutMillis: 30000,
  connectionTimeoutMillis: 10000
});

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
