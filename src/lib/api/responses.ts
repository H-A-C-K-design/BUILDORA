import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { FirebaseUnavailableError } from "@/lib/firebase/admin";

export function jsonOk<T>(data: T, status = 200, headers?: HeadersInit) {
  return NextResponse.json(data, { status, headers });
}

export function jsonError(
  message: string,
  status = 400,
  extra?: Record<string, unknown>,
  headers?: HeadersInit
) {
  return NextResponse.json(
    {
      error: message,
      ...extra,
    },
    { status, headers }
  );
}

export function getFirebaseErrorCode(err: unknown): string | null {
  if (!err || typeof err !== "object") return null;
  const code = (err as { code?: unknown }).code;
  return typeof code === "string" ? code : null;
}

export function isFirebaseAuthTokenError(err: unknown): boolean {
  const code = getFirebaseErrorCode(err);
  if (
    code === "auth/argument-error" ||
    code === "auth/id-token-expired" ||
    code === "auth/id-token-revoked" ||
    code === "auth/invalid-id-token" ||
    code === "auth/session-cookie-expired" ||
    code === "auth/session-cookie-revoked" ||
    code === "auth/user-disabled" ||
    code === "auth/user-not-found"
  ) {
    return true;
  }
  if (err instanceof Error) {
    return (
      err.message.includes("Decoding Firebase ID token failed") ||
      err.message.includes("Firebase ID token has")
    );
  }
  return false;
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return jsonError("Validation failed", 400, {
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
  }
  if (err instanceof SyntaxError) {
    return jsonError("Invalid JSON request body.", 400);
  }
  if (err instanceof FirebaseUnavailableError) {
    return jsonError(err.message, 503, {
      code: err.code,
      configurationRequired: [
        "NEXT_PUBLIC_FIREBASE_API_KEY",
        "NEXT_PUBLIC_FIREBASE_PROJECT_ID",
        "FIREBASE_SERVICE_ACCOUNT_JSON",
      ],
    });
  }
  if (isFirebaseAuthTokenError(err)) {
    const code = getFirebaseErrorCode(err);
    console.warn("[buildora:auth] Rejected invalid/expired token:", code ?? "invalid_token");
    return jsonError("Invalid or expired authentication token.", 401);
  }
  if (err instanceof Error) {
    if (err.message === "UNAUTHORIZED") {
      return jsonError("Authentication required", 401, { code: "UNAUTHORIZED" });
    }
    if (process.env.NODE_ENV === "production") {
      console.error("[buildora:api] Unhandled API error:", err.message);
      return jsonError("Internal server error", 500);
    }
    return jsonError(err.message, 500);
  }
  return jsonError("Internal server error", 500);
}
