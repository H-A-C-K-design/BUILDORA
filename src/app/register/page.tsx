"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createUserWithEmailAndPassword, updateProfile } from "firebase/auth";
import { ArrowLeft, ArrowRight, AlertCircle, Building2, Lock, Mail, User } from "lucide-react";
import { getFirebaseClientAuth, isFirebaseClientReady } from "@/lib/firebase/client";
import { FourPointStar, Reveal } from "@/components/home/RevealPrimitives";
import BuildoraLogo from "@/components/BuildoraLogo";
import OAuthButtons from "@/components/auth/OAuthButtons";
import { markWelcomeIntroPending } from "@/components/dashboard/WelcomeIntroOverlay";

export default function RegisterPage() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [company, setCompany] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      if (!isFirebaseClientReady()) {
        throw new Error(
          "Firebase Web SDK config is missing. Set NEXT_PUBLIC_FIREBASE_* keys in .env.local."
        );
      }
      const auth = getFirebaseClientAuth();
      const cred = await createUserWithEmailAndPassword(auth, email, password);
      if (fullName.trim()) {
        await updateProfile(cred.user, { displayName: fullName.trim() });
      }
      const idToken = await cred.user.getIdToken();
      const res = await fetch("/api/auth/session", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          idToken,
          fullName: fullName.trim(),
          company,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Failed to initialize Firestore account");
      }
      markWelcomeIntroPending();
      router.push("/dashboard");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Registration failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#EFECE6] text-[#141414] grid grid-cols-1 lg:grid-cols-12">
      <div className="lg:col-span-5 bg-[#0D343E] text-[#EFECE6] p-8 md:p-12 flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <Link href="/" className="font-wordmark text-base tracking-[0.08em] inline-flex items-center gap-2.5">
            <BuildoraLogo size={32} priority />
            <span>BUILDORA</span>
          </Link>
          <FourPointStar className="w-6 h-6" color="#EFECE6" />
        </div>

        <div className="my-10 space-y-6">
          <Reveal variant="iris-reveal" immediate>
            <div className="aspect-[4/3] w-full overflow-hidden border border-white/15">
              <img
                src="/images/about-macro.jpg"
                alt="Buildora Architectural Form"
                className="w-full h-full object-cover"
              />
            </div>
          </Reveal>
          <div>
            <p className="font-mono-label text-[11px] tracking-[0.18em] uppercase text-white/70 mb-2">
              / NEW BUILDER ONBOARDING
            </p>
            <h1 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
              BUILD, AUDIT &amp; SHIP FULL-STACK SOFTWARE.
            </h1>
          </div>
        </div>

        <p className="font-mono-label text-[10px] tracking-[0.16em] uppercase text-white/60">
          GOOGLE · GITHUB · EMAIL AUTH · CLOUD FIRESTORE · 1,000 INITIAL CREDITS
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
              / CREATE ACCOUNT
            </p>
            <h2 className="font-display text-4xl font-bold uppercase tracking-tight">
              REGISTER STUDIO
            </h2>
          </div>

          {error && (
            <div className="p-3.5 border border-[#6F0D10] bg-[#6F0D10]/10 text-xs text-[#6F0D10] flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <label className="block font-mono-label text-[11px] tracking-[0.14em] uppercase">
                Full Name
              </label>
              <div className="relative">
                <User className="w-4 h-4 absolute left-3.5 top-3.5 text-[#76726A]" />
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Alex Mercer"
                  className="w-full bg-[#F6F4EF] border border-[#141414]/20 pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#6F0D10]"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label className="block font-mono-label text-[11px] tracking-[0.14em] uppercase">
                Organization / Studio (Optional)
              </label>
              <div className="relative">
                <Building2 className="w-4 h-4 absolute left-3.5 top-3.5 text-[#76726A]" />
                <input
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Buildora Labs"
                  className="w-full bg-[#F6F4EF] border border-[#141414]/20 pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#6F0D10]"
                />
              </div>
            </div>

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
              <label className="block font-mono-label text-[11px] tracking-[0.14em] uppercase">
                Password (8+ Characters)
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 absolute left-3.5 top-3.5 text-[#76726A]" />
                <input
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Create strong password"
                  className="w-full bg-[#F6F4EF] border border-[#141414]/20 pl-10 pr-4 py-3 text-sm focus:outline-none focus:border-[#6F0D10]"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full bg-[#6F0D10] hover:bg-[#891115] disabled:opacity-50 text-[#EFECE6] py-3.5 px-6 font-mono-label text-xs tracking-[0.18em] uppercase flex items-center justify-between transition-colors cursor-pointer"
            >
              <span>{loading ? "CREATING WORKSPACE..." : "CREATE BUILDORA ACCOUNT"}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>

          <OAuthButtons
            mode="signup"
            loading={loading}
            onStart={() => {
              setError(null);
              setLoading(true);
            }}
            onSuccess={() => {
              markWelcomeIntroPending();
              router.push("/dashboard");
              router.refresh();
            }}
            onError={(msg) => setError(msg)}
            onFinally={() => setLoading(false)}
          />

          <div className="pt-4 border-t border-[#141414]/15 flex items-center justify-between text-xs">
            <span className="text-[#5C5953]">Already registered?</span>
            <Link
              href="/login"
              className="font-mono-label uppercase tracking-[0.14em] text-[#141414] font-semibold hover:text-[#6F0D10]"
            >
              Sign In →
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}
