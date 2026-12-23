import { GoogleGenAI } from "@google/genai";
import { getAdminDb } from "@/lib/firebase/admin";
import { integrationDocId } from "@/lib/db/firestore-store";
import { decryptSecret } from "@/lib/crypto";
import {
  ALLOWED_GEMINI_MODELS,
  ALLOWED_OPENAI_MODELS,
  ALLOWED_ANTHROPIC_MODELS,
  normalizeModelId,
} from "@/lib/ai/models";

export {
  ALLOWED_GEMINI_MODELS,
  ALLOWED_OPENAI_MODELS,
  ALLOWED_ANTHROPIC_MODELS,
  normalizeModelId,
};

export class AiConfigurationError extends Error {
  provider: string;
  constructor(message: string, provider = "gemini") {
    super(message);
    this.name = "AiConfigurationError";
    this.provider = provider;
  }
}

export async function resolveUserProviderKey(
  userId: string,
  provider: "gemini" | "openai" | "anthropic" | "github" | "vercel" | "supabase"
): Promise<string | null> {
  if (provider === "gemini") {
    const envKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
    if (envKey) return envKey;
  } else if (provider === "openai") {
    const envKey = process.env.OPENAI_API_KEY?.trim();
    if (envKey) return envKey;
  } else if (provider === "anthropic") {
    const envKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (envKey) return envKey;
  } else if (provider === "github") {
    const envKey = process.env.GITHUB_TOKEN?.trim();
    if (envKey) return envKey;
  } else if (provider === "vercel") {
    const envKey =
      process.env.BUILDORA_VERCEL_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim();
    if (envKey) return envKey;
  }

  try {
    const db = getAdminDb();
    const doc = await db.collection("integrations").doc(integrationDocId(userId, provider)).get();
    if (!doc.exists) return null;
    const data = doc.data() as { status?: string; encrypted_credentials?: string | null };
    if (data.status !== "connected" || !data.encrypted_credentials) return null;
    return decryptSecret(data.encrypted_credentials);
  } catch {
    return null;
  }
}

export interface MultimodalAttachment {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

const GEMINI_FALLBACK_MODEL = "gemini-3.5-flash-lite";

function buildGeminiInteractionPayload(opts: {
  model: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  previousInteractionId?: string | null;
  jsonSchema?: Record<string, unknown>;
  stream?: boolean;
}): Record<string, unknown> {
  const inputParts: Array<Record<string, unknown>> = [{ type: "text", text: opts.prompt }];
  for (const att of opts.attachments ?? []) {
    if (att.textContent) {
      inputParts.push({
        type: "text",
        text: `\n--- Attached file (${att.name}) ---\n${att.textContent}\n`,
      });
    } else if (att.base64Data && att.mimeType.startsWith("image/")) {
      inputParts.push({
        type: "image",
        mime_type: att.mimeType,
        data: att.base64Data,
      });
    }
  }

  const payload: Record<string, unknown> = {
    model: opts.model,
    system_instruction: opts.systemInstruction,
    input: inputParts.length === 1 ? opts.prompt : inputParts,
    generation_config: {
      max_output_tokens: 16384,
    },
  };

  if (opts.stream) {
    payload.stream = true;
  }

  if (opts.previousInteractionId) {
    payload.previous_interaction_id = opts.previousInteractionId;
  }

  if (opts.jsonSchema) {
    payload.response_format = {
      type: "text",
      mime_type: "application/json",
      schema: opts.jsonSchema,
    };
  }

  return payload;
}

function isGeminiCapacityError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 503) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return (
    msg.includes("503 ") ||
    msg.includes("429 ") ||
    msg.includes("high demand") ||
    msg.includes("Rate limit exceeded") ||
    msg.includes("RESOURCE_EXHAUSTED")
  );
}

function isRetryableInteractionError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 400 || status === 404) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /previous_interaction_id|interaction.*not found|invalid.*interaction/i.test(msg);
}

export async function runTextModel(opts: {
  userId: string;
  requestedModel?: string | null;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  previousInteractionId?: string | null;
  jsonSchema?: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<{
  text: string;
  interactionId: string | null;
  modelUsed: string;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
}> {
  const { provider, model } = normalizeModelId(opts.requestedModel);

  if (provider === "anthropic") {
    const apiKey = await resolveUserProviderKey(opts.userId, "anthropic");
    if (!apiKey) {
      throw new AiConfigurationError(
        "ANTHROPIC_API_KEY is not configured in .env.local or Integrations.",
        "anthropic"
      );
    }

    const contentBlocks: Array<Record<string, unknown>> = [{ type: "text", text: opts.prompt }];
    for (const att of opts.attachments ?? []) {
      if (att.textContent) {
        contentBlocks.push({
          type: "text",
          text: `\n--- Attached file: ${att.name} ---\n${att.textContent}\n`,
        });
      } else if (att.base64Data && att.mimeType.startsWith("image/")) {
        contentBlocks.push({
          type: "image",
          source: {
            type: "base64",
            media_type: att.mimeType,
            data: att.base64Data,
          },
        });
      }
    }

    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-api-key": apiKey,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model,
        max_tokens: 8192,
        system: opts.systemInstruction + (opts.jsonSchema ? "\nReturn ONLY strict valid JSON." : ""),
        messages: [{ role: "user", content: contentBlocks }],
      }),
      signal: opts.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      if (
        res.status === 401 ||
        res.status === 402 ||
        res.status === 403 ||
        (res.status === 400 && /credit balance|billing|insufficient|api[_ ]?key/i.test(errText))
      ) {
        throw new AiConfigurationError(
          `Anthropic API cannot serve this request (${res.status}): credit balance exhausted or invalid key. Switch to Gemini 3.5 Flash Lite or update your Anthropic key in Integrations.`,
          "anthropic"
        );
      }
      throw new Error(`Anthropic API error (${res.status}): ${errText.slice(0, 220)}`);
    }

    const json = (await res.json()) as {
      content?: Array<{ type: string; text?: string }>;
      usage?: { input_tokens?: number; output_tokens?: number };
    };
    const outText = (json.content ?? [])
      .filter((b) => b.type === "text" && b.text)
      .map((b) => b.text)
      .join("");
    const promptTokens = json.usage?.input_tokens ?? 0;
    const completionTokens = json.usage?.output_tokens ?? 0;

    return {
      text: outText,
      interactionId: null,
      modelUsed: model,
      promptTokens,
      completionTokens,
      totalTokens: promptTokens + completionTokens,
    };
  }

  if (provider === "openai") {
    const apiKey = await resolveUserProviderKey(opts.userId, "openai");
    if (!apiKey) {
      throw new AiConfigurationError(
        "OPENAI_API_KEY is not configured in .env.local or Integrations.",
        "openai"
      );
    }

    const userContent: Array<Record<string, unknown>> = [{ type: "text", text: opts.prompt }];
    for (const att of opts.attachments ?? []) {
      if (att.textContent) {
        userContent.push({
          type: "text",
          text: `\n--- Attached file: ${att.name} ---\n${att.textContent}\n`,
        });
      } else if (att.base64Data && att.mimeType.startsWith("image/")) {
        userContent.push({
          type: "image_url",
          image_url: { url: `data:${att.mimeType};base64,${att.base64Data}` },
        });
      }
    }

    const res = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: opts.systemInstruction },
          { role: "user", content: userContent },
        ],
        ...(opts.jsonSchema ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: opts.signal,
    });

    if (!res.ok) {
      const errText = await res.text();
      if (
        res.status === 401 ||
        res.status === 402 ||
        res.status === 403 ||
        res.status === 429 ||
        /insufficient_quota|credit_balance_exhausted|no credits remaining|billing/i.test(errText)
      ) {
        throw new AiConfigurationError(
          `OpenAI API quota/credits exhausted (${res.status}). Switch to Gemini 3.5 Flash Lite or add OpenAI billing credits / key in Integrations.`,
          "openai"
        );
      }
      throw new Error(`OpenAI API error (${res.status}): ${errText.slice(0, 220)}`);
    }

    const json = (await res.json()) as {
      choices?: Array<{ message?: { content?: string } }>;
      usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
    };
    return {
      text: json.choices?.[0]?.message?.content ?? "",
      interactionId: null,
      modelUsed: model,
      promptTokens: json.usage?.prompt_tokens ?? 0,
      completionTokens: json.usage?.completion_tokens ?? 0,
      totalTokens: json.usage?.total_tokens ?? 0,
    };
  }

  const apiKey = await resolveUserProviderKey(opts.userId, "gemini");
  if (!apiKey) {
    throw new AiConfigurationError(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to .env.local or configure Gemini in Dashboard → Integrations.",
      "gemini"
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  let activeModel = model;
  let interaction: Awaited<ReturnType<typeof ai.interactions.create>>;

  try {
    const payload = buildGeminiInteractionPayload({
      model: activeModel,
      systemInstruction: opts.systemInstruction,
      prompt: opts.prompt,
      attachments: opts.attachments,
      previousInteractionId: opts.previousInteractionId,
      jsonSchema: opts.jsonSchema,
    });
    interaction = await ai.interactions.create(
      payload as Parameters<typeof ai.interactions.create>[0]
    );
  } catch (err) {
    if (
      !opts.signal?.aborted &&
      activeModel !== GEMINI_FALLBACK_MODEL &&
      (isGeminiCapacityError(err) || (Boolean(opts.previousInteractionId) && isRetryableInteractionError(err)))
    ) {
      activeModel = GEMINI_FALLBACK_MODEL;
      const fallbackPayload = buildGeminiInteractionPayload({
        model: activeModel,
        systemInstruction: opts.systemInstruction,
        prompt: opts.prompt,
        attachments: opts.attachments,
        // Drop previousInteractionId when switching models or recovering stale interactions.
        previousInteractionId: null,
        jsonSchema: opts.jsonSchema,
      });
      interaction = await ai.interactions.create(
        fallbackPayload as Parameters<typeof ai.interactions.create>[0]
      );
    } else if (
      !opts.signal?.aborted &&
      opts.previousInteractionId &&
      isRetryableInteractionError(err)
    ) {
      const retryPayload = buildGeminiInteractionPayload({
        model: activeModel,
        systemInstruction: opts.systemInstruction,
        prompt: opts.prompt,
        attachments: opts.attachments,
        previousInteractionId: null,
        jsonSchema: opts.jsonSchema,
      });
      interaction = await ai.interactions.create(
        retryPayload as Parameters<typeof ai.interactions.create>[0]
      );
    } else {
      throw err;
    }
  }

  const usage = (interaction as unknown as {
    usage?: {
      total_input_tokens?: number;
      total_output_tokens?: number;
      total_tokens?: number;
    };
  }).usage;

  return {
    text: (interaction as unknown as { output_text?: string | null }).output_text ?? "",
    interactionId: (interaction as unknown as { id?: string }).id ?? null,
    modelUsed: activeModel,
    promptTokens: usage?.total_input_tokens ?? 0,
    completionTokens: usage?.total_output_tokens ?? 0,
    totalTokens: usage?.total_tokens ?? 0,
  };
}

export async function* streamTextModel(opts: {
  userId: string;
  requestedModel?: string | null;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  previousInteractionId?: string | null;
  signal?: AbortSignal;
}): AsyncGenerator<
  | { type: "delta"; text: string }
  | {
      type: "completed";
      fullText: string;
      interactionId: string | null;
      modelUsed: string;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
    }
> {
  const { provider, model } = normalizeModelId(opts.requestedModel);

  if (provider === "openai" || provider === "anthropic") {
    const result = await runTextModel(opts);
    yield { type: "delta", text: result.text };
    yield {
      type: "completed",
      fullText: result.text,
      interactionId: null,
      modelUsed: result.modelUsed,
      promptTokens: result.promptTokens,
      completionTokens: result.completionTokens,
      totalTokens: result.totalTokens,
    };
    return;
  }

  const apiKey = await resolveUserProviderKey(opts.userId, "gemini");
  if (!apiKey) {
    throw new AiConfigurationError(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to .env.local or configure Gemini in Dashboard → Integrations.",
      "gemini"
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  let activeModel = model;

  type StreamEvent = {
    event_type?: string;
    error?: { message?: string; code?: string };
    delta?: { type?: string; text?: string };
    interaction?: {
      id?: string;
      status?: string;
      usage?: {
        total_input_tokens?: number;
        total_output_tokens?: number;
        total_tokens?: number;
      };
    };
  };

  const candidates: Array<{ model: string; usePrev: boolean }> =
    activeModel === GEMINI_FALLBACK_MODEL
      ? [
          { model: activeModel, usePrev: Boolean(opts.previousInteractionId) },
          ...(opts.previousInteractionId ? [{ model: activeModel, usePrev: false }] : []),
        ]
      : [
          { model: activeModel, usePrev: Boolean(opts.previousInteractionId) },
          ...(opts.previousInteractionId ? [{ model: activeModel, usePrev: false }] : []),
          { model: GEMINI_FALLBACK_MODEL, usePrev: false },
        ];

  let fullText = "";
  let interactionId: string | null = null;
  let promptTokens = 0;
  let completionTokens = 0;
  let totalTokens = 0;

  for (let i = 0; i < candidates.length; i++) {
    const candidate = candidates[i];
    const hasFallback = i + 1 < candidates.length;
    fullText = "";
    let streamCompleted = false;

    try {
      const payload = buildGeminiInteractionPayload({
        model: candidate.model,
        systemInstruction: opts.systemInstruction,
        prompt: opts.prompt,
        attachments: opts.attachments,
        previousInteractionId: candidate.usePrev ? opts.previousInteractionId : null,
        stream: true,
      });
      const stream = (await ai.interactions.create(
        payload as Parameters<typeof ai.interactions.create>[0]
      )) as AsyncIterable<StreamEvent>;

      activeModel = candidate.model;
      for await (const event of stream) {
        if (opts.signal?.aborted) {
          throw new Error("ABORTED_BY_USER");
        }
        if (event.event_type === "error" || event.event_type === "interaction.failed") {
          throw new Error(
            event.error?.message || `Gemini stream failed (${event.event_type}).`
          );
        }
        if (event.event_type === "step.delta" && event.delta?.type === "text") {
          const chunk = event.delta.text ?? "";
          if (chunk) {
            fullText += chunk;
            yield { type: "delta", text: chunk };
          }
        } else if (event.event_type === "interaction.completed" && event.interaction) {
          streamCompleted = true;
          interactionId = event.interaction.id ?? null;
          promptTokens = event.interaction.usage?.total_input_tokens ?? 0;
          completionTokens = event.interaction.usage?.total_output_tokens ?? 0;
          totalTokens = event.interaction.usage?.total_tokens ?? 0;
        }
      }

      if (!streamCompleted && !fullText.trim()) {
        throw new Error("Gemini stream ended without output.");
      }
      break;
    } catch (err) {
      const canRetry =
        hasFallback &&
        !opts.signal?.aborted &&
        !fullText &&
        (isGeminiCapacityError(err) ||
          (candidate.usePrev && isRetryableInteractionError(err)) ||
          /ended without output/i.test(err instanceof Error ? err.message : ""));
      if (canRetry) {
        continue;
      }
      throw err;
    }
  }

  yield {
    type: "completed",
    fullText,
    interactionId,
    modelUsed: activeModel,
    promptTokens,
    completionTokens,
    totalTokens,
  };
}
