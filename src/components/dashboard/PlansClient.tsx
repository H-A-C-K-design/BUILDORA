"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Crown,
  Loader2,
  ShieldAlert,
  Sparkles,
  Zap,
} from "lucide-react";
import {
  CREDIT_PLANS,
  CREDIT_RESET_HOURS,
  formatCreditExhaustedMessage,
  formatResetCountdown,
  type CreditPlan,
  type PlanId,
} from "@/lib/credits";

interface UpgradeRequestItem {
  id: string;
  current_plan_id: PlanId;
  requested_plan_id: Exclude<PlanId, "free">;
  amount_inr: number;
  status: "pending_payment" | "approved" | "rejected";
  payment_reference: string | null;
  created_at: string;
}

interface PlansPayload {
  plans: CreditPlan[];
  currentPlan: CreditPlan;
  nextPlan: CreditPlan | null;
  credits: {
    planId: PlanId;
    planName: string;
    remaining: number;
    usedInWindow: number;
    maxCredits: number;
    exhausted: boolean;
    nextResetAt: string | null;
    resetWindowHours: number;
  };
  paymentGatewayConnected: boolean;
  upgradeRequests: UpgradeRequestItem[];
}

export default function PlansClient() {
  const [data, setData] = useState<PlansPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [submittingPlan, setSubmittingPlan] = useState<PlanId | null>(null);
  const [paymentReference, setPaymentReference] = useState("");
  const [selectedPaidPlan, setSelectedPaidPlan] = useState<Exclude<PlanId, "free"> | null>(null);

  const loadPlans = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/plans", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load plans");
      setData(json as PlansPayload);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load plans");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch("/api/plans", { cache: "no-store" })
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to load plans");
        if (active) setData(json as PlansPayload);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load plans");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handlePlanAction = async (
    targetPlanId: PlanId,
    refNote?: string
  ) => {
    setSubmittingPlan(targetPlanId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: targetPlanId,
          ...(refNote?.trim() ? { paymentReference: refNote.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Plan request failed");
      setNotice(json.message || "Plan updated.");
      setSelectedPaidPlan(null);
      setPaymentReference("");
      window.dispatchEvent(new Event("buildora:credits-updated"));
      await loadPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to submit request");
    } finally {
      setSubmittingPlan(null);
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-xs font-medium text-[#6B7280] flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading plans &amp; credit allowance...
      </div>
    );
  }

  const plans = data?.plans?.length ? data.plans : [...CREDIT_PLANS];
  const currentPlanId = data?.credits.planId ?? "free";
  const currentPlanName = data?.credits.planName ?? "Free";
  const maxCredits = data?.credits.maxCredits ?? 8;
  const remaining = data?.credits.remaining ?? maxCredits;
  const usedInWindow = data?.credits.usedInWindow ?? Math.max(0, maxCredits - remaining);
  const exhausted = remaining <= 0;
  const nextResetAt = data?.credits.nextResetAt ?? null;
  const countdown = formatResetCountdown(nextResetAt);
  const usagePercent = Math.min(100, Math.round((usedInWindow / Math.max(1, maxCredits)) * 100));

  const exhaustedBannerText = exhausted
    ? formatCreditExhaustedMessage({
        planId: currentPlanId,
        creditsUsed: usedInWindow,
        maxCredits,
        nextResetAt,
      })
    : null;

  const planIcon = (id: PlanId) => {
    if (id === "studio") return Crown;
    if (id === "pro") return Zap;
    return Sparkles;
  };

  return (
    <div className="max-w-6xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E7EB] pb-5">
        <div>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 text-[11px] font-medium text-[#6B7280] hover:text-[#111827] mb-2"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to Dashboard
          </Link>
          <p className="font-mono-label text-[10px] tracking-[0.18em] uppercase text-[#6F0D10]">
            / SUBSCRIPTION PLANS &amp; CREDIT QUOTA
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#111827]">
            PLANS &amp; UPGRADE
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
            All plans automatically reset credits every {CREDIT_RESET_HOURS} hours.
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E7EB] px-4 py-3 min-w-[230px] shadow-2xs space-y-2">
          <div className="flex items-center justify-between gap-3">
            <span className="text-[11px] font-medium text-[#6B7280]">Current Plan</span>
            <span className="rounded-full bg-[#111827] text-white px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider">
              {currentPlanName}
            </span>
          </div>
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-display text-2xl font-bold text-[#111827]">
              {usedInWindow}/{maxCredits}
            </span>
            <span className="text-[11px] text-[#6B7280]">credits used</span>
          </div>
          <div className="h-2 w-full rounded-full bg-[#F3F4F6] overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                exhausted ? "bg-rose-600" : usagePercent >= 75 ? "bg-amber-500" : "bg-emerald-600"
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
          <div className="flex items-center gap-1.5 text-[11px] text-[#6B7280]">
            <Clock className="w-3.5 h-3.5 shrink-0" />
            <span>
              {countdown
                ? `Resets to ${maxCredits} in ${countdown}`
                : `Resets every ${CREDIT_RESET_HOURS} hours`}
            </span>
          </div>
        </div>
      </div>

      {/* Credit Exhaustion Upgrade Alert */}
      {exhausted && exhaustedBannerText && (
        <div
          role="alert"
          className="rounded-2xl border border-rose-300 bg-rose-50 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-rose-950"
        >
          <div className="flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <p className="text-sm font-semibold">
                Credit Limit Reached ({usedInWindow}/{maxCredits} Completed)
              </p>
              <p className="text-xs leading-relaxed text-rose-900/90">
                {exhaustedBannerText}
              </p>
            </div>
          </div>
          {data?.nextPlan && (
            <button
              type="button"
              onClick={() => setSelectedPaidPlan(data.nextPlan!.id as Exclude<PlanId, "free">)}
              className="shrink-0 rounded-full bg-rose-700 hover:bg-rose-800 text-white px-4 py-2 text-xs font-semibold cursor-pointer transition-colors"
            >
              Upgrade to {data.nextPlan.name} ({data.nextPlan.priceLabel}/mo)
            </button>
          )}
        </div>
      )}

      {notice && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900 flex items-start gap-2.5">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
          <span>{notice}</span>
        </div>
      )}

      {error && (
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800 flex items-start gap-2.5">
          <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Honest Payment Gateway Status Notice */}
      {!data?.paymentGatewayConnected && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-950 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            <strong>Manual Verification Mode:</strong> Automated checkout (Razorpay / Stripe) is
            not connected on this deployment yet. Submitting a paid upgrade logs your request in
            Cloud Firestore so your plan ({`₹300/month` } or {`₹500/month`}) can be activated after
            payment verification.
          </p>
        </div>
      )}

      {/* 3 Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((plan) => {
          const Icon = planIcon(plan.id);
          const isCurrent = plan.id === currentPlanId;
          const isPopular = plan.id === "pro";
          const hasPending = data?.upgradeRequests?.some(
            (r) => r.status === "pending_payment" && r.requested_plan_id === plan.id
          );

          return (
            <div
              key={plan.id}
              className={`rounded-3xl p-6 flex flex-col justify-between transition-all ${
                isPopular
                  ? "bg-[#111827] text-white border border-[#111827] shadow-xl"
                  : "bg-white text-[#111827] border border-[#E5E7EB] shadow-[0_2px_12px_rgba(0,0,0,0.03)]"
              }`}
            >
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-2">
                  <div
                    className={`w-10 h-10 rounded-2xl flex items-center justify-center ${
                      isPopular
                        ? "bg-white/10 text-amber-300"
                        : plan.id === "studio"
                        ? "bg-indigo-50 text-indigo-700"
                        : "bg-[#F3F4F6] text-[#111827]"
                    }`}
                  >
                    <Icon className="w-5 h-5" />
                  </div>
                  <div className="flex items-center gap-1.5">
                    {plan.badge && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          isPopular
                            ? "bg-amber-400 text-[#111827]"
                            : "bg-indigo-600 text-white"
                        }`}
                      >
                        {plan.badge}
                      </span>
                    )}
                    {isCurrent && (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                          isPopular
                            ? "bg-emerald-500/20 text-emerald-300 border border-emerald-400/30"
                            : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                        }`}
                      >
                        Active
                      </span>
                    )}
                  </div>
                </div>

                <div>
                  <h2 className="font-display text-2xl font-bold uppercase">{plan.name}</h2>
                  <p
                    className={`text-xs mt-1 leading-relaxed ${
                      isPopular ? "text-white/70" : "text-[#6B7280]"
                    }`}
                  >
                    {plan.description}
                  </p>
                </div>

                <div className="flex items-baseline gap-1.5">
                  <span className="font-display text-4xl font-bold tracking-tight">
                    {plan.priceLabel}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      isPopular ? "text-white/60" : "text-[#6B7280]"
                    }`}
                  >
                    {plan.billingCycle}
                  </span>
                </div>

                <div
                  className={`rounded-2xl px-4 py-3 text-xs font-semibold flex items-center justify-between ${
                    isPopular
                      ? "bg-white/10 text-white"
                      : "bg-[#F9FAFB] border border-[#E5E7EB] text-[#111827]"
                  }`}
                >
                  <span>Credits per cycle</span>
                  <span className="font-mono text-sm">
                    {plan.maxCredits} / {CREDIT_RESET_HOURS}h
                  </span>
                </div>

                <ul className="space-y-2.5">
                  {plan.features.map((feat) => (
                    <li key={feat} className="flex items-start gap-2 text-xs">
                      <Check
                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                          isPopular ? "text-emerald-400" : "text-emerald-600"
                        }`}
                      />
                      <span className={isPopular ? "text-white/85" : "text-[#374151]"}>
                        {feat}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="pt-6">
                {isCurrent ? (
                  <button
                    type="button"
                    disabled
                    className={`w-full rounded-full py-2.5 px-4 text-xs font-semibold ${
                      isPopular
                        ? "bg-white/15 text-white/70"
                        : "bg-[#F3F4F6] text-[#6B7280]"
                    }`}
                  >
                    Current Plan ({usedInWindow}/{maxCredits} used)
                  </button>
                ) : plan.id === "free" ? (
                  <button
                    type="button"
                    disabled={submittingPlan !== null}
                    onClick={() => void handlePlanAction("free")}
                    className="w-full rounded-full border border-[#D1D5DB] hover:bg-[#111827] hover:text-white py-2.5 px-4 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {submittingPlan === "free" ? "Switching..." : "Switch to Free"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={submittingPlan !== null}
                    onClick={() =>
                      setSelectedPaidPlan(plan.id as Exclude<PlanId, "free">)
                    }
                    className={`w-full rounded-full py-2.5 px-4 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 ${
                      isPopular
                        ? "bg-white text-[#111827] hover:bg-amber-300"
                        : "bg-[#111827] text-white hover:bg-[#1F2937]"
                    }`}
                  >
                    {hasPending
                      ? `Pending Verification · Update Note`
                      : `Request ${plan.name} (${plan.priceLabel}/mo)`}
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Inline Upgrade Request Modal / Panel */}
      {selectedPaidPlan && (
        <div className="fixed inset-0 z-50 bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl max-w-md w-full p-6 space-y-4">
            {(() => {
              const target = plans.find((p) => p.id === selectedPaidPlan);
              if (!target) return null;
              return (
                <>
                  <div className="space-y-1">
                    <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#6F0D10]">
                      Upgrade Request
                    </p>
                    <h3 className="font-display text-2xl font-bold uppercase text-[#111827]">
                      {target.name} · {target.priceLabel}/month
                    </h3>
                    <p className="text-xs text-[#6B7280] leading-relaxed">
                      Includes <strong>{target.maxCredits} credits</strong> resetting every{" "}
                      <strong>{CREDIT_RESET_HOURS} hours</strong>. Your request will be saved as{" "}
                      <code>pending_payment</code> until verified.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <label
                      htmlFor="paymentRefInput"
                      className="block text-[11px] font-medium text-[#374151]"
                    >
                      UPI / Transaction Reference (optional)
                    </label>
                    <input
                      id="paymentRefInput"
                      type="text"
                      maxLength={120}
                      value={paymentReference}
                      onChange={(e) => setPaymentReference(e.target.value)}
                      placeholder="e.g. UPI ref or billing note"
                      className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2 text-xs focus:outline-none focus:border-[#111827]"
                    />
                  </div>

                  <div className="flex items-center justify-end gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedPaidPlan(null);
                        setPaymentReference("");
                      }}
                      className="rounded-full border border-[#E5E7EB] px-4 py-2 text-xs font-medium text-[#374151] hover:bg-[#F3F4F6] cursor-pointer"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={submittingPlan !== null}
                      onClick={() => void handlePlanAction(target.id, paymentReference)}
                      className="rounded-full bg-[#111827] hover:bg-[#1F2937] text-white px-5 py-2 text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center gap-1.5"
                    >
                      {submittingPlan === target.id && (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      )}
                      Submit Upgrade Request
                    </button>
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}

      {/* Upgrade Request History */}
      {data?.upgradeRequests && data.upgradeRequests.length > 0 && (
        <div className="rounded-3xl bg-white border border-[#E5E7EB] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Your Upgrade Requests</h2>
            <span className="text-[11px] text-[#6B7280]">
              {data.upgradeRequests.length} request{data.upgradeRequests.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="divide-y divide-[#F3F4F6] text-xs">
            {data.upgradeRequests.map((req) => (
              <div
                key={req.id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-2"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#111827] uppercase">
                    {req.requested_plan_id} · ₹{req.amount_inr}/month
                  </p>
                  <p className="text-[11px] text-[#6B7280]">
                    Requested {new Date(req.created_at).toLocaleString()}
                    {req.payment_reference ? ` · Ref: ${req.payment_reference}` : ""}
                  </p>
                </div>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                    req.status === "approved"
                      ? "bg-emerald-50 text-emerald-700"
                      : req.status === "rejected"
                      ? "bg-rose-50 text-rose-700"
                      : "bg-amber-50 text-amber-800 border border-amber-200"
                  }`}
                >
                  {req.status.replace("_", " ")}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
