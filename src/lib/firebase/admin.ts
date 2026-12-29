import fs from "node:fs";
import { cert, getApps, initializeApp, applicationDefault, type App, type ServiceAccount } from "firebase-admin/app";
import { getAuth, type Auth } from "firebase-admin/auth";
import { getFirestore, type Firestore } from "firebase-admin/firestore";
import { isFirebaseAdminConfigured } from "@/lib/env";

declare global {
  var __buildoraFirebaseAdminApp: App | undefined;
  var __buildoraHealthCache:
    | {
        expiresAt: number;
        result: {
          configured: boolean;
          connected: boolean;
          quotaExceeded?: boolean;
          projectId: string | null;
          databaseId: string;
          latencyMs: number | null;
          error?: string;
        };
      }
    | undefined;
}

export class FirebaseUnavailableError extends Error {
  code: string;
  constructor(message: string, code = "FIREBASE_NOT_CONFIGURED") {
    super(message);
    this.name = "FirebaseUnavailableError";
    this.code = code;
  }
}

function resolveServiceAccount(): ServiceAccount | null {
  const rawJson = process.env.FIREBASE_SERVICE_ACCOUNT_JSON?.trim();
  if (rawJson) {
    try {
      const parsed = JSON.parse(rawJson) as {
        project_id?: string;
        projectId?: string;
        client_email?: string;
        clientEmail?: string;
        private_key?: string;
        privateKey?: string;
      };
      return {
        projectId: parsed.projectId || parsed.project_id,
        clientEmail: parsed.clientEmail || parsed.client_email,
        privateKey: (parsed.privateKey || parsed.private_key || "").replace(/\\n/g, "\n"),
      };
    } catch {
      throw new FirebaseUnavailableError(
        "FIREBASE_SERVICE_ACCOUNT_JSON is not valid JSON.",
        "FIREBASE_CONFIG_INVALID"
      );
    }
  }

  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.FIREBASE_PRIVATE_KEY?.trim();

  if (projectId && clientEmail && privateKey) {
    return {
      projectId,
      clientEmail,
      privateKey: privateKey.replace(/^["']|["']$/g, "").replace(/\\n/g, "\n"),
    };
  }

  return null;
}

export function getAdminApp(): App {
  if (!isFirebaseAdminConfigured()) {
    throw new FirebaseUnavailableError(
      "Firebase Admin credentials are not configured in .env.local. Set FIREBASE_SERVICE_ACCOUNT_JSON (or FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL, FIREBASE_PRIVATE_KEY, or GOOGLE_APPLICATION_CREDENTIALS).",
      "FIREBASE_NOT_CONFIGURED"
    );
  }

  if (global.__buildoraFirebaseAdminApp) {
    return global.__buildoraFirebaseAdminApp;
  }
  const existing = getApps()[0];
  if (existing) {
    global.__buildoraFirebaseAdminApp = existing;
    return existing;
  }

  const sa = resolveServiceAccount();
  if (sa) {
    global.__buildoraFirebaseAdminApp = initializeApp({
      credential: cert(sa),
      projectId: sa.projectId,
    });
    return global.__buildoraFirebaseAdminApp;
  }

  const adcPath = process.env.GOOGLE_APPLICATION_CREDENTIALS?.trim();
  if (adcPath && fs.existsSync(adcPath)) {
    const fileJson = JSON.parse(fs.readFileSync(adcPath, "utf8")) as ServiceAccount & {
      project_id?: string;
    };
    global.__buildoraFirebaseAdminApp = initializeApp({
      credential: applicationDefault(),
      projectId:
        fileJson.projectId ||
        fileJson.project_id ||
        process.env.FIREBASE_PROJECT_ID ||
        process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID,
    });
    return global.__buildoraFirebaseAdminApp;
  }

  throw new FirebaseUnavailableError(
    "Unable to resolve Firebase service account credentials.",
    "FIREBASE_NOT_CONFIGURED"
  );
}

export function getAdminAuth(): Auth {
  return getAuth(getAdminApp());
}

export function getAdminDb(): Firestore {
  const app = getAdminApp();
  const dbId = process.env.FIREBASE_DATABASE_ID?.trim();
  if (dbId && dbId !== "(default)") {
    return getFirestore(app, dbId);
  }
  return getFirestore(app);
}

export async function checkFirebaseHealth(): Promise<{
  configured: boolean;
  connected: boolean;
  quotaExceeded?: boolean;
  projectId: string | null;
  databaseId: string;
  latencyMs: number | null;
  error?: string;
}> {
  const projectId =
    process.env.FIREBASE_PROJECT_ID?.trim() ||
    process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() ||
    null;
  const databaseId = process.env.FIREBASE_DATABASE_ID?.trim() || "(default)";

  if (!isFirebaseAdminConfigured()) {
    return {
      configured: false,
      connected: false,
      quotaExceeded: false,
      projectId,
      databaseId,
      latencyMs: null,
      error: "Firebase Admin credentials missing in .env.local",
    };
  }

  // Cache health checks briefly so /login visits and Render probes do not drain daily read quota
  const cached = global.__buildoraHealthCache;
  if (cached && Date.now() < cached.expiresAt) {
    return cached.result;
  }

  const start = Date.now();
  try {
    const db = getAdminDb();
    await db.collection("users").select().limit(1).get();
    const result = {
      configured: true,
      connected: true,
      quotaExceeded: false,
      projectId: projectId || "(from service account)",
      databaseId,
      latencyMs: Date.now() - start,
    };
    global.__buildoraHealthCache = { expiresAt: Date.now() + 60_000, result };
    return result;
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Firestore connection failed";
    const isQuota =
      (err as { code?: number })?.code === 8 ||
      /RESOURCE_EXHAUSTED|Quota limit exceeded|Free daily read/i.test(msg);
    const result = {
      configured: true,
      connected: false,
      quotaExceeded: isQuota,
      projectId,
      databaseId,
      latencyMs: Date.now() - start,
      error: isQuota
        ? "Firestore free daily read quota exhausted; resets daily or upon enabling Blaze billing."
        : msg,
    };
    global.__buildoraHealthCache = {
      expiresAt: Date.now() + (isQuota ? 300_000 : 15_000),
      result,
    };
    return result;
  }
}
