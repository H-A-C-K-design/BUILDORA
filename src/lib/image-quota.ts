import { formatResetCountdown } from "./credits.ts";

export const MAX_WINDOW_IMAGES = 10;
export const IMAGE_RESET_WINDOW_MS = 16 * 60 * 60 * 1000; // 16 hours

export interface ImageQuotaState {
  imagesRemaining: number;
  imagesResetAt: string;
  nextResetAt: string | null;
  changed: boolean;
}

export interface ImageQuotaReserveResult {
  allowed: boolean;
  imagesRemaining: number;
  imagesResetAt: string;
  nextResetAt: string | null;
  consumed: number;
}

/**
 * Rolling 10-image allowance:
 * Users may attach/paste up to 10 images. Once all 10 images are completed
 * (remaining reaches 0), a 16-hour cooldown timer starts and resets the
 * allowance back to 10 after 16 hours elapse.
 */
export function evaluateImageQuotaWindow(opts: {
  imagesRemaining?: number | null;
  imagesResetAt?: string | null;
  nowMs?: number;
}): ImageQuotaState {
  const nowMs = opts.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const raw = opts.imagesRemaining;

  if (typeof raw !== "number" || !Number.isFinite(raw)) {
    return {
      imagesRemaining: MAX_WINDOW_IMAGES,
      imagesResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  if (raw > MAX_WINDOW_IMAGES) {
    return {
      imagesRemaining: MAX_WINDOW_IMAGES,
      imagesResetAt: nowIso,
      nextResetAt: null,
      changed: true,
    };
  }

  const clamped = Math.max(0, Math.min(MAX_WINDOW_IMAGES, Math.floor(raw)));
  const resetMs = opts.imagesResetAt ? Date.parse(opts.imagesResetAt) : NaN;

  if (clamped === 0) {
    if (!Number.isFinite(resetMs)) {
      return {
        imagesRemaining: 0,
        imagesResetAt: nowIso,
        nextResetAt: new Date(nowMs + IMAGE_RESET_WINDOW_MS).toISOString(),
        changed: true,
      };
    }
    if (nowMs - resetMs >= IMAGE_RESET_WINDOW_MS) {
      return {
        imagesRemaining: MAX_WINDOW_IMAGES,
        imagesResetAt: nowIso,
        nextResetAt: null,
        changed: true,
      };
    }
    return {
      imagesRemaining: 0,
      imagesResetAt: opts.imagesResetAt as string,
      nextResetAt: new Date(resetMs + IMAGE_RESET_WINDOW_MS).toISOString(),
      changed: clamped !== raw,
    };
  }

  return {
    imagesRemaining: clamped,
    imagesResetAt: Number.isFinite(resetMs) ? (opts.imagesResetAt as string) : nowIso,
    nextResetAt: null,
    changed: clamped !== raw || !Number.isFinite(resetMs),
  };
}

export function consumeImagesInWindow(opts: {
  imagesRemaining?: number | null;
  imagesResetAt?: string | null;
  count: number;
  nowMs?: number;
}): ImageQuotaReserveResult {
  const nowMs = opts.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const state = evaluateImageQuotaWindow({
    imagesRemaining: opts.imagesRemaining,
    imagesResetAt: opts.imagesResetAt,
    nowMs,
  });

  const requested = Math.max(0, Math.floor(opts.count));
  if (requested === 0) {
    return {
      allowed: true,
      imagesRemaining: state.imagesRemaining,
      imagesResetAt: state.imagesResetAt,
      nextResetAt: state.nextResetAt,
      consumed: 0,
    };
  }

  if (requested > state.imagesRemaining) {
    return {
      allowed: false,
      imagesRemaining: state.imagesRemaining,
      imagesResetAt: state.imagesResetAt,
      nextResetAt: state.nextResetAt,
      consumed: 0,
    };
  }

  const nextRemaining = state.imagesRemaining - requested;
  // Start the 16-hour cooldown once the user completes all 10 images (reaches 0 remaining)
  const completedAllTen = nextRemaining === 0;
  const nextResetBase = completedAllTen ? nowIso : state.imagesResetAt;
  const nextResetAt = completedAllTen
    ? new Date(nowMs + IMAGE_RESET_WINDOW_MS).toISOString()
    : null;

  return {
    allowed: true,
    imagesRemaining: nextRemaining,
    imagesResetAt: nextResetBase,
    nextResetAt,
    consumed: requested,
  };
}

export function formatImageQuotaExhaustedMessage(opts: {
  imagesRemaining: number;
  requestedCount: number;
  nextResetAt?: string | null;
}): string {
  if (opts.imagesRemaining <= 0) {
    const countdown = formatResetCountdown(opts.nextResetAt);
    return `All ${MAX_WINDOW_IMAGES} images used. Your 10-image limit resets automatically 16 hours after completion${
      countdown ? ` (in ${countdown})` : ""
    }.`;
  }
  return `You have ${opts.imagesRemaining} of ${MAX_WINDOW_IMAGES} image(s) left before the 16-hour reset, so remove ${
    opts.requestedCount - opts.imagesRemaining
  } extra image(s) to send this prompt.`;
}
