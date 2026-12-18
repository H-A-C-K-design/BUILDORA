import fs from "node:fs";
import path from "node:path";
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from "pg";

declare global {
  var __buildoraPgPool: Pool | undefined;
  var __buildoraPgUrl: string | undefined;
  var __buildoraSchemaPromise: Promise<void> | undefined;
}

export class DatabaseUnavailableError extends Error {
  code: string;
  constructor(message: string, code = "DB_UNAVAILABLE") {
    super(message);
    this.name = "DatabaseUnavailableError";
    this.code = code;
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL?.trim());
}

function shouldUseSsl(connectionString: string): boolean {
  if (process.env.DATABASE_SSL === "true") return true;
  if (process.env.DATABASE_SSL === "false") return false;
  return (
    connectionString.includes("sslmode=require") ||
    connectionString.includes("supabase.co") ||
    connectionString.includes("supabase.com") ||
    connectionString.includes("neon.tech")
  );
}

export function getPool(): Pool {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new DatabaseUnavailableError(
      "DATABASE_URL is not configured in .env.local. Add your PostgreSQL or Supabase connection string to enable persistence.",
      "DB_NOT_CONFIGURED"
    );
  }

  if (!global.__buildoraPgPool || global.__buildoraPgUrl !== url) {
    if (global.__buildoraPgPool) {
      global.__buildoraPgPool.end().catch(() => {});
    }
    const ssl = shouldUseSsl(url)
      ? { rejectUnauthorized: process.env.DATABASE_SSL_REJECT_UNAUTHORIZED !== "false" }
      : undefined;
    global.__buildoraPgPool = new Pool({
      connectionString: url,
      ssl,
      max: 15,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 8_000,
    });
    global.__buildoraPgUrl = url;
    global.__buildoraSchemaPromise = undefined;
  }

  return global.__buildoraPgPool;
}

export async function runMigrations(): Promise<{ applied: boolean; tables: number }> {
  const pool = getPool();
  const sqlPath = path.join(process.cwd(), "src", "lib", "db", "migrations", "001_init.sql");
  const sql = fs.readFileSync(sqlPath, "utf8");
  const client = await pool.connect();
  try {
    await client.query(sql);
    const res = await client.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public'`
    );
    return { applied: true, tables: Number(res.rows[0]?.count ?? 0) };
  } finally {
    client.release();
  }
}

export async function ensureSchema(): Promise<void> {
  if (!isDatabaseConfigured()) {
    throw new DatabaseUnavailableError(
      "DATABASE_URL is not configured in .env.local.",
      "DB_NOT_CONFIGURED"
    );
  }
  getPool();
  if (!global.__buildoraSchemaPromise) {
    global.__buildoraSchemaPromise = runMigrations().then(() => undefined).catch((err) => {
      global.__buildoraSchemaPromise = undefined;
      throw err;
    });
  }
  return global.__buildoraSchemaPromise;
}

export async function dbQuery<T extends QueryResultRow = QueryResultRow>(
  text: string,
  params: unknown[] = []
): Promise<QueryResult<T>> {
  await ensureSchema();
  const pool = getPool();
  return pool.query<T>(text, params);
}

/**
 * Executes queries inside a transaction with PostgreSQL session RLS user context set.
 */
export async function withUserTransaction<T>(
  userId: string,
  fn: (client: PoolClient) => Promise<T>
): Promise<T> {
  await ensureSchema();
  const pool = getPool();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query(`SELECT set_config('app.current_user_id', $1, true)`, [userId]);
    const result = await fn(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK").catch(() => {});
    throw error;
  } finally {
    client.release();
  }
}

export async function checkDatabaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  tableCount: number;
  latencyMs: number | null;
  error?: string;
}> {
  if (!isDatabaseConfigured()) {
    return {
      configured: false,
      connected: false,
      tableCount: 0,
      latencyMs: null,
      error: "DATABASE_URL is missing in .env.local",
    };
  }
  const start = Date.now();
  try {
    await ensureSchema();
    const res = await getPool().query<{ count: string }>(
      `SELECT COUNT(*)::text AS count FROM information_schema.tables WHERE table_schema = 'public'`
    );
    return {
      configured: true,
      connected: true,
      tableCount: Number(res.rows[0]?.count ?? 0),
      latencyMs: Date.now() - start,
    };
  } catch (err) {
    return {
      configured: true,
      connected: false,
      tableCount: 0,
      latencyMs: Date.now() - start,
      error: err instanceof Error ? err.message : "Database connection failed",
    };
  }
}
