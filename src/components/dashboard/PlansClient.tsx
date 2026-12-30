"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Crown,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Smartphone,
  Sparkles,
  X,
  XCircle,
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

interface PaymentOrderItem {
  id: string;
  order_id: string;
  email: string;
  plan_id: Exclude<PlanId, "free">;
  amount_inr: number;
  amount_paise: number;
  provider: "phonepe-v2" | "phonepe" | "paytm" | "upi-qr";
  verification_mode: "psp_auto" | "manual_admin";
  status:
    | "awaiting_payment"
    | "pending_verification"
    | "verified"
    | "failed"
    | "rejected"
    | "expired";
  utr: string | null;
  provider_transaction_id: string | null;
  payment_url: string | null;
  upi_uri: string | null;
  rejection_reason: string | null;
  verified_by: string | null;
  verified_at: string | null;
  created_at: string;
  expires_at: string;
}

interface UpiGatewaySummary {
  mode: "psp_auto" | "qr_manual" | "unconfigured";
  provider: "phonepe-v2" | "phonepe" | "paytm" | "upi-qr" | null;
  environment: "sandbox" | "production";
  pspConfigured: boolean;
  qrConfigured: boolean;
  webhookConfigured: boolean;
  payeeVpa: string | null;
  payeeName: string | null;
  hasMerchantMcc: boolean;
}

interface PlansPayload {
  plans: CreditPlan[];
  currentPlan: CreditPlan;
  nextPlan: CreditPlan | null;
  isAdmin: boolean;
  credits: {
    planId: PlanId;
    planName: string;
    planExpiresAt: string | null;
    remaining: number;
    usedInWindow: number;
    maxCredits: number;
    exhausted: boolean;
    nextResetAt: string | null;
    resetWindowHours: number;
  };
  paymentGateway: UpiGatewaySummary;
  paymentGatewayConnected: boolean;
  paymentOrders: PaymentOrderItem[];
}

interface ActiveCheckoutSession {
  mode: "psp_auto" | "qr_manual";
  provider: string;
  order: PaymentOrderItem;
  paymentUrl?: string;
  qrImage?: string;
  upiUri?: string;
  payeeVpa?: string;
  payeeName?: string;
  intentLinks?: {
    generic: string;
    phonepe: string;
    gpay: string;
    gpayApp?: string;
    paytm: string;
    bhim: string;
    androidIntent: string;
  };
}

function statusBadgeClasses(status: PaymentOrderItem["status"]): string {
  if (status === "verified") return "bg-emerald-50 text-emerald-700 border border-emerald-200";
  if (status === "pending_verification") return "bg-amber-50 text-amber-800 border border-amber-200";
  if (status === "rejected" || status === "failed") return "bg-rose-50 text-rose-700 border border-rose-200";
  if (status === "expired") return "bg-gray-100 text-gray-600 border border-gray-200";
  return "bg-indigo-50 text-indigo-700 border border-indigo-200";
}

export default function PlansClient() {
  const [data, setData] = useState<PlansPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyPlan, setBusyPlan] = useState<PlanId | null>(null);
  const [phoneInput, setPhoneInput] = useState("");
  const [phonePromptPlan, setPhonePromptPlan] = useState<Exclude<PlanId, "free"> | null>(null);
  const [checkout, setCheckout] = useState<ActiveCheckoutSession | null>(null);
  const [utrInput, setUtrInput] = useState("");
  const [utrOrderId, setUtrOrderId] = useState<string | null>(null);
  const [submittingUtr, setSubmittingUtr] = useState(false);
  const [verifyingOrderId, setVerifyingOrderId] = useState<string | null>(null);
  const [copiedVpa, setCopiedVpa] = useState(false);

  const [adminOrders, setAdminOrders] = useState<PaymentOrderItem[]>([]);
  const [adminBusyOrderId, setAdminBusyOrderId] = useState<string | null>(null);
  const [rejectReasons, setRejectReasons] = useState<Record<string, string>>({});

  const refreshPlans = useCallback(async () => {
    try {
      const res = await fetch("/api/plans", { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to load plans");
      const payload = json as PlansPayload;
      setData(payload);
      if (payload.isAdmin) {
        const admRes = await fetch("/api/admin/payments", { cache: "no-store" });
        if (admRes.ok) {
          const admJson = (await admRes.json()) as { orders?: PaymentOrderItem[] };
          setAdminOrders(admJson.orders ?? []);
        }
      }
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
        if (!active) return;
        const payload = json as PlansPayload;
        setData(payload);
        if (payload.isAdmin) {
          fetch("/api/admin/payments", { cache: "no-store" })
            .then((r) => (r.ok ? r.json() : null))
            .then((adm) => {
              if (active && adm?.orders) setAdminOrders(adm.orders as PaymentOrderItem[]);
            })
            .catch(() => {});
        }
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : "Unable to load plans");
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    // When returning from a PSP gateway redirect, ALWAYS verify server-side
    const params = new URLSearchParams(window.location.search);
    const returnedOrderId = params.get("orderId");
    if (returnedOrderId) {
      fetch("/api/payments/upi/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: returnedOrderId }),
      })
        .then(async (r) => ({ ok: r.ok, json: await r.json() }))
        .then(({ ok, json }) => {
          if (!active) return;
          if (ok && json.verified) {
            setNotice(json.message || "Payment verified and plan activated.");
            window.dispatchEvent(new Event("buildora:credits-updated"));
          } else {
            setError(json.message || json.error || "Payment is not verified yet.");
          }
          void refreshPlans();
        })
        .catch(() => {});
    }

    return () => {
      active = false;
    };
  }, [refreshPlans]);

  const startUpiCheckout = async (
    planId: Exclude<PlanId, "free">,
    customerPhone?: string
  ) => {
    setBusyPlan(planId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/payments/upi/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId,
          ...(customerPhone?.trim() ? { customerPhone: customerPhone.trim() } : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Failed to start UPI payment");
      setPhonePromptPlan(null);
      setPhoneInput("");
      setCheckout(json as ActiveCheckoutSession);
      setUtrOrderId(json.order?.order_id ?? null);
      setUtrInput("");
      await refreshPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create payment order");
    } finally {
      setBusyPlan(null);
    }
  };

  const handlePlanButton = async (planId: PlanId) => {
    if (planId === "free") {
      setBusyPlan("free");
      setError(null);
      setNotice(null);
      try {
        const res = await fetch("/api/plans", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ planId: "free" }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Failed to switch plan");
        setNotice(json.message || "Switched back to Free plan.");
        window.dispatchEvent(new Event("buildora:credits-updated"));
        await refreshPlans();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Switch failed");
      } finally {
        setBusyPlan(null);
      }
      return;
    }

    const gw = data?.paymentGateway;
    if (gw?.mode === "psp_auto" && gw.provider && gw.provider !== "phonepe-v2") {
      setPhonePromptPlan(planId);
      return;
    }
    await startUpiCheckout(planId);
  };

  const handleSubmitUtr = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetOrderId = utrOrderId || checkout?.order.order_id;
    if (!targetOrderId || !utrInput.trim()) return;
    setSubmittingUtr(true);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/payments/upi/submit-utr", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId: targetOrderId, utr: utrInput.trim() }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Could not submit UTR");
      setNotice(
        json.message ||
          "UTR submitted. Premium remains locked until the payment receipt is verified."
      );
      setUtrInput("");
      setCheckout(null);
      setUtrOrderId(null);
      await refreshPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "UTR submission failed");
    } finally {
      setSubmittingUtr(false);
    }
  };

  const handleVerifyStatus = async (orderId: string) => {
    setVerifyingOrderId(orderId);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/payments/upi/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ orderId }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Verification failed");
      if (json.verified) {
        setNotice(json.message || "Payment verified and plan activated.");
        setCheckout(null);
        window.dispatchEvent(new Event("buildora:credits-updated"));
      } else {
        setNotice(json.message || "Payment not yet verified.");
      }
      await refreshPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Verification error");
    } finally {
      setVerifyingOrderId(null);
    }
  };

  const handleAdminAction = async (
    order: PaymentOrderItem,
    action: "approve" | "reject"
  ) => {
    setAdminBusyOrderId(order.order_id);
    setError(null);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId: order.order_id,
          action,
          ...(action === "approve" ? { verifiedAmountInr: order.amount_inr } : {}),
          ...(action === "reject" && rejectReasons[order.order_id]?.trim()
            ? { reason: rejectReasons[order.order_id].trim() }
            : {}),
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Admin action failed");
      setNotice(json.message || `Order ${action}d.`);
      window.dispatchEvent(new Event("buildora:credits-updated"));
      await refreshPlans();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Admin verification failed");
    } finally {
      setAdminBusyOrderId(null);
    }
  };

  const copyVpa = async (vpa: string) => {
    try {
      await navigator.clipboard.writeText(vpa);
      setCopiedVpa(true);
      setTimeout(() => setCopiedVpa(false), 1800);
    } catch {
      // ignore clipboard denial
    }
  };

  if (loading) {
    return (
      <div className="py-20 text-center text-xs font-medium text-[#6B7280] flex items-center justify-center gap-2">
        <Loader2 className="w-4 h-4 animate-spin" />
        Loading plans &amp; UPIPay gateway...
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
  const gw = data?.paymentGateway;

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
            / SUBSCRIPTION PLANS &amp; UPIPAY VERIFIED CHECKOUT
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold uppercase tracking-tight text-[#111827]">
            PLANS &amp; UPGRADE
          </h1>
          <p className="text-xs sm:text-sm text-[#6B7280] mt-1">
            Zero-commission UPI payments powered by UPIPay. Credits reset automatically every{" "}
            {CREDIT_RESET_HOURS} hours.
          </p>
        </div>

        <div className="rounded-2xl bg-white border border-[#E5E7EB] px-4 py-3 min-w-[240px] shadow-2xs space-y-2">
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
          {data?.credits.planExpiresAt && (
            <p className="text-[10px] text-[#6B7280]">
              Active until {new Date(data.credits.planExpiresAt).toLocaleDateString()}
            </p>
          )}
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
              onClick={() => void handlePlanButton(data.nextPlan!.id)}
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

      {/* Honest Gateway & Strict Verification Status Banner */}
      <div
        className={`rounded-2xl border p-4 text-xs flex items-start gap-2.5 ${
          gw?.mode === "psp_auto"
            ? "border-emerald-200 bg-emerald-50/70 text-emerald-950"
            : gw?.mode === "qr_manual"
            ? "border-amber-200 bg-amber-50/80 text-amber-950"
            : "border-rose-200 bg-rose-50 text-rose-900"
        }`}
      >
        {gw?.mode === "psp_auto" ? (
          <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
        ) : (
          <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
        )}
        <p className="leading-relaxed">
          {gw?.mode === "psp_auto" ? (
            <>
              <strong>UPIPay Automated Verification Active ({gw.provider}):</strong> Premium
              activates only after signed webhook + server-to-server status verification confirms
              the exact ₹300 or ₹500 amount.
            </>
          ) : gw?.mode === "qr_manual" ? (
            <>
              <strong>UPIPay QR + Strict UTR Verification Mode:</strong> Pay via QR or UPI app
              and submit your 12-digit UTR reference. Because raw UPI QR codes have no bank
              webhook, <strong>no user receives Pro or Studio until an admin verifies the
              payment receipt</strong>. (Add PhonePe PG v2 or Paytm Business merchant credentials
              to enable fully automated webhook verification.)
            </>
          ) : (
            <>
              <strong>UPI Gateway Not Configured:</strong> Configure{" "}
              <code>UPI_PAYEE_VPA</code> &amp; <code>UPI_PAYEE_NAME</code> or PhonePe/Paytm
              merchant credentials on the server to accept verified upgrades.
            </>
          )}
        </p>
      </div>

      {/* 3 Plan Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.map((plan) => {
          const Icon = planIcon(plan.id);
          const isCurrent = plan.id === currentPlanId;
          const isPopular = plan.id === "pro";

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
                    disabled={busyPlan !== null}
                    onClick={() => void handlePlanButton("free")}
                    className="w-full rounded-full border border-[#D1D5DB] hover:bg-[#111827] hover:text-white py-2.5 px-4 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50"
                  >
                    {busyPlan === "free" ? "Switching..." : "Switch to Free"}
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busyPlan !== null || !data?.paymentGatewayConnected}
                    onClick={() => void handlePlanButton(plan.id)}
                    className={`w-full rounded-full py-2.5 px-4 text-xs font-semibold transition-colors cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2 ${
                      isPopular
                        ? "bg-white text-[#111827] hover:bg-amber-300"
                        : "bg-[#111827] text-white hover:bg-[#1F2937]"
                    }`}
                  >
                    {busyPlan === plan.id && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    <span>
                      Pay {plan.priceLabel} via UPI
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Mobile Phone Prompt (only for PhonePe v1 / Paytm Business PSP checkout) */}
      {phonePromptPlan && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void startUpiCheckout(phonePromptPlan, phoneInput);
            }}
            className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl max-w-sm w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#6F0D10]">
                  UPIPay PSP Checkout
                </p>
                <h3 className="font-display text-2xl font-bold uppercase text-[#111827]">
                  Enter Mobile Number
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setPhonePromptPlan(null)}
                className="p-1.5 rounded-full hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="tel"
              required
              pattern="[6-9][0-9]{9}"
              maxLength={10}
              value={phoneInput}
              onChange={(e) => setPhoneInput(e.target.value.replace(/\D/g, "").slice(0, 10))}
              placeholder="10-digit Indian mobile number"
              className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2 text-xs focus:outline-none focus:border-[#111827]"
            />
            <button
              type="submit"
              disabled={busyPlan !== null}
              className="w-full rounded-full bg-[#111827] text-white py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {busyPlan ? "Connecting..." : "Continue to UPI Gateway"}
            </button>
          </form>
        </div>
      )}

      {/* UPIPay Checkout Modal (QR + Intent Links + UTR Submission OR PSP Link) */}
      {checkout && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl max-w-lg w-full p-6 space-y-4 my-auto">
            <div className="flex items-start justify-between gap-3 border-b border-[#F3F4F6] pb-3">
              <div>
                <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#6F0D10]">
                  UPIPay Verified Checkout
                </p>
                <h3 className="font-display text-2xl font-bold uppercase text-[#111827]">
                  {checkout.order.plan_id} · ₹{checkout.order.amount_inr}.00
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280] mt-0.5">
                  Order: {checkout.order.order_id}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCheckout(null)}
                className="p-1.5 rounded-full hover:bg-[#F3F4F6] cursor-pointer"
                aria-label="Close checkout"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {checkout.mode === "qr_manual" && checkout.qrImage ? (
              <div className="space-y-4">
                <div className="flex flex-col items-center gap-2.5 bg-[#FAFAFB] border border-[#E5E7EB] rounded-2xl p-4">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={checkout.qrImage}
                    alt={`UPI QR code to pay ₹${checkout.order.amount_inr}`}
                    width={220}
                    height={220}
                    className="rounded-xl border border-[#E5E7EB] bg-white p-1.5"
                  />
                  <div className="text-center space-y-1">
                    <p className="text-xs font-semibold text-[#111827]">
                      {checkout.payeeName}
                    </p>
                    {checkout.payeeVpa && (
                      <button
                        type="button"
                        onClick={() => void copyVpa(checkout.payeeVpa!)}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#E5E7EB] px-3 py-1 text-[11px] font-mono text-[#374151] hover:border-[#111827] cursor-pointer"
                      >
                        <span>{checkout.payeeVpa}</span>
                        {copiedVpa ? (
                          <Check className="w-3 h-3 text-emerald-600" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    )}
                    <p className="text-[11px] text-[#6B7280]">
                      Pay exact amount: <strong>₹{checkout.order.amount_inr}.00</strong>
                    </p>
                  </div>

                  {checkout.intentLinks && (
                    <div className="w-full pt-2 border-t border-[#E5E7EB] space-y-1.5">
                      <p className="text-[10px] font-medium text-[#6B7280] flex items-center justify-center gap-1">
                        <Smartphone className="w-3 h-3" />
                        Or open directly on mobile UPI app:
                      </p>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                        {[
                          { label: "PhonePe", href: checkout.intentLinks.phonepe },
                          { label: "GPay", href: checkout.intentLinks.gpayApp || checkout.intentLinks.gpay },
                          { label: "Paytm", href: checkout.intentLinks.paytm },
                          { label: "Any UPI", href: checkout.intentLinks.generic },
                        ].map((app) => (
                          <a
                            key={app.label}
                            href={app.href}
                            className="text-center rounded-full border border-[#D1D5DB] bg-white hover:bg-[#111827] hover:text-white py-1.5 px-2 text-[11px] font-medium transition-colors"
                          >
                            {app.label}
                          </a>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-[11px] text-amber-950 flex items-start gap-2">
                  <ShieldAlert className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
                  <span>
                    <strong>Verification Required:</strong> Premium will NOT activate until your
                    12-digit UPI UTR is verified against the bank/UPI receipt. Duplicate or fake
                    UTRs are rejected automatically.
                  </span>
                </div>

                <form onSubmit={handleSubmitUtr} className="space-y-2.5">
                  <label
                    htmlFor="utrRefInput"
                    className="block text-[11px] font-semibold text-[#111827]"
                  >
                    Step 2 — Enter 12-Digit UPI UTR / Reference No.
                  </label>
                  <input
                    id="utrRefInput"
                    type="text"
                    required
                    minLength={12}
                    maxLength={22}
                    value={utrInput}
                    onChange={(e) =>
                      setUtrInput(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())
                    }
                    placeholder="e.g. 436512345678"
                    className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2.5 text-xs font-mono tracking-wider focus:outline-none focus:border-[#111827]"
                  />
                  <button
                    type="submit"
                    disabled={submittingUtr || utrInput.length < 12}
                    className="w-full rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50 inline-flex items-center justify-center gap-2"
                  >
                    {submittingUtr && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    Submit UTR for Verification
                  </button>
                </form>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-xs text-[#4B5563] leading-relaxed">
                  Complete your ₹{checkout.order.amount_inr}.00 payment on{" "}
                  <strong>{checkout.provider}</strong>. After paying, click{" "}
                  <strong>Verify Payment Status</strong> below to confirm server-side.
                </p>
                {checkout.paymentUrl && (
                  <a
                    href={checkout.paymentUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="w-full rounded-full bg-[#111827] hover:bg-[#1F2937] text-white py-2.5 px-4 text-xs font-semibold inline-flex items-center justify-center gap-2"
                  >
                    <span>Open Secure UPI Gateway</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
                <button
                  type="button"
                  disabled={verifyingOrderId === checkout.order.order_id}
                  onClick={() => void handleVerifyStatus(checkout.order.order_id)}
                  className="w-full rounded-full border border-[#111827] py-2.5 text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${
                      verifyingOrderId === checkout.order.order_id ? "animate-spin" : ""
                    }`}
                  />
                  Verify Payment Status
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Standalone UTR Submission Dialog for existing awaiting_payment QR orders */}
      {utrOrderId && !checkout && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <form
            onSubmit={handleSubmitUtr}
            className="bg-white rounded-3xl border border-[#E5E7EB] shadow-2xl max-w-sm w-full p-6 space-y-4"
          >
            <div className="flex items-start justify-between">
              <div>
                <h3 className="font-display text-xl font-bold uppercase text-[#111827]">
                  Submit UPI UTR
                </h3>
                <p className="text-[11px] font-mono text-[#6B7280]">{utrOrderId}</p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setUtrOrderId(null);
                  setUtrInput("");
                }}
                className="p-1.5 rounded-full hover:bg-[#F3F4F6] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <input
              type="text"
              required
              minLength={12}
              maxLength={22}
              value={utrInput}
              onChange={(e) =>
                setUtrInput(e.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase())
              }
              placeholder="12-digit UPI UTR reference"
              className="w-full rounded-xl border border-[#D1D5DB] px-3 py-2 text-xs font-mono focus:outline-none focus:border-[#111827]"
            />
            <button
              type="submit"
              disabled={submittingUtr || utrInput.length < 12}
              className="w-full rounded-full bg-[#111827] text-white py-2.5 text-xs font-semibold cursor-pointer disabled:opacity-50"
            >
              {submittingUtr ? "Submitting..." : "Submit UTR for Verification"}
            </button>
          </form>
        </div>
      )}

      {/* User's Payment Orders History */}
      {data?.paymentOrders && data.paymentOrders.length > 0 && (
        <div className="rounded-3xl bg-white border border-[#E5E7EB] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#E5E7EB] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#111827]">Your Payment Orders</h2>
            <span className="text-[11px] text-[#6B7280]">
              {data.paymentOrders.length} order{data.paymentOrders.length === 1 ? "" : "s"}
            </span>
          </div>
          <div className="divide-y divide-[#F3F4F6] text-xs">
            {data.paymentOrders.map((order) => (
              <div
                key={order.order_id}
                className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <p className="font-semibold text-[#111827] uppercase">
                    {order.plan_id} · ₹{order.amount_inr}.00{" "}
                    <span className="text-[10px] font-mono font-normal text-[#6B7280]">
                      ({order.order_id})
                    </span>
                  </p>
                  <p className="text-[11px] text-[#6B7280]">
                    {order.provider} · {new Date(order.created_at).toLocaleString()}
                    {order.utr ? ` · UTR: ${order.utr}` : ""}
                    {order.rejection_reason ? ` · ${order.rejection_reason}` : ""}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {order.status === "awaiting_payment" &&
                    order.verification_mode === "manual_admin" && (
                      <button
                        type="button"
                        onClick={() => {
                          setUtrOrderId(order.order_id);
                          setUtrInput("");
                        }}
                        className="rounded-full border border-[#111827] px-3 py-1 text-[10px] font-semibold hover:bg-[#111827] hover:text-white cursor-pointer"
                      >
                        Submit UTR
                      </button>
                    )}
                  {order.status !== "verified" &&
                    order.verification_mode === "psp_auto" && (
                      <button
                        type="button"
                        disabled={verifyingOrderId === order.order_id}
                        onClick={() => void handleVerifyStatus(order.order_id)}
                        className="rounded-full border border-[#111827] px-3 py-1 text-[10px] font-semibold hover:bg-[#111827] hover:text-white cursor-pointer inline-flex items-center gap-1"
                      >
                        <RefreshCw
                          className={`w-3 h-3 ${
                            verifyingOrderId === order.order_id ? "animate-spin" : ""
                          }`}
                        />
                        Verify
                      </button>
                    )}
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClasses(
                      order.status
                    )}`}
                  >
                    {order.status.replace(/_/g, " ")}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Admin-Only Payment Verification Panel */}
      {data?.isAdmin && (
        <div className="rounded-3xl bg-white border border-[#111827]/20 overflow-hidden shadow-xs">
          <div className="px-5 py-4 bg-[#111827] text-white flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <h2 className="text-sm font-semibold">Admin Payment Verification Queue</h2>
            </div>
            <span className="text-[11px] text-white/70">
              {adminOrders.filter((o) => o.status === "pending_verification").length} pending
            </span>
          </div>
          {adminOrders.length === 0 ? (
            <p className="p-5 text-xs text-[#6B7280]">No payment orders yet.</p>
          ) : (
            <div className="divide-y divide-[#F3F4F6] text-xs">
              {adminOrders.map((order) => (
                <div
                  key={order.order_id}
                  className="p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <p className="font-semibold text-[#111827]">
                      {order.email} ·{" "}
                      <span className="uppercase">
                        {order.plan_id} (₹{order.amount_inr})
                      </span>
                    </p>
                    <p className="text-[11px] font-mono text-[#4B5563]">
                      Order: {order.order_id} · UTR: {order.utr || "—"}
                    </p>
                    <p className="text-[10px] text-[#6B7280]">
                      {order.provider} · {new Date(order.created_at).toLocaleString()}
                      {order.verified_by ? ` · Verified by ${order.verified_by}` : ""}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {order.status === "pending_verification" && order.utr ? (
                      <>
                        <input
                          type="text"
                          value={rejectReasons[order.order_id] ?? ""}
                          onChange={(e) =>
                            setRejectReasons((prev) => ({
                              ...prev,
                              [order.order_id]: e.target.value,
                            }))
                          }
                          placeholder="Reject reason (optional)"
                          className="rounded-lg border border-[#D1D5DB] px-2.5 py-1.5 text-[11px] w-44"
                        />
                        <button
                          type="button"
                          disabled={adminBusyOrderId === order.order_id}
                          onClick={() => void handleAdminAction(order, "approve")}
                          className="rounded-full bg-emerald-700 hover:bg-emerald-800 text-white px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Approve &amp; Activate
                        </button>
                        <button
                          type="button"
                          disabled={adminBusyOrderId === order.order_id}
                          onClick={() => void handleAdminAction(order, "reject")}
                          className="rounded-full bg-rose-700 hover:bg-rose-800 text-white px-3.5 py-1.5 text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1 disabled:opacity-50"
                        >
                          <XCircle className="w-3.5 h-3.5" />
                          Reject
                        </button>
                      </>
                    ) : (
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${statusBadgeClasses(
                          order.status
                        )}`}
                      >
                        {order.status.replace(/_/g, " ")}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
