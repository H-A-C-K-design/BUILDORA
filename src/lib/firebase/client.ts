"use client";

import { getApp, getApps, initializeApp, type FirebaseApp } from "firebase/app";
import { getAuth, type Auth } from "firebase/auth";
import { getFirestore, type Firestore } from "firebase/firestore";
import { getAnalytics, isSupported, type Analytics } from "firebase/analytics";

let analyticsInstance: Analytics | null = null;

export function getPublicFirebaseConfig() {
  return {
    apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY?.trim() || "",
    authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN?.trim() || "",
    projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID?.trim() || "",
    storageBucket: process.env.NEXT_PUBLIC_FIREBASE_STORAGE_BUCKET?.trim() || "",
    messagingSenderId: process.env.NEXT_PUBLIC_FIREBASE_MESSAGING_SENDER_ID?.trim() || "",
    appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID?.trim() || "",
    measurementId: process.env.NEXT_PUBLIC_FIREBASE_MEASUREMENT_ID?.trim() || "",
  };
}

export function isFirebaseClientReady(): boolean {
  const cfg = getPublicFirebaseConfig();
  return Boolean(cfg.apiKey && cfg.projectId);
}

export function getFirebaseClientApp(): FirebaseApp {
  const cfg = getPublicFirebaseConfig();
  if (!cfg.apiKey || !cfg.projectId) {
    throw new Error(
      "Firebase Web SDK config is missing. Set NEXT_PUBLIC_FIREBASE_API_KEY and NEXT_PUBLIC_FIREBASE_PROJECT_ID in .env.local."
    );
  }
  return getApps().length > 0 ? getApp() : initializeApp(cfg);
}

export function getFirebaseClientAuth(): Auth {
  return getAuth(getFirebaseClientApp());
}

export function getFirebaseClientDb(): Firestore {
  const app = getFirebaseClientApp();
  const dbId = process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim();
  return dbId && dbId !== "(default)" ? getFirestore(app, dbId) : getFirestore(app);
}

export async function initFirebaseAnalytics(): Promise<Analytics | null> {
  if (typeof window === "undefined" || !isFirebaseClientReady()) return null;
  const cfg = getPublicFirebaseConfig();
  if (!cfg.measurementId) return null;
  if (analyticsInstance) return analyticsInstance;
  const supported = await isSupported().catch(() => false);
  if (!supported) return null;
  analyticsInstance = getAnalytics(getFirebaseClientApp());
  return analyticsInstance;
}
