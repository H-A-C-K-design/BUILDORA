import { GoogleGenAI } from "@google/genai";
import { getAdminDb } from "@/lib/firebase/admin";
import { integrationDocId } from "@/lib/db/firestore-store";
import { decryptSecret } from "@/lib/crypto";
import {
  ALLOWED_GEMINI_MODELS,
  ALLOWED_OPENAI_MODELS,
  ALLOWED_ANTHROPIC_MODELS,
  ALLOWED_OPENCODE_MODELS,
  ALLOWED_CUSTOM_MODELS,
  buildFailoverCandidateList,
  formatModelExhaustionMessage,
  normalizeModelId,
} from "@/lib/ai/models";
import {
  ensureLocalCustomLlmReady,
  getCloudHostPlatform,
  isServerlessRuntime,
  LocalLlmRuntimeError,
} from "@/lib/ai/local-runtime";
import { resolveUserGpuTunnel } from "@/lib/ai/gpu-tunnel";
import {
  isImageAttachment,
  normalizeImageMimeType,
  stripDataUrlPrefix,
} from "@/lib/image-attachments";

export {
  ALLOWED_GEMINI_MODELS,
  ALLOWED_OPENAI_MODELS,
  ALLOWED_ANTHROPIC_MODELS,
  ALLOWED_OPENCODE_MODELS,
  ALLOWED_CUSTOM_MODELS,
  buildFailoverCandidateList,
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
  provider: "gemini" | "openai" | "anthropic" | "opencode" | "github" | "vercel" | "supabase"
): Promise<string | null> {
  // Always prioritize the user's own connected key in Dashboard -> Integrations
  // so adding a funded API key overrides platform fallback environment keys.
  if (userId) {
    try {
      const db = getAdminDb();
      const doc = await db.collection("integrations").doc(integrationDocId(userId, provider)).get();
      if (doc.exists) {
        const data = doc.data() as { status?: string; encrypted_credentials?: string | null };
        if (data.status === "connected" && data.encrypted_credentials) {
          return decryptSecret(data.encrypted_credentials);
        }
      }
    } catch {
      // Fall through cleanly to environment variable fallback
    }
  }

  if (provider === "gemini") {
    const envKey = process.env.GEMINI_API_KEY?.trim() || process.env.GOOGLE_API_KEY?.trim();
    if (envKey) return envKey;
  } else if (provider === "openai") {
    const envKey = process.env.OPENAI_API_KEY?.trim();
    if (envKey) return envKey;
  } else if (provider === "anthropic") {
    const envKey = process.env.ANTHROPIC_API_KEY?.trim();
    if (envKey) return envKey;
  } else if (provider === "opencode") {
    const envKey =
      process.env.OPENCODE_API_KEY?.trim() || process.env.OPENCODE_ZEN_API_KEY?.trim();
    if (envKey) return envKey;
  } else if (provider === "github") {
    const envKey = process.env.GITHUB_TOKEN?.trim();
    if (envKey) return envKey;
  } else if (provider === "vercel") {
    const envKey =
      process.env.BUILDORA_VERCEL_TOKEN?.trim() || process.env.VERCEL_TOKEN?.trim();
    if (envKey) return envKey;
  }

  return null;
}

export interface MultimodalAttachment {
  name: string;
  mimeType: string;
  textContent?: string;
  base64Data?: string;
}

export interface ModelTextResult {
  text: string;
  interactionId: string | null;
  modelUsed: string;
  totalTokens: number;
  promptTokens: number;
  completionTokens: number;
  truncated?: boolean;
  switchedFrom?: string;
  switchReason?: string;
}

const DEFAULT_JSON_TIMEOUT_MS = 50_000;
const DEFAULT_TEXT_TIMEOUT_MS = 180_000;
const DEFAULT_STREAM_CONNECT_TIMEOUT_MS = 35_000;
const DEFAULT_STREAM_IDLE_TIMEOUT_MS = 45_000;

function composeAbortSignal(
  userSignal: AbortSignal | undefined,
  timeoutMs: number
): AbortSignal {
  const timeoutSig = AbortSignal.timeout(timeoutMs);
  if (!userSignal) return timeoutSig;
  if (typeof AbortSignal.any === "function") {
    return AbortSignal.any([userSignal, timeoutSig]);
  }
  const controller = new AbortController();
  if (userSignal.aborted) {
    controller.abort(userSignal.reason);
    return controller.signal;
  }
  userSignal.addEventListener("abort", () => controller.abort(userSignal.reason), { once: true });
  timeoutSig.addEventListener("abort", () => controller.abort(timeoutSig.reason), { once: true });
  return controller.signal;
}

function createStreamWatchdog(
  userSignal: AbortSignal | undefined,
  initialMs = DEFAULT_STREAM_CONNECT_TIMEOUT_MS,
  idleMs = DEFAULT_STREAM_IDLE_TIMEOUT_MS
): {
  signal: AbortSignal;
  bump: () => void;
  dispose: () => void;
} {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;

  const arm = (ms: number) => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(() => {
      const err = new Error(`Model stream timed out after ${Math.round(ms / 1000)}s of inactivity.`);
      err.name = "TimeoutError";
      controller.abort(err);
    }, ms);
  };

  const onUserAbort = () => controller.abort(userSignal?.reason);
  if (userSignal) {
    if (userSignal.aborted) {
      controller.abort(userSignal.reason);
      return { signal: controller.signal, bump: () => {}, dispose: () => {} };
    }
    userSignal.addEventListener("abort", onUserAbort, { once: true });
  }

  arm(initialMs);

  return {
    signal: controller.signal,
    bump: () => arm(idleMs),
    dispose: () => {
      if (timer) clearTimeout(timer);
      if (userSignal) {
        userSignal.removeEventListener("abort", onUserAbort);
      }
    },
  };
}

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
  let imageIndex = 0;
  for (const att of opts.attachments ?? []) {
    if (att.textContent) {
      inputParts.push({
        type: "text",
        text: `\n--- Attached file (${att.name}) ---\n${att.textContent}\n`,
      });
    } else if (isImageAttachment(att) && att.base64Data) {
      const cleanData = stripDataUrlPrefix(att.base64Data);
      if (!cleanData) continue;
      imageIndex += 1;
      inputParts.push({
        type: "text",
        text: `\n[Attached Screenshot ${imageIndex}: ${att.name}]`,
      });
      inputParts.push({
        type: "image",
        mime_type: normalizeImageMimeType(att.mimeType),
        data: cleanData,
      });
    }
  }

  const payload: Record<string, unknown> = {
    model: opts.model,
    system_instruction: opts.systemInstruction,
    input: inputParts.length === 1 ? opts.prompt : inputParts,
    generation_config: {
      max_output_tokens: 65536,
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

function isRetryableInteractionError(err: unknown): boolean {
  const status = (err as { status?: number })?.status;
  if (status === 400 || status === 404) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /previous_interaction_id|interaction.*not found|invalid.*interaction/i.test(msg);
}

function isAccountWideFailure(err: unknown): boolean {
  if (err instanceof AiConfigurationError) return true;
  const status = (err as { status?: number })?.status;
  if (status === 401 || status === 402 || status === 403) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /credit_balance_exhausted|insufficient_quota|no credits remaining|credit balance is too low|not configured|api[_ ]?key.*invalid|unauthorized|\b(401|402|403)\b/i.test(
    msg
  );
}

export function isZeroQuotaModelError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /limit:\s*0\b|zero quota|free tier.*not available/i.test(msg);
}

export function isTransientCapacityError(err: unknown): boolean {
  if (isZeroQuotaModelError(err) || isAccountWideFailure(err)) return false;
  const status = (err as { status?: number })?.status;
  if (status === 429 || status === 502 || status === 503 || status === 504) return true;
  const msg = err instanceof Error ? err.message : String(err ?? "");
  return /503|502|504|high demand|overloaded|temporarily unavailable|RESOURCE_EXHAUSTED|rate limit|429/i.test(
    msg
  );
}

function sleepWithAbort(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(new Error("ABORTED_BY_USER"));
      return;
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new Error("ABORTED_BY_USER"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

function summarizeProviderError(model: string, err: unknown): string {
  const msg = err instanceof Error ? err.message : String(err ?? "Model error");
  if (isZeroQuotaModelError(err)) {
    return `${model}: unavailable on Free Tier (limit: 0)`;
  }
  if (/FreeUsageLimitError|free usage limit reached/i.test(msg)) {
    return `${model}: OpenCode free usage limit reached`;
  }
  if (/balance is empty/i.test(msg)) {
    return `${model}: OpenCode balance empty`;
  }
  if (/doesn't have OpenCode Go/i.test(msg)) {
    return `${model}: OpenCode Go subscription required`;
  }
  if (/credit_balance_exhausted|insufficient_quota|no credits/i.test(msg)) {
    return `${model}: credits exhausted`;
  }
  if (/credit balance is too low/i.test(msg)) {
    return `${model}: credit balance too low`;
  }
  if (/not configured/i.test(msg)) {
    return `${model}: API key not configured`;
  }
  if (/QLoRA|GPU is busy/i.test(msg)) {
    return `${model}: local GPU is busy running QLoRA training`;
  }
  if (/Local model server unreachable/i.test(msg)) {
    return `${model}: local GPU server unreachable at 127.0.0.1:8090`;
  }
  if (/503|high demand/i.test(msg)) {
    return `${model}: high demand (503)`;
  }
  if ((err instanceof Error && err.name === "TimeoutError") || /timed out|timeout/i.test(msg)) {
    return `${model}: timed out`;
  }
  if (/429|rate limit|RESOURCE_EXHAUSTED/i.test(msg)) {
    return `${model}: rate/quota limited (429)`;
  }
  if (/401|403|unauthorized/i.test(msg)) {
    return `${model}: unauthorized key`;
  }
  const clean = msg.replace(/\s+/g, " ");
  return `${model}: ${clean.length > 140 ? `${clean.slice(0, 140)}...` : clean}`;
}

async function invokeAnthropicOnce(opts: {
  userId: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  jsonSchema?: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<ModelTextResult> {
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
    } else if (isImageAttachment(att) && att.base64Data) {
      const cleanData = stripDataUrlPrefix(att.base64Data);
      if (!cleanData) continue;
      contentBlocks.push({
        type: "image",
        source: {
          type: "base64",
          media_type: normalizeImageMimeType(att.mimeType),
          data: cleanData,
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
      model: opts.model,
      max_tokens: 16384,
      system:
        opts.systemInstruction +
        (opts.jsonSchema
          ? "\nReturn ONLY a single strict valid JSON object with no surrounding markdown or commentary."
          : ""),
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
        `Anthropic API cannot serve this request (${res.status}): credit balance exhausted or invalid key.`,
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
    modelUsed: opts.model,
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
  };
}

async function invokeOpenAiOnce(opts: {
  userId: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  jsonSchema?: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<ModelTextResult> {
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
    } else if (isImageAttachment(att) && att.base64Data) {
      const cleanData = stripDataUrlPrefix(att.base64Data);
      if (!cleanData) continue;
      userContent.push({
        type: "image_url",
        image_url: { url: `data:${normalizeImageMimeType(att.mimeType)};base64,${cleanData}` },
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
      model: opts.model,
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
        `OpenAI API quota/credits exhausted (${res.status}).`,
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
    modelUsed: opts.model,
    promptTokens: json.usage?.prompt_tokens ?? 0,
    completionTokens: json.usage?.completion_tokens ?? 0,
    totalTokens: json.usage?.total_tokens ?? 0,
  };
}

async function resolveCustomEndpointConfig(
  requestedModel: string,
  userId?: string
): Promise<{
  baseUrl: string;
  modelName: string;
  apiKey: string;
}> {
  const isTrainedWeb = requestedModel === "buildora-web-1.5b-local";
  const explicitBase = isTrainedWeb
    ? process.env.CUSTOM_TRAINED_LLM_BASE_URL?.trim() || process.env.CUSTOM_LLM_BASE_URL?.trim()
    : process.env.CUSTOM_LLM_BASE_URL?.trim();
  const savedTunnel =
    !explicitBase && isServerlessRuntime()
      ? await resolveUserGpuTunnel(userId)
      : null;
  const baseUrl =
    explicitBase ||
    savedTunnel?.baseUrl ||
    (!isServerlessRuntime() ? "http://127.0.0.1:8090/v1" : "");

  if (!baseUrl) {
    const cloudPlatform = getCloudHostPlatform();
    throw new AiConfigurationError(
      cloudPlatform
        ? `Local GPU models (${requestedModel}) cannot run directly inside ${cloudPlatform} cloud hosting. Connect your PC's GPU tunnel URL in Dashboard -> API & Plugin, set CUSTOM_LLM_BASE_URL, or switch to a cloud model.`
        : "CUSTOM_LLM_BASE_URL is not configured for local/custom LLM hosting.",
      "custom"
    );
  }
  const cleanModel = requestedModel.startsWith("custom:")
    ? requestedModel.slice("custom:".length).trim()
    : isTrainedWeb
    ? process.env.CUSTOM_TRAINED_LLM_MODEL?.trim() || "buildora-web-1.5b-local"
    : process.env.CUSTOM_LLM_MODEL?.trim() || requestedModel || "qwen2.5-coder-7b-local";
  return {
    baseUrl: baseUrl.replace(/\/+$/, ""),
    modelName: cleanModel || "qwen2.5-coder-7b-local",
    apiKey: savedTunnel?.apiKey || process.env.CUSTOM_LLM_API_KEY?.trim() || "local-buildora",
  };
}

async function callCustomChatEndpoint(opts: {
  userId?: string;
  requestedModel: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  jsonSchema?: Record<string, unknown>;
  stream: boolean;
  signal?: AbortSignal;
  skipAutoSpawn?: boolean;
}): Promise<{ res: Response; cfg: { baseUrl: string; modelName: string; apiKey: string } }> {
  const cfg = await resolveCustomEndpointConfig(opts.requestedModel, opts.userId);
  try {
    await ensureLocalCustomLlmReady({
      baseUrl: cfg.baseUrl,
      requestedModel: opts.requestedModel,
      modelName: cfg.modelName,
      signal: opts.signal,
      skipAutoSpawn: opts.skipAutoSpawn,
    });
  } catch (err) {
    if (err instanceof LocalLlmRuntimeError) {
      throw new AiConfigurationError(err.message, "custom");
    }
    throw err;
  }

  const textParts: string[] = [opts.prompt];
  for (const att of opts.attachments ?? []) {
    if (att.textContent) {
      textParts.push(`\n--- Attached file (${att.name}) ---\n${att.textContent}\n`);
    }
  }

  const postCustom = async (useJsonFormat: boolean) =>
    fetch(`${cfg.baseUrl}/chat/completions`, {
      method: "POST",
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${cfg.apiKey}`,
      },
      body: JSON.stringify({
        model: cfg.modelName,
        messages: [
          {
            role: "system",
            content:
              opts.systemInstruction +
              (opts.jsonSchema ? "\nReturn ONLY strict valid JSON object." : ""),
          },
          { role: "user", content: textParts.join("\n") },
        ],
        ...(useJsonFormat && opts.jsonSchema ? { response_format: { type: "json_object" } } : {}),
        temperature: 0.2,
        max_tokens: 8192,
        ...(opts.stream ? { stream: true } : {}),
      }),
      signal: opts.signal,
    });

  let res: Response;
  try {
    res = await postCustom(true);
    if (!res.ok && opts.jsonSchema && (res.status === 400 || res.status === 422)) {
      res = await postCustom(false);
    }
  } catch (err) {
    if (opts.signal?.aborted) {
      throw err;
    }
    if (err instanceof Error && err.name === "TimeoutError") {
      throw new Error(`Custom LLM request timed out (${cfg.baseUrl}): ${err.message}`);
    }
    throw new AiConfigurationError(
      `Local model server unreachable at ${cfg.baseUrl} (${err instanceof Error ? err.message : "offline"}).`,
      "custom"
    );
  }

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Custom LLM error (${res.status}): ${errText.slice(0, 200)}`);
  }

  return { res, cfg };
}

async function invokeCustomOnce(opts: {
  userId?: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  jsonSchema?: Record<string, unknown>;
  signal?: AbortSignal;
  skipAutoSpawn?: boolean;
}): Promise<ModelTextResult> {
  const { res } = await callCustomChatEndpoint({
    userId: opts.userId,
    requestedModel: opts.model,
    systemInstruction: opts.systemInstruction,
    prompt: opts.prompt,
    attachments: opts.attachments,
    jsonSchema: opts.jsonSchema,
    stream: false,
    signal: opts.signal,
    skipAutoSpawn: opts.skipAutoSpawn,
  });

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  return {
    text: json.choices?.[0]?.message?.content ?? "",
    interactionId: null,
    modelUsed: opts.model,
    promptTokens: json.usage?.prompt_tokens ?? 0,
    completionTokens: json.usage?.completion_tokens ?? 0,
    totalTokens: json.usage?.total_tokens ?? 0,
  };
}

function parseOpenCodeTarget(requestedModel: string): {
  endpointUrl: string;
  remoteModel: string;
} {
  const trimmed = requestedModel.trim();
  const isGo = trimmed.startsWith("opencode-go:");
  const customBase = process.env.OPENCODE_BASE_URL?.trim().replace(/\/+$/, "");
  const endpointUrl = customBase
    ? `${customBase}/chat/completions`
    : isGo
    ? "https://opencode.ai/inference/go/v1/chat/completions"
    : "https://opencode.ai/zen/v1/chat/completions";
  const remoteModel = trimmed.replace(/^(?:opencode-go:|opencode:)/, "") || "deepseek-v4.1-flash-free";
  return { endpointUrl, remoteModel };
}

async function callOpenCodeChatEndpoint(opts: {
  userId?: string;
  requestedModel: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  jsonSchema?: Record<string, unknown>;
  stream: boolean;
  sessionId?: string;
  signal?: AbortSignal;
}): Promise<Response> {
  const apiKey = await resolveUserProviderKey(opts.userId ?? "", "opencode");
  if (!apiKey) {
    throw new AiConfigurationError(
      "OPENCODE_API_KEY is not configured in .env.local or Integrations.",
      "opencode"
    );
  }
  const { endpointUrl, remoteModel } = parseOpenCodeTarget(opts.requestedModel);
  const textParts: string[] = [opts.prompt];
  for (const att of opts.attachments ?? []) {
    if (att.textContent) {
      textParts.push(`\n--- Attached file (${att.name}) ---\n${att.textContent}\n`);
    }
  }

  const res = await fetch(endpointUrl, {
    method: "POST",
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
      "x-opencode-session": opts.sessionId?.trim() || "ses_buildora_web",
    },
    body: JSON.stringify({
      model: remoteModel,
      messages: [
        {
          role: "system",
          content:
            opts.systemInstruction +
            (opts.jsonSchema ? "\nReturn ONLY strict valid JSON object." : ""),
        },
        { role: "user", content: textParts.join("\n") },
      ],
      temperature: 0.2,
      max_tokens: 8192,
      ...(opts.stream ? { stream: true } : {}),
    }),
    signal: opts.signal,
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    if (
      res.status === 401 ||
      res.status === 402 ||
      res.status === 403 ||
      /FreeUsageLimitError|Free usage limit reached|balance is empty|doesn't have OpenCode Go/i.test(
        errText
      )
    ) {
      throw new AiConfigurationError(
        `OpenCode API error (${res.status}): ${errText.slice(0, 220)}`,
        "opencode"
      );
    }
    throw new Error(`OpenCode API error (${res.status}): ${errText.slice(0, 220)}`);
  }

  return res;
}

async function invokeOpenCodeOnce(opts: {
  userId: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  jsonSchema?: Record<string, unknown>;
  sessionId?: string;
  signal?: AbortSignal;
}): Promise<ModelTextResult> {
  const res = await callOpenCodeChatEndpoint({
    userId: opts.userId,
    requestedModel: opts.model,
    systemInstruction: opts.systemInstruction,
    prompt: opts.prompt,
    attachments: opts.attachments,
    jsonSchema: opts.jsonSchema,
    stream: false,
    sessionId: opts.sessionId,
    signal: opts.signal,
  });

  const json = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
    usage?: { prompt_tokens?: number; completion_tokens?: number; total_tokens?: number };
  };
  return {
    text: json.choices?.[0]?.message?.content ?? "",
    interactionId: null,
    modelUsed: opts.model,
    promptTokens: json.usage?.prompt_tokens ?? 0,
    completionTokens: json.usage?.completion_tokens ?? 0,
    totalTokens: json.usage?.total_tokens ?? 0,
  };
}

async function* streamOpenAiCompatibleSse(opts: {
  res: Response;
  model: string;
  initialModel: string;
  firstFailure?: string;
  watchdog: { bump: () => void };
  signal?: AbortSignal;
}): AsyncGenerator<
  | { type: "delta"; text: string }
  | {
      type: "completed";
      fullText: string;
      interactionId: null;
      modelUsed: string;
      promptTokens: number;
      completionTokens: number;
      totalTokens: number;
      truncated?: boolean;
      switchedFrom?: string;
      switchReason?: string;
    }
> {
  if (!opts.res.body) {
    throw new Error("Stream returned empty body.");
  }
  opts.watchdog.bump();

  const reader = opts.res.body.getReader();
  const decoder = new TextDecoder();
  let buf = "";
  let fullText = "";
  let promptTokens = 0;
  let completionTokens = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (opts.signal?.aborted) throw new Error("ABORTED_BY_USER");
    opts.watchdog.bump();
    buf += decoder.decode(value, { stream: true });
    const lines = buf.split(/\r?\n/);
    buf = lines.pop() ?? "";
    for (const rawLine of lines) {
      const line = rawLine.trim();
      if (!line.startsWith("data:")) continue;
      const payloadStr = line.slice(5).trim();
      if (!payloadStr || payloadStr === "[DONE]") continue;
      try {
        const parsed = JSON.parse(payloadStr) as {
          choices?: Array<{ delta?: { content?: string } }>;
          usage?: { prompt_tokens?: number; completion_tokens?: number };
        };
        const delta = parsed.choices?.[0]?.delta?.content ?? "";
        if (delta) {
          fullText += delta;
          yield { type: "delta", text: delta };
        }
        if (parsed.usage) {
          promptTokens = parsed.usage.prompt_tokens ?? promptTokens;
          completionTokens = parsed.usage.completion_tokens ?? completionTokens;
        }
      } catch {
        // ignore partial non-JSON lines
      }
    }
  }

  yield {
    type: "completed",
    fullText,
    interactionId: null,
    modelUsed: opts.model,
    promptTokens,
    completionTokens,
    totalTokens: promptTokens + completionTokens,
    ...(opts.model !== opts.initialModel
      ? { switchedFrom: opts.initialModel, switchReason: opts.firstFailure }
      : {}),
  };
}

async function invokeGeminiOnce(opts: {
  userId: string;
  model: string;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  previousInteractionId?: string | null;
  jsonSchema?: Record<string, unknown>;
  signal?: AbortSignal;
}): Promise<ModelTextResult> {
  const apiKey = await resolveUserProviderKey(opts.userId, "gemini");
  if (!apiKey) {
    throw new AiConfigurationError(
      "GEMINI_API_KEY is not configured. Add GEMINI_API_KEY to .env.local or configure Gemini in Dashboard -> Integrations.",
      "gemini"
    );
  }

  const ai = new GoogleGenAI({ apiKey });
  const reqOpts: Parameters<typeof ai.interactions.create>[1] = {
    retries: { strategy: "none" },
    ...(opts.signal ? { signal: opts.signal } : {}),
  };
  let interaction: Awaited<ReturnType<typeof ai.interactions.create>>;

  try {
    const payload = buildGeminiInteractionPayload({
      model: opts.model,
      systemInstruction: opts.systemInstruction,
      prompt: opts.prompt,
      attachments: opts.attachments,
      previousInteractionId: opts.previousInteractionId,
      jsonSchema: opts.jsonSchema,
    });
    interaction = await ai.interactions.create(
      payload as Parameters<typeof ai.interactions.create>[0],
      reqOpts
    );
  } catch (err) {
    if (opts.previousInteractionId && isRetryableInteractionError(err)) {
      const retryPayload = buildGeminiInteractionPayload({
        model: opts.model,
        systemInstruction: opts.systemInstruction,
        prompt: opts.prompt,
        attachments: opts.attachments,
        previousInteractionId: null,
        jsonSchema: opts.jsonSchema,
      });
      interaction = await ai.interactions.create(
        retryPayload as Parameters<typeof ai.interactions.create>[0],
        reqOpts
      );
    } else {
      throw err;
    }
  }

  const status = (interaction as unknown as { status?: string }).status;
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
    modelUsed: opts.model,
    promptTokens: usage?.total_input_tokens ?? 0,
    completionTokens: usage?.total_output_tokens ?? 0,
    totalTokens: usage?.total_tokens ?? 0,
    ...(status === "incomplete" ? { truncated: true } : {}),
  };
}

export async function runTextModel(opts: {
  userId: string;
  requestedModel?: string | null;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  previousInteractionId?: string | null;
  jsonSchema?: Record<string, unknown>;
  allowFailover?: boolean;
  geminiOnly?: boolean;
  includeOpenCode?: boolean;
  sessionId?: string;
  signal?: AbortSignal;
  skipAutoSpawn?: boolean;
}): Promise<ModelTextResult> {
  const { provider: initialProvider, model: initialModel } = normalizeModelId(
    opts.requestedModel
  );
  const candidates = buildFailoverCandidateList(
    opts.requestedModel,
    opts.allowFailover ?? true,
    opts.geminiOnly ?? false,
    opts.includeOpenCode ?? false
  );
  const exhaustedProviders = new Set<
    "gemini" | "openai" | "anthropic" | "opencode" | "custom"
  >();
  const failures: string[] = [];

  const hasImageInputs = (opts.attachments ?? []).some((att) => isImageAttachment(att));
  const perAttemptTimeoutMs = opts.jsonSchema ? DEFAULT_JSON_TIMEOUT_MS : DEFAULT_TEXT_TIMEOUT_MS;
  const retryableGeminiModels: string[] = [];

  const invokeCandidate = async (candidateModel: string): Promise<ModelTextResult> => {
    const { provider, model } = normalizeModelId(candidateModel);
    const attemptSignal = composeAbortSignal(opts.signal, perAttemptTimeoutMs);
    const result =
      provider === "custom"
        ? await invokeCustomOnce({
            userId: opts.userId,
            model,
            systemInstruction: opts.systemInstruction,
            prompt: opts.prompt,
            attachments: opts.attachments,
            jsonSchema: opts.jsonSchema,
            signal: attemptSignal,
            skipAutoSpawn: opts.skipAutoSpawn,
          })
        : provider === "anthropic"
        ? await invokeAnthropicOnce({
            userId: opts.userId,
            model,
            systemInstruction: opts.systemInstruction,
            prompt: opts.prompt,
            attachments: opts.attachments,
            jsonSchema: opts.jsonSchema,
            signal: attemptSignal,
          })
        : provider === "openai"
        ? await invokeOpenAiOnce({
            userId: opts.userId,
            model,
            systemInstruction: opts.systemInstruction,
            prompt: opts.prompt,
            attachments: opts.attachments,
            jsonSchema: opts.jsonSchema,
            signal: attemptSignal,
          })
        : provider === "opencode"
        ? await invokeOpenCodeOnce({
            userId: opts.userId,
            model,
            systemInstruction: opts.systemInstruction,
            prompt: opts.prompt,
            attachments: opts.attachments,
            jsonSchema: opts.jsonSchema,
            sessionId: opts.sessionId,
            signal: attemptSignal,
          })
        : await invokeGeminiOnce({
            userId: opts.userId,
            model,
            systemInstruction: opts.systemInstruction,
            prompt: opts.prompt,
            attachments: opts.attachments,
            previousInteractionId:
              model === initialModel ? opts.previousInteractionId : null,
            jsonSchema: opts.jsonSchema,
            signal: attemptSignal,
          });
    if (model !== initialModel) {
      return {
        ...result,
        switchedFrom: initialModel,
        switchReason: failures[0] || "Primary model unavailable",
      };
    }
    return result;
  };

  for (const candidateModel of candidates) {
    if (opts.signal?.aborted) {
      throw new Error("ABORTED_BY_USER");
    }
    const { provider, model } = normalizeModelId(candidateModel);
    if (exhaustedProviders.has(provider)) {
      continue;
    }
    if (hasImageInputs && (provider === "opencode" || provider === "custom")) {
      continue;
    }

    try {
      return await invokeCandidate(candidateModel);
    } catch (err) {
      if (opts.signal?.aborted || (err instanceof Error && err.message === "ABORTED_BY_USER")) {
        throw err;
      }
      failures.push(summarizeProviderError(model, err));
      if (isAccountWideFailure(err)) {
        exhaustedProviders.add(provider);
      } else if (provider === "gemini" && isTransientCapacityError(err)) {
        retryableGeminiModels.push(candidateModel);
      }
    }
  }

  // Second-wave short backoff retry on healthy Gemini models that returned transient 503/429
  if (retryableGeminiModels.length > 0 && !exhaustedProviders.has("gemini")) {
    await sleepWithAbort(1500 + Math.floor(Math.random() * 500), opts.signal);
    for (const candidateModel of retryableGeminiModels.slice(0, 3)) {
      if (opts.signal?.aborted) throw new Error("ABORTED_BY_USER");
      try {
        return await invokeCandidate(candidateModel);
      } catch (err) {
        if (opts.signal?.aborted || (err instanceof Error && err.message === "ABORTED_BY_USER")) {
          throw err;
        }
      }
    }
  }

  throw new AiConfigurationError(
    formatModelExhaustionMessage({
      requestedModel: opts.requestedModel ?? initialModel,
      allowFailover: opts.allowFailover ?? true,
      failures,
      cloudHost: getCloudHostPlatform(),
      geminiOnly: opts.geminiOnly ?? false,
    }),
    opts.geminiOnly ? "gemini" : initialProvider
  );
}

export async function* streamTextModel(opts: {
  userId: string;
  requestedModel?: string | null;
  systemInstruction: string;
  prompt: string;
  attachments?: MultimodalAttachment[];
  previousInteractionId?: string | null;
  allowFailover?: boolean;
  geminiOnly?: boolean;
  includeOpenCode?: boolean;
  sessionId?: string;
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
      truncated?: boolean;
      switchedFrom?: string;
      switchReason?: string;
    }
> {
  const { provider: initialProvider, model: initialModel } = normalizeModelId(
    opts.requestedModel
  );
  const candidates = buildFailoverCandidateList(
    opts.requestedModel,
    opts.allowFailover ?? true,
    opts.geminiOnly ?? false,
    opts.includeOpenCode ?? false
  );
  const exhaustedProviders = new Set<
    "gemini" | "openai" | "anthropic" | "opencode" | "custom"
  >();
  const failures: string[] = [];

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

  const hasImageInputs = (opts.attachments ?? []).some((att) => isImageAttachment(att));
  const retryableGeminiStreamModels: string[] = [];

  for (const candidateModel of candidates) {
    if (opts.signal?.aborted) {
      throw new Error("ABORTED_BY_USER");
    }
    const { provider, model } = normalizeModelId(candidateModel);
    if (exhaustedProviders.has(provider)) {
      continue;
    }
    if (hasImageInputs && (provider === "opencode" || provider === "custom")) {
      continue;
    }

    if (provider === "custom" || provider === "opencode") {
      let emittedDelta = false;
      const watchdog = createStreamWatchdog(opts.signal);
      try {
        const res =
          provider === "opencode"
            ? await callOpenCodeChatEndpoint({
                userId: opts.userId,
                requestedModel: model,
                systemInstruction: opts.systemInstruction,
                prompt: opts.prompt,
                attachments: opts.attachments,
                stream: true,
                sessionId: opts.sessionId,
                signal: watchdog.signal,
              })
            : (
                await callCustomChatEndpoint({
                  userId: opts.userId,
                  requestedModel: model,
                  systemInstruction: opts.systemInstruction,
                  prompt: opts.prompt,
                  attachments: opts.attachments,
                  stream: true,
                  signal: watchdog.signal,
                })
              ).res;

        for await (const chunk of streamOpenAiCompatibleSse({
          res,
          model,
          initialModel,
          firstFailure: failures[0],
          watchdog,
          signal: opts.signal,
        })) {
          if (chunk.type === "delta") {
            emittedDelta = true;
            yield chunk;
          } else {
            yield chunk;
            return;
          }
        }
      } catch (err) {
        if (opts.signal?.aborted || (err instanceof Error && err.message === "ABORTED_BY_USER")) {
          throw err;
        }
        if (!emittedDelta) {
          failures.push(summarizeProviderError(model, err));
          if (isAccountWideFailure(err)) exhaustedProviders.add(provider);
          continue;
        }
        throw err;
      } finally {
        watchdog.dispose();
      }
    }

    if (provider === "openai" || provider === "anthropic") {
      try {
        const attemptSignal = composeAbortSignal(opts.signal, DEFAULT_TEXT_TIMEOUT_MS);
        const result =
          provider === "anthropic"
            ? await invokeAnthropicOnce({
                userId: opts.userId,
                model,
                systemInstruction: opts.systemInstruction,
                prompt: opts.prompt,
                attachments: opts.attachments,
                signal: attemptSignal,
              })
            : await invokeOpenAiOnce({
                userId: opts.userId,
                model,
                systemInstruction: opts.systemInstruction,
                prompt: opts.prompt,
                attachments: opts.attachments,
                signal: attemptSignal,
              });

        yield { type: "delta", text: result.text };
        yield {
          type: "completed",
          fullText: result.text,
          interactionId: null,
          modelUsed: result.modelUsed,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          totalTokens: result.totalTokens,
          ...(model !== initialModel
            ? { switchedFrom: initialModel, switchReason: failures[0] }
            : {}),
        };
        return;
      } catch (err) {
        if (opts.signal?.aborted || (err instanceof Error && err.message === "ABORTED_BY_USER")) {
          throw err;
        }
        failures.push(summarizeProviderError(model, err));
        if (isAccountWideFailure(err)) {
          exhaustedProviders.add(provider);
        }
        continue;
      }
    }

    // Gemini streaming path with automatic stale-interaction retry & failover
    const apiKey = await resolveUserProviderKey(opts.userId, "gemini");
    if (!apiKey) {
      failures.push(`${model}: GEMINI_API_KEY missing`);
      exhaustedProviders.add("gemini");
      continue;
    }

    const ai = new GoogleGenAI({ apiKey });
    const interactionIdAttempts =
      model === initialModel && opts.previousInteractionId
        ? [opts.previousInteractionId, null]
        : [null];

    let geminiFailedBeforeDelta = false;

    for (const prevId of interactionIdAttempts) {
      let fullText = "";
      let interactionId: string | null = null;
      let promptTokens = 0;
      let completionTokens = 0;
      let totalTokens = 0;
      let streamCompleted = false;
      let truncated = false;
      geminiFailedBeforeDelta = false;
      const watchdog = createStreamWatchdog(opts.signal);

      try {
        const payload = buildGeminiInteractionPayload({
          model,
          systemInstruction: opts.systemInstruction,
          prompt: opts.prompt,
          attachments: opts.attachments,
          previousInteractionId: prevId,
          stream: true,
        });
        const stream = (await ai.interactions.create(
          payload as Parameters<typeof ai.interactions.create>[0],
          {
            retries: { strategy: "none" },
            signal: watchdog.signal,
          }
        )) as AsyncIterable<StreamEvent>;
        watchdog.bump();

        for await (const event of stream) {
          if (opts.signal?.aborted) {
            throw new Error("ABORTED_BY_USER");
          }
          watchdog.bump();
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
          } else if (
            (event.event_type === "interaction.completed" ||
              event.event_type === "interaction.incomplete") &&
            event.interaction
          ) {
            streamCompleted = true;
            if (
              event.event_type === "interaction.incomplete" ||
              event.interaction.status === "incomplete"
            ) {
              truncated = true;
            }
            interactionId = event.interaction.id ?? null;
            promptTokens = event.interaction.usage?.total_input_tokens ?? 0;
            completionTokens = event.interaction.usage?.total_output_tokens ?? 0;
            totalTokens = event.interaction.usage?.total_tokens ?? 0;
          }
        }

        if (!streamCompleted && !fullText.trim()) {
          throw new Error("Gemini stream ended without output.");
        }

        yield {
          type: "completed",
          fullText,
          interactionId,
          modelUsed: model,
          promptTokens,
          completionTokens,
          totalTokens,
          ...(truncated ? { truncated: true } : {}),
          ...(model !== initialModel
            ? { switchedFrom: initialModel, switchReason: failures[0] }
            : {}),
        };
        return;
      } catch (err) {
        if (opts.signal?.aborted || (err instanceof Error && err.message === "ABORTED_BY_USER")) {
          throw err;
        }
        // Only fall back cleanly if no tokens have been streamed to the client yet
        if (!fullText) {
          geminiFailedBeforeDelta = true;
          if (prevId && isRetryableInteractionError(err)) {
            continue;
          }
          failures.push(summarizeProviderError(model, err));
          if (isAccountWideFailure(err)) {
            exhaustedProviders.add("gemini");
          } else if (isTransientCapacityError(err)) {
            retryableGeminiStreamModels.push(model);
          }
          break;
        }
        throw err;
      } finally {
        watchdog.dispose();
      }
    }

    if (geminiFailedBeforeDelta) {
      continue;
    }
  }

  // Second-wave non-streaming backoff retry if all Gemini streams hit transient 503/429
  if (retryableGeminiStreamModels.length > 0 && !exhaustedProviders.has("gemini")) {
    await sleepWithAbort(1500 + Math.floor(Math.random() * 500), opts.signal);
    for (const model of retryableGeminiStreamModels.slice(0, 3)) {
      if (opts.signal?.aborted) throw new Error("ABORTED_BY_USER");
      try {
        const attemptSignal = composeAbortSignal(opts.signal, DEFAULT_TEXT_TIMEOUT_MS);
        const result = await invokeGeminiOnce({
          userId: opts.userId,
          model,
          systemInstruction: opts.systemInstruction,
          prompt: opts.prompt,
          attachments: opts.attachments,
          previousInteractionId: null,
          signal: attemptSignal,
        });
        yield { type: "delta", text: result.text };
        yield {
          type: "completed",
          fullText: result.text,
          interactionId: result.interactionId,
          modelUsed: model,
          promptTokens: result.promptTokens,
          completionTokens: result.completionTokens,
          totalTokens: result.totalTokens,
          ...(result.truncated ? { truncated: true } : {}),
          ...(model !== initialModel
            ? { switchedFrom: initialModel, switchReason: failures[0] }
            : {}),
        };
        return;
      } catch (err) {
        if (opts.signal?.aborted || (err instanceof Error && err.message === "ABORTED_BY_USER")) {
          throw err;
        }
      }
    }
  }

  throw new AiConfigurationError(
    formatModelExhaustionMessage({
      requestedModel: opts.requestedModel ?? initialModel,
      allowFailover: opts.allowFailover ?? true,
      failures,
      cloudHost: getCloudHostPlatform(),
      geminiOnly: opts.geminiOnly ?? false,
    }),
    opts.geminiOnly ? "gemini" : initialProvider
  );
}
