import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { FirebaseUnavailableError } from "@/lib/firebase/admin";

export function jsonOk<T>(data: T, status = 200) {
  return NextResponse.json(data, { status });
}

export function jsonError(message: string, status = 400, extra?: Record<string, unknown>) {
  return NextResponse.json(
    {
      error: message,
      ...extra,
    },
    { status }
  );
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    return jsonError("Validation failed", 400, {
      issues: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),
    });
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
