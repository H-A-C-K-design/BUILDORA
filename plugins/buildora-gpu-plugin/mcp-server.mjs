#!/usr/bin/env node
/**
 * Zero-dependency stdio MCP server for Buildora GPU AI Gateway.
 * Exposes `buildora_gpu_list_models`, `buildora_gpu_chat`, and `buildora_gpu_generate_website`.
 */
import readline from "node:readline";

const API_BASE = (process.env.BUILDORA_API_URL || "http://localhost:8088/v1").replace(/\/+$/, "");
const API_KEY = (process.env.BUILDORA_API_KEY || "").trim();
const DEFAULT_MODEL = process.env.BUILDORA_MODEL || "buildora-web-1.5b-local";

function authHeaders() {
  if (!API_KEY) {
    throw new Error("BUILDORA_API_KEY is not set. Configure your partner API credential.");
  }
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${API_KEY}`,
  };
}

const TOOLS = [
  {
    name: "buildora_gpu_list_models",
    description: "List active GPU models available through the Buildora NGINX/API gateway.",
    inputSchema: { type: "object", properties: {}, additionalProperties: false },
  },
  {
    name: "buildora_gpu_chat",
    description: "Run chat or code completion inference against the Buildora GPU gateway.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "User prompt or coding instruction" },
        system: { type: "string", description: "Optional system prompt" },
        model: { type: "string", description: "Optional model id (default BUILDORA_MODEL)" },
        temperature: { type: "number", description: "Sampling temperature (0..1)" },
      },
      required: ["prompt"],
    },
  },
  {
    name: "buildora_gpu_generate_website",
    description: "Generate structured multi-component React/TSX or HTML/CSS website files via Buildora GPU.",
    inputSchema: {
      type: "object",
      properties: {
        prompt: { type: "string", description: "Website description & features to build" },
        model: { type: "string", description: "Model ID (buildora-web-1.5b-local or qwen2.5-coder-7b-local)" },
      },
      required: ["prompt"],
    },
  },
];

async function handleToolCall(name, args = {}) {
  if (name === "buildora_gpu_list_models") {
    const res = await fetch(`${API_BASE}/models`, {
      headers: authHeaders(),
      signal: AbortSignal.timeout(10_000),
    });
    const text = await res.text();
    if (!res.ok) throw new Error(`HTTP ${res.status}: ${text}`);
    return text;
  }

  if (name === "buildora_gpu_chat" || name === "buildora_gpu_generate_website") {
    const sys =
      name === "buildora_gpu_generate_website"
        ? "You are the Buildora AI Engineering Engine. Output structured <buildora_file path=\"...\" action=\"upsert\">...</buildora_file> blocks using modular components and valid lucide-react icons."
        : String(args.system || "You are a helpful full-stack engineering assistant.");

    const res = await fetch(`${API_BASE}/chat/completions`, {
      method: "POST",
      headers: authHeaders(),
      body: JSON.stringify({
        model: args.model || DEFAULT_MODEL,
        temperature: typeof args.temperature === "number" ? args.temperature : 0.2,
        messages: [
          { role: "system", content: sys },
          { role: "user", content: String(args.prompt || "") },
        ],
      }),
      signal: AbortSignal.timeout(120_000),
    });
    const json = await res.json();
    if (!res.ok) {
      throw new Error(json?.error?.message || `HTTP ${res.status}`);
    }
    return json?.choices?.[0]?.message?.content || JSON.stringify(json);
  }

  throw new Error(`Unknown tool: ${name}`);
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });

function writeMessage(msg) {
  process.stdout.write(`${JSON.stringify(msg)}\n`);
}

rl.on("line", async (line) => {
  const trimmed = line.trim();
  if (!trimmed) return;
  let req;
  try {
    req = JSON.parse(trimmed);
  } catch {
    return;
  }
  const { id, method, params } = req;
  if (id === undefined) return;

  try {
    if (method === "initialize") {
      writeMessage({
        jsonrpc: "2.0",
        id,
        result: {
          protocolVersion: "2024-11-05",
          capabilities: { tools: {} },
          serverInfo: { name: "buildora-gpu-plugin", version: "1.0.0" },
        },
      });
      return;
    }

    if (method === "tools/list") {
      writeMessage({ jsonrpc: "2.0", id, result: { tools: TOOLS } });
      return;
    }

    if (method === "tools/call") {
      const text = await handleToolCall(params?.name, params?.arguments);
      writeMessage({
        jsonrpc: "2.0",
        id,
        result: { content: [{ type: "text", text: String(text) }] },
      });
      return;
    }

    writeMessage({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `Method not implemented: ${method}` },
    });
  } catch (err) {
    writeMessage({
      jsonrpc: "2.0",
      id,
      result: {
        isError: true,
        content: [{ type: "text", text: err instanceof Error ? err.message : String(err) }],
      },
    });
  }
});
