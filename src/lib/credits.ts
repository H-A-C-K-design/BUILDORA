export const MAX_WINDOW_CREDITS = 8;
export const CREDIT_RESET_WINDOW_MS = 8 * 60 * 60 * 1000; // 8 hours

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
  nowMs?: number;
}): CreditWindowState {
  const nowMs = opts.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const rawCredits = opts.creditsRemaining;

  if (typeof rawCredits !== "number" || !Number.isFinite(rawCredits)) {
    return {
      creditsRemaining: MAX_WINDOW_CREDITS,
      creditsResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  // Clamp/migrate legacy 1000-credit balances down to the 8-credit allowance
  if (rawCredits > MAX_WINDOW_CREDITS) {
    return {
      creditsRemaining: MAX_WINDOW_CREDITS,
      creditsResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  const clamped = Math.max(0, Math.min(MAX_WINDOW_CREDITS, Math.floor(rawCredits)));
  const resetMs = opts.creditsResetAt ? Date.parse(opts.creditsResetAt) : NaN;

  if (!Number.isFinite(resetMs)) {
    return {
      creditsRemaining: clamped,
      creditsResetAt: nowIso,
      nextResetAt:
        clamped < MAX_WINDOW_CREDITS
          ? new Date(nowMs + CREDIT_RESET_WINDOW_MS).toISOString()
          : null,
      changed: true,
    };
  }

  if (clamped < MAX_WINDOW_CREDITS && nowMs - resetMs >= CREDIT_RESET_WINDOW_MS) {
    return {
      creditsRemaining: MAX_WINDOW_CREDITS,
      creditsResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  return {
    creditsRemaining: clamped,
    creditsResetAt: opts.creditsResetAt as string,
    nextResetAt:
      clamped < MAX_WINDOW_CREDITS
        ? new Date(resetMs + CREDIT_RESET_WINDOW_MS).toISOString()
        : null,
    changed: clamped !== rawCredits,
  };
}

export function deductCreditInWindow(opts: {
  creditsRemaining?: number | null;
  creditsResetAt?: string | null;
  cost?: number;
  nowMs?: number;
}): CreditDeductionResult {
  const nowMs = opts.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const state = evaluateCreditWindow({
    creditsRemaining: opts.creditsRemaining,
    creditsResetAt: opts.creditsResetAt,
    nowMs,
  });

  const cost = Math.max(0, Math.floor(opts.cost ?? 1));
  const actualDeducted = Math.min(state.creditsRemaining, cost);
  const nextRemaining = Math.max(0, state.creditsRemaining - actualDeducted);
  // Start the 8-hour reset window when the first credit of a full 8-credit allowance is spent
  const nextResetBase =
    state.creditsRemaining >= MAX_WINDOW_CREDITS && actualDeducted > 0
      ? nowIso
      : state.creditsResetAt;

  const baseMs = Date.parse(nextResetBase);
  const nextResetAt =
    nextRemaining < MAX_WINDOW_CREDITS && Number.isFinite(baseMs)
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
