"use client";

import React from "react";
import {
  signInWithPopup,
  GoogleAuthProvider,
  GithubAuthProvider,
  type AuthProvider,
} from "firebase/auth";
import { Github } from "lucide-react";
import { getFirebaseClientAuth, isFirebaseClientReady } from "@/lib/firebase/client";

interface OAuthButtonsProps {
  mode: "signin" | "signup";
  loading: boolean;
  recaptchaToken?: string | null;
  requireRecaptcha?: boolean;
  onStart: () => void;
  onSuccess: () => void;
  onError: (msg: string) => void;
  onFinally: () => void;
}

function formatFirebaseAuthError(err: unknown, providerLabel: string): string {
  const raw = err instanceof Error ? err.message : String(err);
  if (raw.includes("auth/unauthorized-domain")) {
    return `${providerLabel} sign-in blocked: add "localhost" (without protocol or port) under Firebase Console → Authentication → Settings → Authorized domains.`;
  }
  if (raw.includes("auth/account-exists-with-different-credential")) {
    return `An account already exists with the same email using a different sign-in provider. Sign in with your original method first.`;
  }
  if (raw.includes("auth/operation-not-allowed")) {
    return `${providerLabel} provider is not enabled yet in Firebase Console → Authentication → Sign-in method.`;
  }
  if (raw.includes("auth/popup-closed-by-user")) {
    return `${providerLabel} sign-in popup was closed before completion.`;
  }
  return raw || `${providerLabel} authentication failed.`;
}

export default function OAuthButtons({
  mode,
  loading,
  recaptchaToken,
  requireRecaptcha = false,
  onStart,
  onSuccess,
  onError,
  onFinally,
}: OAuthButtonsProps) {
  const verb = mode === "signup" ? "Sign up" : "Continue";

  const handleProviderAuth = async (providerType: "google" | "github") => {
    if (requireRecaptcha && !recaptchaToken) {
      onError("Please complete the reCAPTCHA verification checkbox before signing in.");
      return;
    }
    onStart();
    const label = providerType === "google" ? "Google" : "GitHub";
    try {
      if (!isFirebaseClientReady()) {
        throw new Error(
          "Firebase Web SDK config is missing. Add NEXT_PUBLIC_FIREBASE_* keys to .env.local."
        );
      }

      const auth = getFirebaseClientAuth();
      let provider: AuthProvider;
      if (providerType === "google") {
        const gp = new GoogleAuthProvider();
        gp.setCustomParameters({ prompt: "select_account" });
        provider = gp;
      } else {
        const gh = new GithubAuthProvider();
        gh.addScope("read:user");
        gh.addScope("user:email");
        provider = gh;
      }

      const cred = await signInWithPopup(auth, provider);
      const idToken = await cred.user.getIdToken();

      let githubAccessToken: string | undefined;
      if (providerType === "github") {
        githubAccessToken =
          GithubAuthProvider.credentialFromResult(cred)?.accessToken || undefined;
      }

      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          fullName: cred.user.displayName || undefined,
          githubAccessToken,
          ...(recaptchaToken ? { recaptchaToken } : {}),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || `Failed to create session after ${label} sign-in.`);
      }
      onSuccess();
    } catch (err) {
      onError(formatFirebaseAuthError(err, label));
    } finally {
      onFinally();
    }
  };

  return (
    <div className="space-y-3">
      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#141414]/15" />
        <span className="mx-3 font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#5C5953]">
          OR OAUTH SIGN IN
        </span>
        <div className="flex-grow border-t border-[#141414]/15" />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          disabled={loading}
          onClick={() => void handleProviderAuth("google")}
          className="flex items-center justify-center gap-2.5 border border-[#141414]/25 bg-[#F6F4EF] hover:bg-[#141414] hover:text-[#EFECE6] disabled:opacity-50 py-3 px-4 font-mono-label text-[11px] tracking-[0.12em] uppercase transition-colors cursor-pointer"
        >
          <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
            <path
              fill="#EA4335"
              d="M12 10.2v3.9h5.5c-.2 1.2-1.5 3.6-5.5 3.6-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.7 3.1 14.6 2.2 12 2.2 6.6 2.2 2.2 6.6 2.2 12s4.4 9.8 9.8 9.8c5.7 0 9.4-4 9.4-9.6 0-.6-.1-1.1-.2-1.6H12z"
            />
          </svg>
          <span>{verb} with Google</span>
        </button>

        <button
          type="button"
          disabled={loading}
          onClick={() => void handleProviderAuth("github")}
          className="flex items-center justify-center gap-2.5 border border-[#141414]/25 bg-[#0D343E] text-[#EFECE6] hover:bg-[#141414] disabled:opacity-50 py-3 px-4 font-mono-label text-[11px] tracking-[0.12em] uppercase transition-colors cursor-pointer"
        >
          <Github className="w-4 h-4 shrink-0" />
          <span>{verb} with GitHub</span>
        </button>
      </div>
    </div>
  );
}
