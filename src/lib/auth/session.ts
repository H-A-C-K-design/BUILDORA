import { cookies } from "next/headers";
import { getAdminAuth, getAdminDb } from "@/lib/firebase/admin";
import { isFirebaseAdminConfigured } from "@/lib/env";
import {
  ensureUserDocuments,
  syncUserCreditWindow,
  syncUserImageQuotaWindow,
  type FirestoreProfile,
  type FirestoreUser,
} from "@/lib/db/firestore-store";
import { getCreditPlan, type PlanId } from "@/lib/credits";
import { MAX_WINDOW_IMAGES } from "@/lib/image-quota";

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
  planId: PlanId;
  planName: string;
  planExpiresAt: string | null;
  creditsRemaining: number;
  creditsUsed: number;
  creditsResetAt: string;
  nextCreditResetAt: string | null;
  maxCredits: number;
  imagesRemaining: number;
  imagesUsed: number;
  imagesResetAt: string;
  nextImageResetAt: string | null;
  maxImages: number;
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
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: Math.floor(SESSION_DURATION_MS / 1000),
  });
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies();
  store.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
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

    const [quota, imageQuota] = await Promise.all([
      syncUserCreditWindow(uid, user),
      syncUserImageQuotaWindow(uid, user),
    ]);

    const plan = getCreditPlan(quota.planId);

    return {
      id: uid,
      email: user.email || decoded.email || "",
      role: user.role || "user",
      fullName: profile?.full_name || user.email?.split("@")[0] || "Builder",
      avatarUrl: profile?.avatar_url ?? null,
      company: profile?.company ?? null,
      bio: profile?.bio ?? null,
      preferredModel: profile?.preferred_model || "gemini-4-hydrogen",
      planId: plan.id,
      planName: plan.name,
      planExpiresAt: quota.planExpiresAt,
      creditsRemaining: quota.creditsRemaining,
      creditsUsed: user.credits_used ?? 0,
      creditsResetAt: quota.creditsResetAt,
      nextCreditResetAt: quota.nextResetAt,
      maxCredits: quota.maxCredits,
      imagesRemaining: imageQuota.imagesRemaining,
      imagesUsed: user.images_used ?? 0,
      imagesResetAt: imageQuota.imagesResetAt,
      nextImageResetAt: imageQuota.nextImageResetAt,
      maxImages: MAX_WINDOW_IMAGES,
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
