export type PlanId = "free" | "pro" | "studio";

export interface CreditPlan {
  id: PlanId;
  name: string;
  priceInr: number;
  priceLabel: string;
  billingCycle: string;
  maxCredits: number;
  badge?: string;
  description: string;
  features: string[];
}

export const CREDIT_RESET_HOURS = 12;
export const CREDIT_RESET_WINDOW_MS = CREDIT_RESET_HOURS * 60 * 60 * 1000; // 12 hours
export const MAX_WINDOW_CREDITS = 8;

export const CREDIT_PLANS: readonly CreditPlan[] = [
  {
    id: "free",
    name: "Free",
    priceInr: 0,
    priceLabel: "₹0",
    billingCycle: "/month",
    maxCredits: 8,
    description: "Start building full-stack websites with 8 credits every 12 hours.",
    features: [
      "8 AI generation credits per 12-hour cycle",
      "Automatic credit reset every 12 hours",
      "Access to 500 Motion Templates & Animations",
      "Live preview bundler & localhost runner",
      "Static security checks on every project",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    priceInr: 300,
    priceLabel: "₹300",
    billingCycle: "/month",
    maxCredits: 20,
    badge: "Popular",
    description: "Built for daily builders needing 20 credits per 12-hour cycle.",
    features: [
      "20 AI generation credits per 12-hour cycle",
      "Up to 40 credits every 24 hours (12h reset)",
      "Priority AI Architect planning & modifications",
      "Full 500 Motion Templates & component imports",
      "Automated code repair & AI security reviews",
    ],
  },
  {
    id: "studio",
    name: "Studio",
    priceInr: 500,
    priceLabel: "₹500",
    billingCycle: "/month",
    maxCredits: 30,
    badge: "Max Power",
    description: "Maximum capacity with 30 credits every 12 hours for rapid launches.",
    features: [
      "30 AI generation credits per 12-hour cycle",
      "Up to 60 credits every 24 hours (12h reset)",
      "Ideal for multi-page SaaS & client projects",
      "Full 500 Motion Templates & component imports",
      "Priority support & full project export tools",
    ],
  },
] as const;

const PLAN_MAP = new Map<PlanId, CreditPlan>(CREDIT_PLANS.map((plan) => [plan.id, plan]));

export function normalizePlanId(value?: string | null): PlanId {
  if (value === "pro" || value === "studio" || value === "free") {
    return value;
  }
  return "free";
}

export function getCreditPlan(planId?: string | null): CreditPlan {
  return PLAN_MAP.get(normalizePlanId(planId)) ?? CREDIT_PLANS[0];
}

export function getPlanCredits(planId?: string | null): number {
  return getCreditPlan(planId).maxCredits;
}

export function getNextUpgradePlan(planId?: string | null): CreditPlan | null {
  const normalized = normalizePlanId(planId);
  if (normalized === "free") return PLAN_MAP.get("pro") ?? null;
  if (normalized === "pro") return PLAN_MAP.get("studio") ?? null;
  return null;
}

function normalizeMaxCredits(maxCredits?: number | null): number {
  if (typeof maxCredits !== "number" || !Number.isFinite(maxCredits) || maxCredits < 1) {
    return MAX_WINDOW_CREDITS;
  }
  return Math.floor(maxCredits);
}

export interface CreditWindowState {
  creditsRemaining: number;
  creditsResetAt: string;
  nextResetAt: string | null;
  changed: boolean;
}

export interface CreditDeductionResult {
  actualDeducted: number;
  creditsRemaining: number;
  creditsResetAt: string;
  nextResetAt: string | null;
}

export function evaluateCreditWindow(opts: {
  creditsRemaining?: number | null;
  creditsResetAt?: string | null;
  maxCredits?: number | null;
  nowMs?: number;
}): CreditWindowState {
  const maxCredits = normalizeMaxCredits(opts.maxCredits);
  const nowMs = opts.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const rawCredits = opts.creditsRemaining;

  if (typeof rawCredits !== "number" || !Number.isFinite(rawCredits)) {
    return {
      creditsRemaining: maxCredits,
      creditsResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  // Clamp/migrate legacy or downgraded balances down to the active plan's credit limit
  if (rawCredits > maxCredits) {
    return {
      creditsRemaining: maxCredits,
      creditsResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  const clamped = Math.max(0, Math.min(maxCredits, Math.floor(rawCredits)));
  const resetMs = opts.creditsResetAt ? Date.parse(opts.creditsResetAt) : NaN;

  if (!Number.isFinite(resetMs)) {
    return {
      creditsRemaining: clamped,
      creditsResetAt: nowIso,
      nextResetAt:
        clamped < maxCredits
          ? new Date(nowMs + CREDIT_RESET_WINDOW_MS).toISOString()
          : null,
      changed: true,
    };
  }

  if (clamped < maxCredits && nowMs - resetMs >= CREDIT_RESET_WINDOW_MS) {
    return {
      creditsRemaining: maxCredits,
      creditsResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  return {
    creditsRemaining: clamped,
    creditsResetAt: opts.creditsResetAt as string,
    nextResetAt:
      clamped < maxCredits
        ? new Date(resetMs + CREDIT_RESET_WINDOW_MS).toISOString()
        : null,
    changed: clamped !== rawCredits,
  };
}

export function deductCreditInWindow(opts: {
  creditsRemaining?: number | null;
  creditsResetAt?: string | null;
  maxCredits?: number | null;
  cost?: number;
  nowMs?: number;
}): CreditDeductionResult {
  const maxCredits = normalizeMaxCredits(opts.maxCredits);
  const nowMs = opts.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const state = evaluateCreditWindow({
    creditsRemaining: opts.creditsRemaining,
    creditsResetAt: opts.creditsResetAt,
    maxCredits,
    nowMs,
  });

  const cost = Math.max(0, Math.floor(opts.cost ?? 1));
  const actualDeducted = Math.min(state.creditsRemaining, cost);
  const nextRemaining = Math.max(0, state.creditsRemaining - actualDeducted);
  // Start the 12-hour reset window when the first credit of a full allowance is spent
  const nextResetBase =
    state.creditsRemaining >= maxCredits && actualDeducted > 0
      ? nowIso
      : state.creditsResetAt;

  const baseMs = Date.parse(nextResetBase);
  const nextResetAt =
    nextRemaining < maxCredits && Number.isFinite(baseMs)
      ? new Date(baseMs + CREDIT_RESET_WINDOW_MS).toISOString()
      : null;

  return {
    actualDeducted,
    creditsRemaining: nextRemaining,
    creditsResetAt: nextResetBase,
    nextResetAt,
  };
}

export function formatResetCountdown(
  nextResetAt?: string | null,
  nowMs = Date.now()
): string | null {
  if (!nextResetAt) return null;
  const targetMs = Date.parse(nextResetAt);
  if (!Number.isFinite(targetMs)) return null;
  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) return "now";
  const totalMins = Math.ceil(diffMs / 60_000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours > 0 && mins > 0) return `${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h`;
  return `${mins}m`;
}

export function formatCreditExhaustedMessage(opts: {
  planId?: string | null;
  creditsUsed?: number;
  maxCredits?: number;
  nextResetAt?: string | null;
  nowMs?: number;
}): string {
  const plan = getCreditPlan(opts.planId);
  const maxCredits = normalizeMaxCredits(opts.maxCredits ?? plan.maxCredits);
  const used = Math.max(0, Math.min(maxCredits, Math.floor(opts.creditsUsed ?? maxCredits)));
  const countdown = formatResetCountdown(opts.nextResetAt, opts.nowMs);
  const resetPhrase = countdown
    ? `Credits reset automatically in ${countdown} (${CREDIT_RESET_HOURS}-hour cycle).`
    : `Credits reset automatically every ${CREDIT_RESET_HOURS} hours.`;

  if (plan.id === "free") {
    return `${used}/${maxCredits} credits completed on the Free plan. Upgrade to Pro (20 credits · ₹300/month) or Studio (30 credits · ₹500/month) for more credits. ${resetPhrase}`;
  }
  if (plan.id === "pro") {
    return `${used}/${maxCredits} credits completed on the Pro plan. Upgrade to Studio (30 credits · ₹500/month) for more credits. ${resetPhrase}`;
  }
  return `${used}/${maxCredits} credits completed on the Studio plan. ${resetPhrase}`;
}
