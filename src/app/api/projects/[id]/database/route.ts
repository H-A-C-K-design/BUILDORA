import { Pool } from "pg";
import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { getOwnedProject, nowIso } from "@/lib/db/firestore-store";
import { decryptSecret, encryptSecret } from "@/lib/crypto";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

const connectSchema = z.object({
  action: z.literal("connect"),
  name: z.string().trim().min(2).max(80),
  provider: z.enum(["firestore", "postgresql", "supabase"]).default("postgresql"),
  connectionUrl: z.string().trim().optional(),
  sslEnabled: z.boolean().default(true),
});

const inspectFirestoreSchema = z.object({
  action: z.literal("inspect_firestore"),
  collectionName: z.string().trim().optional(),
});

const inspectSchema = z.object({
  action: z.literal("inspect"),
  connectionId: z.string().min(1),
  tableName: z.string().trim().optional(),
});

const sqlSchema = z.object({
  action: z.literal("query"),
  connectionId: z.string().min(1),
  sql: z.string().trim().min(1).max(20_000),
  confirmDestructive: z.boolean().default(false),
});

const applyMigrationSchema = z.object({
  action: z.literal("apply_migration"),
  connectionId: z.string().min(1),
  migrationId: z.string().trim(),
  confirmDestructive: z.boolean().default(false),
});

const DESTRUCTIVE_SQL_REGEX = /\b(DROP|TRUNCATE|DELETE|ALTER|UPDATE|GRANT|REVOKE)\b/i;

function parseSafePgInfo(connectionUrl: string): { host: string; databaseName: string } {
  try {
    const parsed = new URL(connectionUrl);
    return {
      host: parsed.hostname || "localhost",
      databaseName: parsed.pathname.replace(/^\//, "") || "postgres",
    };
  } catch {
    return { host: "unknown", databaseName: "unknown" };
  }
}

async function openTargetPool(connectionUrl: string, sslEnabled: boolean): Promise<Pool> {
  return new Pool({
    connectionString: connectionUrl,
    ssl: sslEnabled ? { rejectUnauthorized: false } : undefined,
    max: 3,
    connectionTimeoutMillis: 7000,
    idleTimeoutMillis: 10_000,
  });
}

export async function GET(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const snap = await db
      .collection("database_connections")
      .where("project_id", "==", projectId)
      .get();

    // Never expose encrypted_connection_url to browser
    const connections = snap.docs
      .map((d) => {
        const raw = d.data() as Record<string, unknown>;
        return {
          id: d.id,
          name: raw.name,
          provider: raw.provider,
          host: raw.host,
          database_name: raw.database_name,
          ssl_enabled: raw.ssl_enabled,
          status: raw.status,
          last_checked_at: raw.last_checked_at ?? null,
          proposed_migrations: raw.proposed_migrations ?? [],
          created_at: raw.created_at as string,
          user_id: raw.user_id as string,
        };
      })
      .filter((c) => c.user_id === user.id)
      .sort((a, b) => (b.created_at || "").localeCompare(a.created_at || ""));

    return jsonOk({ connections });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id: projectId } = await context.params;
    const project = await getOwnedProject(projectId, user.id);
    if (!project) return jsonError("Project not found", 404);

    const db = getAdminDb();
    const rawBody = (await req.json()) as { action?: string };

    if (rawBody.action === "inspect_firestore") {
      const body = inspectFirestoreSchema.parse(rawBody);
      const rootCols = await db.listCollections();
      const collectionNames = rootCols.map((c) => c.id).sort();

      let documents: Array<{ id: string; data: Record<string, unknown> }> = [];
      if (body.collectionName && collectionNames.includes(body.collectionName)) {
        const colRef = db.collection(body.collectionName);
        // Scope inspection safely to documents owned by the user where applicable
        const ownerScopedCollections = new Set([
          "projects",
          "project_files",
          "project_versions",
          "conversations",
          "messages",
          "agent_tasks",
          "security_scans",
          "security_findings",
          "usage_records",
        ]);
        const querySnap =
          body.collectionName === "users" || body.collectionName === "profiles"
            ? await colRef.where("__name__", "==", user.id).limit(10).get()
            : ownerScopedCollections.has(body.collectionName)
            ? await colRef.where("user_id", "==", user.id).limit(30).get()
            : null;

        if (querySnap) {
          documents = querySnap.docs.map((doc) => {
            const safeData = { ...doc.data() };
            delete safeData.encrypted_credentials;
            delete safeData.encrypted_connection_url;
            delete safeData.encrypted_env_vars;
            return { id: doc.id, data: safeData };
          });
        }
      }

      return jsonOk({
        collections: collectionNames,
        documents,
        databaseId: process.env.FIREBASE_DATABASE_ID?.trim() || "(default)",
      });
    }

    if (rawBody.action === "connect") {
      const body = connectSchema.parse(rawBody);

      if (body.provider === "firestore") {
        const ts = nowIso();
        const projectIdFb =
          process.env.FIREBASE_PROJECT_ID?.trim() ||
          process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
          "firebase-project";
        const ref = await db.collection("database_connections").add({
          project_id: projectId,
          user_id: user.id,
          name: body.name,
          provider: "firestore",
          encrypted_connection_url: "",
          host: "firestore.googleapis.com",
          database_name: process.env.FIREBASE_DATABASE_ID?.trim() || "(default)",
          ssl_enabled: true,
          status: "connected",
          last_checked_at: ts,
          proposed_migrations: [],
          created_at: ts,
          updated_at: ts,
        });
        return jsonOk(
          {
            connection: {
              id: ref.id,
              name: body.name,
              provider: "firestore",
              host: "firestore.googleapis.com",
              database_name: projectIdFb,
              ssl_enabled: true,
              status: "connected",
            },
          },
          201
        );
      }

      if (!body.connectionUrl || body.connectionUrl.length < 10) {
        return jsonError("Valid PostgreSQL connection string is required.", 400);
      }
      const { host, databaseName } = parseSafePgInfo(body.connectionUrl);
      const pool = await openTargetPool(body.connectionUrl, body.sslEnabled);
      let version = "";
      try {
        const res = await pool.query<{ version: string }>("SELECT version()");
        version = res.rows[0]?.version ?? "";
      } catch (e) {
        await pool.end().catch(() => {});
        return jsonError(
          `Database connection test failed: ${e instanceof Error ? e.message : "Unable to connect"}`,
          400
        );
      }
      await pool.end().catch(() => {});

      const encrypted = encryptSecret(body.connectionUrl);
      const ts = nowIso();
      const ref = await db.collection("database_connections").add({
        project_id: projectId,
        user_id: user.id,
        name: body.name,
        provider: body.provider,
        encrypted_connection_url: encrypted,
        host,
        database_name: databaseName,
        ssl_enabled: body.sslEnabled,
        status: "connected",
        last_checked_at: ts,
        proposed_migrations: [],
        created_at: ts,
        updated_at: ts,
      });

      return jsonOk(
        {
          connection: {
            id: ref.id,
            name: body.name,
            provider: body.provider,
            host,
            database_name: databaseName,
            ssl_enabled: body.sslEnabled,
            status: "connected",
          },
          version,
        },
        201
      );
    }

    if (rawBody.action === "inspect") {
      const body = inspectSchema.parse(rawBody);
      const connDoc = await db.collection("database_connections").doc(body.connectionId).get();
      const conn = connDoc.exists ? connDoc.data() : null;
      if (!conn || conn.project_id !== projectId || conn.user_id !== user.id) {
        return jsonError("Database connection not found", 404);
      }
      if (conn.provider === "firestore") {
        const cols = await db.listCollections();
        return jsonOk({
          tables: cols.map((c) => ({ table_name: c.id, table_type: "FIRESTORE COLLECTION" })),
          columns: [],
          relationships: [],
          rowsPreview: [],
        });
      }

      const url = decryptSecret(String(conn.encrypted_connection_url));
      const pool = await openTargetPool(url, Boolean(conn.ssl_enabled));
      try {
        const [tablesRes, columnsRes, fkRes] = await Promise.all([
          pool.query<{ table_name: string; table_type: string }>(
            `SELECT table_name, table_type FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name ASC`
          ),
          pool.query<{
            table_name: string;
            column_name: string;
            data_type: string;
            is_nullable: string;
          }>(
            `SELECT table_name, column_name, data_type, is_nullable FROM information_schema.columns WHERE table_schema = 'public' ORDER BY table_name ASC, ordinal_position ASC`
          ),
          pool.query<{
            source_table: string;
            source_column: string;
            target_table: string;
            target_column: string;
          }>(
            `SELECT tc.table_name AS source_table, kcu.column_name AS source_column, ccu.table_name AS target_table, ccu.column_name AS target_column
             FROM information_schema.table_constraints tc
             JOIN information_schema.key_column_usage kcu ON tc.constraint_name = kcu.constraint_name AND tc.table_schema = kcu.table_schema
             JOIN information_schema.constraint_column_usage ccu ON ccu.constraint_name = tc.constraint_name AND ccu.table_schema = tc.table_schema
             WHERE tc.constraint_type = 'FOREIGN KEY' AND tc.table_schema = 'public'`
          ),
        ]);

        let rowsPreview: Record<string, unknown>[] = [];
        if (body.tableName) {
          const validTable = tablesRes.rows.find((t) => t.table_name === body.tableName);
          if (!validTable) return jsonError("Invalid table selected", 400);
          const safeIdent = `"${validTable.table_name.replace(/"/g, '""')}"`;
          const previewRes = await pool.query(`SELECT * FROM "public".${safeIdent} LIMIT 50`);
          rowsPreview = previewRes.rows;
        }

        await connDoc.ref.update({ status: "connected", last_checked_at: nowIso() });

        return jsonOk({
          tables: tablesRes.rows,
          columns: columnsRes.rows,
          relationships: fkRes.rows,
          rowsPreview,
        });
      } finally {
        await pool.end().catch(() => {});
      }
    }

    if (rawBody.action === "query") {
      const body = sqlSchema.parse(rawBody);
      if (DESTRUCTIVE_SQL_REGEX.test(body.sql) && !body.confirmDestructive) {
        return jsonError(
          "This SQL statement contains destructive or mutating operations (DROP/TRUNCATE/DELETE/ALTER/UPDATE). Explicit user confirmation is required.",
          409,
          { requiresConfirmation: true }
        );
      }

      const connDoc = await db.collection("database_connections").doc(body.connectionId).get();
      const conn = connDoc.exists ? connDoc.data() : null;
      if (!conn || conn.project_id !== projectId || conn.user_id !== user.id) {
        return jsonError("Database connection not found", 404);
      }

      const url = decryptSecret(String(conn.encrypted_connection_url));
      const pool = await openTargetPool(url, Boolean(conn.ssl_enabled));
      try {
        const started = Date.now();
        const result = await pool.query(body.sql);
        return jsonOk({
          command: result.command,
          rowCount: result.rowCount,
          fields: result.fields.map((f) => f.name),
          rows: result.rows.slice(0, 200),
          durationMs: Date.now() - started,
        });
      } finally {
        await pool.end().catch(() => {});
      }
    }

    if (rawBody.action === "apply_migration") {
      const body = applyMigrationSchema.parse(rawBody);
      const connDoc = await db.collection("database_connections").doc(body.connectionId).get();
      const conn = connDoc.exists ? connDoc.data() : null;
      if (!conn || conn.project_id !== projectId || conn.user_id !== user.id) {
        return jsonError("Database connection not found", 404);
      }

      const migrations = (conn.proposed_migrations as Array<{
        id: string;
        summary: string;
        sql: string;
        applied: boolean;
      }>) || [];
      const target = migrations.find((m) => m.id === body.migrationId);
      if (!target) return jsonError("Migration proposal not found", 404);

      if (DESTRUCTIVE_SQL_REGEX.test(target.sql) && !body.confirmDestructive) {
        return jsonError(
          "This migration includes altering or destructive SQL statements. Explicit confirmation is required before applying.",
          409,
          { requiresConfirmation: true }
        );
      }

      const url = decryptSecret(String(conn.encrypted_connection_url));
      const pool = await openTargetPool(url, Boolean(conn.ssl_enabled));
      try {
        await pool.query(target.sql);
      } finally {
        await pool.end().catch(() => {});
      }

      const updated = migrations.map((m) =>
        m.id === body.migrationId ? { ...m, applied: true } : m
      );
      await connDoc.ref.update({ proposed_migrations: updated, updated_at: nowIso() });
      return jsonOk({ applied: true, migrationId: body.migrationId });
    }

    return jsonError("Unsupported database management action", 400);
  } catch (err) {
    return handleApiError(err);
  }
}
