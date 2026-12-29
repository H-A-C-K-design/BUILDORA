"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { signInWithEmailAndPassword } from "firebase/auth";
import { ArrowLeft, ArrowRight, AlertCircle, Lock, Mail } from "lucide-react";
import { getFirebaseClientAuth, isFirebaseClientReady } from "@/lib/firebase/client";
import { FourPointStar, Reveal } from "@/components/home/RevealPrimitives";
import BuildoraLogo from "@/components/BuildoraLogo";
import OAuthButtons from "@/components/auth/OAuthButtons";
import RecaptchaCheckbox from "@/components/auth/RecaptchaCheckbox";
import { markWelcomeIntroPending } from "@/components/dashboard/WelcomeIntroOverlay";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [recaptchaToken, setRecaptchaToken] = useState<string | null>(null);
  const [recaptchaReset, setRecaptchaReset] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [fbMissing, setFbMissing] = useState(false);
  const [fbQuotaExceeded, setFbQuotaExceeded] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    fetch("/api/health")
      .then((r) => r.json())
      .then((d) => {
        if (d?.status === "quota_exceeded" || d?.firebase?.quotaExceeded) {
          setFbQuotaExceeded(true);
          setFbMissing(false);
        } else if (!d?.env?.firebaseClientConfigured || !d?.firebase?.configured) {
          setFbMissing(true);
        } else if (!d?.firebase?.connected) {
          setFbMissing(true);
        }
      })
      .catch(() => {});
  }, []);

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recaptchaToken) {
      setError("Please complete the reCAPTCHA verification checkbox.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (!isFirebaseClientReady()) {
        throw new Error(
          "Firebase Web SDK config is missing. Add NEXT_PUBLIC_FIREBASE_* keys to .env.local."
        );
      }
      const auth = getFirebaseClientAuth();
      const cred = await signInWithEmailAndPassword(auth, email, password);
      const idToken = await cred.user.getIdToken();
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ idToken, recaptchaToken }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to establish studio session");
      }
      markWelcomeIntroPending();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setRecaptchaReset((n) => n + 1);
      setError(err instanceof Error ? err.message : "Failed to sign in.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-5 bg-[#0D343E] text-[#EFECE6] p-8 md:p-12 flex flex-col justify-between relative overflow-hidden">
        <div className="relative z-10 flex items-center justify-between">
          <Link href="/" className="font-wordmark text-base tracking-[0.08em] inline-flex items-center gap-2.5">
            <BuildoraLogo size={32} priority />
            <span>BUILDORA</span>
          </Link>
          <FourPointStar className="w-6 h-6" color="#EFECE6" />
        </div>

        <div className="relative z-10 my-10">
          <Reveal variant="iris-reveal" immediate>
            <div className="aspect-[16/10] w-full overflow-hidden border border-white/15 mb-8">
              <img
                src="/images/hero-sculpture.jpg"
                alt="Buildora AI Studio"
                className="w-full h-full object-cover"
              />
            </div>
          </Reveal>
          <p className="font-mono-label text-[11px] tracking-[0.18em] uppercase text-white/70 mb-2">
            / FIREBASE AUTH · GOOGLE · GITHUB · EMAIL
          </p>
          <h1 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
            ENGINEER FULL-STACK APPS IN REAL TIME.
          </h1>
        </div>

        <p className="relative z-10 font-mono-label text-[10px] tracking-[0.16em] uppercase text-white/60">
          CLOUD FIRESTORE · GEMINI 4 · MONACO · SECURITY CENTER
        </p>
      </div>

      <div className="lg:col-span-7 flex items-center justify-center p-6 md:p-14">
        <div className="w-full max-w-md space-y-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 border border-[#141414]/20 bg-[#F6F4EF] hover:bg-[#141414] hover:text-[#EFECE6] px-3.5 py-2 font-mono-label text-[10px] tracking-[0.16em] uppercase text-[#141414] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back to Homepage</span>
          </Link>

          <div>
            <p className="font-mono-label text-[11px] tracking-[0.18em] uppercase text-[#6F0D10] mb-2">
              / SIGN IN
            </p>
            <h2 className="font-display text-4xl font-bold uppercase tracking-tight">
              ACCESS DASHBOARD
            </h2>
          </div>

          {fbQuotaExceeded && (
            <div className="p-4 border border-amber-700 bg-amber-50 text-xs space-y-1.5">
              <p className="font-mono-label uppercase font-semibold text-amber-900 flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Firestore Daily Quota Reached
              </p>
              <p className="text-amber-900/90 leading-relaxed">
                Your Firebase configuration is valid, but the free daily Cloud Firestore read quota
                has been used up for today. Access resumes automatically after the daily reset or
                immediately once Blaze billing is enabled in Firebase Console.
              </p>
            </div>
          )}

          {fbMissing && !fbQuotaExceeded && (
            <div className="p-4 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs space-y-1.5">
              <p className="font-mono-label uppercase font-semibold text-[#6F0D10] flex items-center gap-2">
                <AlertCircle className="w-4 h-4" />
                Firebase Configuration Required
              </p>
              <p className="text-[#4A4843]">
                Set <code className="font-mono bg-white/70 px-1">NEXT_PUBLIC_FIREBASE_*</code> and{" "}
                <code className="font-mono bg-white/70 px-1">FIREBASE_SERVICE_ACCOUNT_JSON</code> in{" "}
                <code className="font-mono bg-white/70 px-1">.env.local</code>, then restart.
              </p>
            </div>
          )}

          {error && (
            <div className="p-3.5 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs text-[#6F0D10] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleEmailLogin} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block font-mono-label text-[11px] tracking-[0.14em] uppercase">
                Email Address
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 absolute left-3.5 top-3.5 text-[#76726A]" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="builder@company.com"
                  className="w-full bg-[#F6F4EF] border border-[#141414]/20 pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#6F0D10]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label className="block font-mono-label text-[11px] tracking-[0.14em] uppercase">
                  Password
                </label>
                <Link
                  href="/recover"
                  className="font-mono-label text-[10px] tracking-[0.12em] uppercase text-[#6F0D10] hover:underline"
                >
                  Forgot Password?
                </Link>
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-[#76726A]" />
                <input
                  type="password"
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="w-full bg-[#F6F4EF] border border-[#141414]/20 pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#6F0D10]"
                />
              </div>
            </div>

            <RecaptchaCheckbox
              onVerify={setRecaptchaToken}
              resetSignal={recaptchaReset}
            />

            <button
              type="submit"
              disabled={loading || !recaptchaToken}
              className="w-full bg-[#6F0D10] hover:bg-[#891115] disabled:opacity-50 text-[#EFECE6] py-3.5 px-6 font-mono-label text-xs tracking-[0.18em] uppercase flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>{loading ? "VERIFYING FIREBASE..." : "ENTER STUDIO"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <OAuthButtons
            mode="signin"
            loading={loading}
            recaptchaToken={recaptchaToken}
            requireRecaptcha
            onStart={() => {
              setError(null);
              setLoading(true);
            }}
            onSuccess={() => {
              markWelcomeIntroPending();
              router.push("/dashboard");
              router.refresh();
            }}
            onError={(msg) => {
              setRecaptchaReset((n) => n + 1);
              setError(msg);
            }}
            onFinally={() => setLoading(false)}
          />

          <div className="pt-4 border-t border-[#141414]/15 flex items-center justify-between text-xs">
            <span className="text-[#5C5953]">New to Buildora AI?</span>
            <Link
              href="/register"
              className="font-mono-label uppercase tracking-[0.14em] text-[#141414] font-semibold hover:text-[#6F0D10]"
            >
              Create Account →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
