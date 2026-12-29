export const GEMINI_DEFAULT_MODEL = "gemini-3.5-flash-lite" as const;
export const HYBRID_MIX_MODEL_ID = "buildora-mix-llm-gemini" as const;

export const ALLOWED_GEMINI_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-helium",
  "gemini-3.5-flash",
  "gemini-3.7-flash",
  "gemini-3.1-flash-lite",
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-4-carbon",
] as const;

/**
 * Ordered by verified live reliability on both Free and Paid Gemini tiers.
 * Models with `limit: 0` on Free Tier (`gemini-4-neon`, `gemini-4-carbon`) stay
 * at the tail so they never block healthy Flash/Helium fallbacks.
 */
export const GEMINI_FAILOVER_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.8-flash",
  "gemini-4-helium",
  "gemini-3.5-flash",
  "gemini-3.7-flash",
  "gemini-3.1-flash-lite",
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-4-carbon",
] as const;

export const ALLOWED_OPENAI_MODELS = [
  "gpt-4o",
  "gpt-4.1",
  "o4-mini",
] as const;

export const ALLOWED_ANTHROPIC_MODELS = [
  "claude-sonnet-5-6",
  "claude-opus-5-6",
  "claude-fable-5-2",
  "claude-haiku-5-5",
  "claude-sonnet-5-5",
  "claude-opus-5-5",
  "claude-opus-4-8",
  "claude-opus-4-7",
  "claude-sonnet-4-6",
  "claude-opus-4-6",
  "claude-haiku-4-5-20251001",
  "claude-sonnet-4-5",
  "claude-opus-4-1",
  "claude-haiku-4-5",
] as const;

export const ALLOWED_OPENCODE_MODELS = [
  "opencode:deepseek-v4.1-flash-free",
  "opencode:big-pickle",
  "opencode:mimo-v2.6-flash-free",
  "opencode:deepseek-v4.1-flash",
  "opencode-go:deepseek-v4.1-flash",
  "opencode-go:glm-5.3",
  "opencode-go:qwen3.8-max",
] as const;

export const ALLOWED_CUSTOM_MODELS = [
  "buildora-web-1.5b-local",
  "qwen2.5-coder-7b-local",
  "qwen2.5-coder:7b",
] as const;

export const SELECTABLE_MODEL_OPTIONS: ReadonlyArray<{
  id: string;
  label: string;
  detailedLabel: string;
}> = [
  {
    id: "gemini-3.5-flash-lite",
    label: "gemini-3.5-flash-lite (Recommended)",
    detailedLabel: "gemini-3.5-flash-lite (Recommended · Fast Live)",
  },
  {
    id: HYBRID_MIX_MODEL_ID,
    label: "Mix LLM + Gemini (Local GPU + Gemini API Key)",
    detailedLabel:
      "Mix LLM + Gemini (Dual-Engine: Local GPU Website Draft + Gemini API Synthesis)",
  },
  {
    id: "gemini-4-hydrogen",
    label: "gemini-4-hydrogen",
    detailedLabel: "gemini-4-hydrogen (Balanced Default)",
  },
  {
    id: "gemini-4-neon",
    label: "gemini-4-neon",
    detailedLabel: "gemini-4-neon (Fast Frontier)",
  },
  {
    id: "gemini-4-carbon",
    label: "gemini-4-carbon",
    detailedLabel: "gemini-4-carbon (Deep Reasoning & Audits)",
  },
  { id: "gpt-4.1", label: "gpt-4.1", detailedLabel: "gpt-4.1 (OpenAI)" },
  { id: "gpt-4o", label: "gpt-4o", detailedLabel: "gpt-4o (OpenAI)" },
  {
    id: "claude-sonnet-5-6",
    label: "claude-sonnet-5-6",
    detailedLabel: "claude-sonnet-5-6 (Anthropic Latest)",
  },
  {
    id: "claude-opus-5-6",
    label: "claude-opus-5-6",
    detailedLabel: "claude-opus-5-6 (Anthropic Latest)",
  },
  {
    id: "claude-haiku-5-5",
    label: "claude-haiku-5-5",
    detailedLabel: "claude-haiku-5-5 (Anthropic Fast)",
  },
  {
    id: "claude-sonnet-5-5",
    label: "claude-sonnet-5-5",
    detailedLabel: "claude-sonnet-5-5 (Anthropic)",
  },
  {
    id: "claude-sonnet-4-6",
    label: "claude-sonnet-4-6",
    detailedLabel: "claude-sonnet-4-6 (Anthropic)",
  },
  {
    id: "claude-opus-4-6",
    label: "claude-opus-4-6",
    detailedLabel: "claude-opus-4-6 (Anthropic)",
  },
  {
    id: "buildora-web-1.5b-local",
    label: "buildora-web-1.5b-local (Trained Website GPU)",
    detailedLabel: "buildora-web-1.5b-local (Fine-Tuned Website QLoRA · Local GPU)",
  },
  {
    id: "qwen2.5-coder-7b-local",
    label: "qwen2.5-coder-7b-local (Local GPU)",
    detailedLabel: "qwen2.5-coder-7b-local (Local GGUF · Ollama / llama.cpp)",
  },
];

export function isHybridMixModel(requested?: string | null): boolean {
  return (requested ?? "").trim() === HYBRID_MIX_MODEL_ID;
}

export function normalizeModelId(requested?: string | null): {
  provider: "gemini" | "openai" | "anthropic" | "opencode" | "custom";
  model: string;
} {
  const raw = (requested ?? "gemini-4-hydrogen").trim();
  if (raw === HYBRID_MIX_MODEL_ID) {
    return { provider: "gemini", model: "gemini-3.5-flash-lite" };
  }
  if (
    (ALLOWED_OPENCODE_MODELS as readonly string[]).includes(raw) ||
    raw.startsWith("opencode:") ||
    raw.startsWith("opencode-go:")
  ) {
    return { provider: "opencode", model: raw };
  }
  if (
    (ALLOWED_CUSTOM_MODELS as readonly string[]).includes(raw) ||
    raw.startsWith("custom:")
  ) {
    return { provider: "custom", model: raw };
  }
  if ((ALLOWED_OPENAI_MODELS as readonly string[]).includes(raw)) {
    return { provider: "openai", model: raw };
  }
  if ((ALLOWED_ANTHROPIC_MODELS as readonly string[]).includes(raw) || raw.startsWith("claude-")) {
    return {
      provider: "anthropic",
      model: (ALLOWED_ANTHROPIC_MODELS as readonly string[]).includes(raw)
        ? raw
        : "claude-sonnet-5-6",
    };
  }
  if ((ALLOWED_GEMINI_MODELS as readonly string[]).includes(raw)) {
    return { provider: "gemini", model: raw };
  }
  // Substitute deprecated Gemini 1.x / 2.x model names automatically per SDK standard
  return { provider: "gemini", model: "gemini-4-hydrogen" };
}

export const AUTO_FAILOVER_MODELS = [
  "gemini-3.5-flash-lite",
  "gemini-4-hydrogen",
  "gemini-4-neon",
  "gemini-4-carbon",
  "gpt-4.1",
  "gpt-4o",
  "claude-sonnet-5-6",
  "claude-sonnet-4-6",
  "claude-haiku-5-5",
] as const;

/**
 * Returns an ordered, deduplicated failover chain starting with the requested model
 * and falling back automatically (or restricted strictly to Gemini models when geminiOnly=true).
 */
export function buildFailoverCandidateList(
  requested?: string | null,
  allowFailover = true,
  geminiOnly = false,
  includeOpenCode = false
): string[] {
  const { provider, model: normalized } = normalizeModelId(requested);
  if (geminiOnly) {
    const start = provider === "gemini" ? normalized : GEMINI_DEFAULT_MODEL;
    if (!allowFailover) {
      return [start];
    }
    const list: string[] = [start, ...GEMINI_FAILOVER_CHAIN];
    if (includeOpenCode) {
      list.push(
        "opencode:deepseek-v4.1-flash-free",
        "opencode:big-pickle",
        "opencode:mimo-v2.6-flash-free"
      );
    }
    return Array.from(new Set(list));
  }
  if (!allowFailover) {
    return [normalized];
  }
  const seen = new Set<string>();
  const out: string[] = [];

  const pushUnique = (m: string) => {
    if (!seen.has(m)) {
      seen.add(m);
      out.push(m);
    }
  };

  pushUnique(normalized);
  if (normalized.startsWith("gemini-")) {
    pushUnique("gemini-3.5-flash-lite");
    pushUnique("gemini-4-hydrogen");
  }
  for (const fallback of AUTO_FAILOVER_MODELS) {
    pushUnique(fallback);
  }
  return out;
}

export function formatModelExhaustionMessage(opts: {
  requestedModel?: string | null;
  allowFailover: boolean;
  failures: string[];
  cloudHost?: string | null;
  geminiOnly?: boolean;
}): string {
  const targetModel = normalizeModelId(opts.requestedModel).model;
  const joined = opts.failures.join("; ");
  if (opts.geminiOnly) {
    if (opts.cloudHost) {
      return `Gemini servers are temporarily busy or rate-limited (${joined}). Retry in a few seconds, verify GEMINI_API_KEY in ${opts.cloudHost} Environment Variables (local .env.local does not deploy), or save an upgraded key in Dashboard -> Integrations.`;
    }
    return `Gemini servers are temporarily busy or rate-limited (${joined}). Retry in a few seconds, or add a higher-quota GEMINI_API_KEY in .env.local or Dashboard -> Integrations.`;
  }
  if (!opts.allowFailover) {
    if (/QLoRA|GPU.*busy/i.test(joined)) {
      return `${targetModel} cannot run right now because the local GPU is busy running QLoRA model training. Turn Auto-Fallback On or switch to a cloud model (e.g., gemini-3.5-flash-lite).`;
    }
    return `${targetModel} failed (${joined}). Turn Auto-Fallback On to fall back automatically, or check your model configuration.`;
  }
  if (/QLoRA|GPU.*busy|local server unreachable/i.test(joined) && opts.failures.length === 1) {
    return `${targetModel} could not start (${joined}). Switch to a cloud model or ensure local GPU inference is free.`;
  }
  if (opts.cloudHost) {
    return `All configured AI models failed (${joined}). On ${opts.cloudHost}, update GEMINI_API_KEY in Environment Variables (local .env.local does not deploy) or save a working key in Dashboard -> Integrations.`;
  }
  return `All configured AI models failed (${joined}). Add a funded API key in Dashboard -> Integrations.`;
}
