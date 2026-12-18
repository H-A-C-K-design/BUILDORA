import { cookies } from "next/headers";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { isFirebaseAdminConfigured } from "@/lib/env";
import {
  ensureUserDocuments,
  type FirestoreProfile,
  type FirestoreUser,
} from "@/lib/db/firestore-store";

export const SESSION_COOKIE_NAME = "buildora_session";
const SESSION_DURATION_MS = 1000 * 60 * 60 * 24 * 5; // 5 days (Firebase max 14 days)

export interface SessionUser {
  id: string;
  email: string;
  role: "user" | "admin";
  fullName: string;
  avatarUrl: string | null;
  company: string | null;
  bio: string | null;
  preferredModel: string;
  creditsRemaining: number;
  creditsUsed: number;
}

export async function createSessionCookieFromIdToken(idToken: string): Promise<{
  sessionCookie: string;
  uid: string;
  email: string;
  name?: string;
  emailVerified: boolean;
}> {
  const adminAuth = getAdminAuth();
  const decoded = await adminAuth.verifyIdToken(idToken);
  const sessionCookie = await adminAuth.createSessionCookie(idToken, {
    expiresIn: SESSION_DURATION_MS,
  });

  return {
    sessionCookie,
    uid: decoded.uid,
    email: decoded.email || "",
    name: typeof decoded.name === "string" ? decoded.name : undefined,
    emailVerified: Boolean(decoded.email_verified),
  };
}

export async function setSessionCookie(sessionCookie: string): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, sessionCookie, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function getCurrentUser(): Promise<SessionUser | null> {
  if (!isFirebaseAdminConfigured()) return null;

  const store = await cookies();
  const cookieVal = store.get(SESSION_COOKIE_NAME)?.value;
  if (!cookieVal) return null;

  try {
    const adminAuth = getAdminAuth();
    const decoded = await adminAuth.verifySessionCookie(cookieVal, true);
    const uid = decoded.uid;
    const db = getAdminDb();

    let [userSnap, profileSnap] = await Promise.all([
      db.collection("users").doc(uid).get(),
      db.collection("profiles").doc(uid).get(),
    ]);

    if (!userSnap.exists || !profileSnap.exists) {
      await ensureUserDocuments({
        uid,
        email: decoded.email || "",
        fullName: typeof decoded.name === "string" ? decoded.name : undefined,
        emailVerified: Boolean(decoded.email_verified),
      });
      [userSnap, profileSnap] = await Promise.all([
        db.collection("users").doc(uid).get(),
        db.collection("profiles").doc(uid).get(),
      ]);
    }

    const user = userSnap.data() as Omit<FirestoreUser, "id"> | undefined;
    const profile = profileSnap.data() as Omit<FirestoreProfile, "id"> | undefined;
    if (!user) return null;

    return {
      id: uid,
      email: user.email || decoded.email || "",
      role: user.role || "user",
      fullName: profile?.full_name || user.email?.split("@")[0] || "Builder",
      avatarUrl: profile?.avatar_url ?? null,
      company: profile?.company ?? null,
      bio: profile?.bio ?? null,
      preferredModel: profile?.preferred_model || "gemini-4-hydrogen",
      creditsRemaining: user.credits_remaining ?? 1000,
      creditsUsed: user.credits_used ?? 0,
    };
  } catch {
    return null;
  }
}

export async function requireAuthenticatedUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) {
    throw new Error("UNAUTHORIZED");
  }
  return user;
}
