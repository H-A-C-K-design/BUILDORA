"use client";

import React, { useState } from "react";
import Link from "next/link";
import { sendPasswordResetEmail } from "firebase/auth";
import { ArrowRight, CheckCircle2, AlertCircle } from "lucide-react";
import BuildoraLogo from "@/components/BuildoraLogo";
import { getFirebaseClientAuth, isFirebaseClientReady } from "@/lib/firebase/client";

export default function RecoverPage() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRequest = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!isFirebaseClientReady()) {
        throw new Error(
          "Firebase Web SDK config is missing in .env.local. Add NEXT_PUBLIC_FIREBASE_* keys first."
        );
      }
      const auth = getFirebaseClientAuth();
      await sendPasswordResetEmail(auth, email);
      setSent(true);
    } catch (err) {
      const code = (err as { code?: string })?.code ?? "";
      if (code === "auth/user-not-found") {
        // Avoid disclosing whether an email address is registered
        setSent(true);
        return;
      }
      setError(err instanceof Error ? err.message : "Failed to send reset email.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] flex items-center justify-center p-6">
      <div className="w-full max-w-md border border-[#141414]/15 bg-[#F6F4EF] p-8 space-y-6">
        <div className="flex items-center justify-between border-b border-[#141414]/10 pb-4">
          <Link href="/" className="font-wordmark text-sm tracking-[0.06em] inline-flex items-center gap-2">
            <BuildoraLogo size={28} priority />
            <span>BUILDORA</span>
          </Link>
          <span className="font-mono-label text-[10px] tracking-[0.16em] uppercase text-[#6F0D10]">
            FIREBASE RECOVERY
          </span>
        </div>

        {error && (
          <div className="p-3 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs text-[#6F0D10] flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {!sent ? (
          <form onSubmit={handleRequest} className="space-y-4">
            <h1 className="font-display text-3xl font-bold uppercase">
              RECOVER ACCOUNT
            </h1>
            <p className="text-xs text-[#5C5953]">
              Enter your registered email address and Firebase Authentication will dispatch a
              password reset link.
            </p>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="builder@company.com"
              className="w-full bg-white border border-[#141414]/20 px-4 py-3 text-sm focus:outline-none focus:border-[#6F0D10]"
            />
            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#6F0D10] text-[#EFECE6] py-3 px-5 font-mono-label text-xs tracking-[0.16em] uppercase flex items-center justify-between cursor-pointer"
            >
              <span>{loading ? "SENDING RESET EMAIL..." : "SEND RESET EMAIL"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        ) : (
          <div className="space-y-4 text-center py-4">
            <CheckCircle2 className="w-10 h-10 text-emerald-700 mx-auto" />
            <h2 className="font-display text-2xl font-bold uppercase">
              RESET EMAIL DISPATCHED
            </h2>
            <p className="text-xs text-[#5C5953]">
              Check {email} for the password reset instructions from Firebase Authentication.
            </p>
            <Link
              href="/login"
              className="inline-flex items-center gap-2 bg-[#6F0D10] text-[#EFECE6] px-6 py-3 font-mono-label text-xs tracking-[0.16em] uppercase"
            >
              RETURN TO SIGN IN
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
