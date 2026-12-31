import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import assert from "node:assert/strict";
import * as esbuild from "esbuild";
import { encryptSecret, decryptSecret, maskSecret } from "../src/lib/crypto.ts";
import { runStaticSecurityScan, computeOverallRisk } from "../src/lib/security/scanner.ts";
import {
  bundleProjectPreview,
  validateLucideImports,
  validateUndeclaredIdentifiers,
} from "../src/lib/preview/bundler.ts";
import {
  applyAnswersToRequirements,
  buildBaseRequirements,
  buildDeterministicPlan,
  buildDynamicClarificationQuestions,
  classifyPromptIntent,
  computeCompletenessStatus,
  detectProjectCategory,
} from "../src/lib/architect/engine.ts";
import {
  buildCatalogImportContext,
  matchBuildoraCatalogForPrompt,
  resolveCatalogFilesToMaterialize,
  searchBuildoraCatalog,
} from "../src/lib/architect/catalog-matcher.ts";
import { createZipBuffer } from "../src/lib/projects/zip.ts";
import {
  CREDIT_PLANS,
  CREDIT_RESET_HOURS,
  CREDIT_RESET_WINDOW_MS,
  deductCreditInWindow,
  evaluateCreditWindow,
  formatCreditExhaustedMessage,
  formatResetCountdown,
  getCreditPlan,
  getPlanCredits,
  MAX_WINDOW_CREDITS,
} from "../src/lib/credits.ts";
import {
  buildPlanUpiQr,
  generateUpiOrderId,
  getPlanAmountInPaise,
  getUpiGatewayConfig,
  hashTransactionKey,
  isValidUtr,
  normalizeUtr,
} from "../src/lib/payments/upi.ts";
import {
  COMPONENT_CATALOG,
  COMPONENT_CATEGORIES,
} from "../src/lib/editor/component-catalog.ts";
import {
  ANIMATION_CATALOG,
  ANIMATION_CATEGORIES,
} from "../src/lib/editor/animation-catalog.ts";
import {
  INSPIRATION_SITES,
  JITTER_TEMPLATES_URL,
  MOTION_TEMPLATE_CATEGORIES,
  MOTION_TEMPLATES,
} from "../src/lib/editor/motion-templates.ts";
import {
  MOTION_PACK_ITEMS,
  MOTION_PACK_META,
} from "../src/lib/editor/motion-packs.ts";
import {
  BOLT_PROMPT_PROFILES,
  computeLineDiff,
  detectStarterStack,
  formatInspectedElementPrompt,
  getBoltPromptProfile,
  isFileLocked,
  normalizeLockedPaths,
  searchWorkspaceFiles,
} from "../src/lib/workbench/bolt-features.ts";
import {
  buildBaseMonacoExtraLibs,
  collectExtraPackageDeclarations,
  getMonacoLanguage,
  toMonacoModelPath,
} from "../src/lib/editor/monaco-libs.ts";
import {
  GEMINI_DEFAULT_MODEL,
  HYBRID_MIX_MODEL_ID,
  isHybridMixModel,
  normalizeModelId,
  buildFailoverCandidateList,
  formatModelExhaustionMessage,
} from "../src/lib/ai/models.ts";
import {
  evaluateCredentialAccess,
  generatePartnerApiKey,
  sanitizeApiCredential,
  type ApiCredentialRecord,
} from "../src/lib/security/api-key-core.ts";
import {
  ensureLocalCustomLlmReady,
  getActiveTrainingLock,
  isLoopbackUrl,
  LocalLlmRuntimeError,
} from "../src/lib/ai/local-runtime.ts";
import {
  sanitizeDownloadFilename,
  sanitizeRelativeProjectPath,
  validateGithubRepoUrl,
} from "../src/lib/security/paths.ts";
import {
  assertSafeExternalHttpUrl,
  assertSafeExternalPgUrl,
} from "../src/lib/security/network.ts";
import {
  buildAutoFixUserPrompt,
  buildRepairPrompt,
  extractImportedSiblingPaths,
  extractRepairedFileCode,
  groupErrorsByFile,
  isLikelyTruncatedSource,
} from "../src/lib/ai/code-repair.ts";
import {
  ANTIGRAVITY_BUILDER_STYLE_RULES,
  ANTIGRAVITY_PLANNER_INSTRUCTION,
  BUILDORA_DEVELOPER_SYSTEM_PROMPT,
  POSITIVE_API_SYSTEM_PROMPT,
  POSITIVE_EXPLANATION_STYLE_RULES,
  SCREENSHOT_ANALYSIS_RULES,
  WEBSITE_DETAIL_SPEC,
  applyPositiveApiSystemPrompt,
  buildConversationHistoryContext,
  buildWorkspaceFilesContext,
  formatFinalAssistantResponse,
} from "../src/lib/ai/prompt-context.ts";
import {
  EXACT_HOMEPAGE_REPLICA_SKILL,
  HOMEPAGE_IMAGE_DETAIL_SKILL,
  WEB_DESIGN_SKILL_DEFINITIONS,
  buildWebDesignSkillPrompt,
  detectWebDesignMode,
} from "../src/lib/ai/web-design-skills.ts";
import {
  WEBSITE_CATEGORY_BLUEPRINTS,
  buildCategoryDesignPrompt,
  resolveWebsiteCategoryBlueprint,
} from "../src/lib/ai/category-design-engine.ts";
import { buildProjectMemoryDigest } from "../src/lib/ai/project-context.ts";
import {
  runWorkspaceValidationAudit,
  validateDependencies,
  validateGeneratedFilePath,
} from "../src/lib/ai/validation-engine.ts";
import {
  consumeImagesInWindow,
  evaluateImageQuotaWindow,
  formatImageQuotaExhaustedMessage,
  IMAGE_RESET_WINDOW_MS,
  MAX_WINDOW_IMAGES,
} from "../src/lib/image-quota.ts";
import {
  isAllowedImageMimeType,
  isImageAttachment,
  normalizeImageMimeType,
  stripDataUrlPrefix,
} from "../src/lib/image-attachments.ts";
import {
  checkAccountLockout,
  checkRateLimit,
  clearFailedLoginAttempts,
  rateLimitHeaders,
  recordFailedLoginAttempt,
} from "../src/lib/security/rate-limit.ts";

test("Model router resolves Gemini 4, OpenAI, and Anthropic Claude models", () => {
  assert.deepEqual(normalizeModelId("gemini-4-hydrogen"), {
    provider: "gemini",
    model: "gemini-4-hydrogen",
  });
  assert.deepEqual(normalizeModelId("gpt-4.1"), {
    provider: "openai",
    model: "gpt-4.1",
  });
  assert.deepEqual(normalizeModelId("claude-sonnet-4-5"), {
    provider: "anthropic",
    model: "claude-sonnet-4-5",
  });
  assert.deepEqual(normalizeModelId("gemini-2.0-flash"), {
    provider: "gemini",
    model: "gemini-4-hydrogen",
  });
});

test("Failover candidate router prioritizes healthy Gemini fallback and cross-provider backups", () => {
  const fromOpenAi = buildFailoverCandidateList("gpt-4.1");
  assert.equal(fromOpenAi[0], "gpt-4.1");
  assert.equal(fromOpenAi[1], "gemini-3.5-flash-lite");
  assert.equal(fromOpenAi.includes("claude-sonnet-4-6"), true);
  assert.equal(new Set(fromOpenAi).size, fromOpenAi.length);

  const fromAnthropic = buildFailoverCandidateList("claude-sonnet-5-6");
  assert.equal(fromAnthropic[0], "claude-sonnet-5-6");
  assert.equal(fromAnthropic[1], "gemini-3.5-flash-lite");

  assert.deepEqual(normalizeModelId("claude-future-preview"), {
    provider: "anthropic",
    model: "claude-sonnet-5-6",
  });

  const fromGemini = buildFailoverCandidateList("gemini-4-neon");
  assert.equal(fromGemini[0], "gemini-4-neon");
  assert.equal(fromGemini[1], "gemini-3.5-flash-lite");

  assert.deepEqual(normalizeModelId("qwen2.5-coder-7b-local"), {
    provider: "custom",
    model: "qwen2.5-coder-7b-local",
  });
  assert.deepEqual(normalizeModelId("buildora-web-1.5b-local"), {
    provider: "custom",
    model: "buildora-web-1.5b-local",
  });
  assert.equal(isHybridMixModel(HYBRID_MIX_MODEL_ID), true);
  assert.equal(isHybridMixModel("gemini-3.5-flash-lite"), false);
  assert.deepEqual(normalizeModelId(HYBRID_MIX_MODEL_ID), {
    provider: "gemini",
    model: "gemini-3.5-flash-lite",
  });
  assert.equal(isLoopbackUrl("http://127.0.0.1:8090/v1"), true);
  assert.equal(isLoopbackUrl("http://localhost:8090/v1"), true);
  assert.equal(isLoopbackUrl("https://llm.example.com/v1"), false);

  assert.deepEqual(
    buildFailoverCandidateList("qwen2.5-coder-7b-local", false),
    ["qwen2.5-coder-7b-local"]
  );
  assert.equal(
    buildFailoverCandidateList("qwen2.5-coder-7b-local", true).includes("gemini-3.5-flash-lite"),
    true
  );

  const strictGpuErr = formatModelExhaustionMessage({
    requestedModel: "qwen2.5-coder-7b-local",
    allowFailover: false,
    failures: ["qwen2.5-coder-7b-local: local GPU is busy running QLoRA training"],
  });
  assert.equal(strictGpuErr.includes("Turn Auto-Fallback On"), true);
  assert.equal(strictGpuErr.includes("Dashboard -> Integrations"), false);

  const renderExhaustErr = formatModelExhaustionMessage({
    requestedModel: "gemini-3.5-flash-lite",
    allowFailover: true,
    failures: ["gemini-3.5-flash-lite: unauthorized key"],
    cloudHost: "Render",
    geminiOnly: true,
  });
  assert.equal(renderExhaustErr.includes("temporarily busy or rate-limited"), true);
  assert.equal(renderExhaustErr.includes("Render Environment Variables"), true);

  const geminiOnlyChain = buildFailoverCandidateList("qwen2.5-coder-7b-local", true, true);
  assert.equal(geminiOnlyChain[0], GEMINI_DEFAULT_MODEL);
  assert.equal(geminiOnlyChain.every((m) => m.startsWith("gemini-")), true);
  assert.equal(geminiOnlyChain.includes("gemini-3.8-flash"), true);
  assert.equal(geminiOnlyChain.includes("gemini-4-helium"), true);
  assert.equal(
    geminiOnlyChain.indexOf("gemini-3.8-flash") < geminiOnlyChain.indexOf("gemini-4-neon"),
    true
  );
  assert.equal(
    geminiOnlyChain.indexOf("gemini-4-helium") < geminiOnlyChain.indexOf("gemini-4-carbon"),
    true
  );

  assert.deepEqual(normalizeModelId("opencode:deepseek-v4.1-flash-free"), {
    provider: "opencode",
    model: "opencode:deepseek-v4.1-flash-free",
  });
  assert.deepEqual(normalizeModelId("opencode-go:deepseek-v4.1-flash"), {
    provider: "opencode",
    model: "opencode-go:deepseek-v4.1-flash",
  });
  const withOpenCode = buildFailoverCandidateList("qwen2.5-coder-7b-local", true, true, true);
  assert.equal(withOpenCode[0], GEMINI_DEFAULT_MODEL);
  assert.equal(withOpenCode.includes("opencode:deepseek-v4.1-flash-free"), true);
});

test("Bundler reconciles named-only and default-only component exports across modules", async () => {
  const mixed = await bundleProjectPreview(
    [
      {
        path: "src/components/Reveal.tsx",
        language: "typescript",
        content: `import React from "react";
export function Reveal({ children }: { children: React.ReactNode }) {
  return <div className="reveal">{children}</div>;
}`,
      },
      {
        path: "src/components/Badge.tsx",
        language: "typescript",
        content: `import React from "react";
export default function Badge() {
  return <span>Pro</span>;
}`,
      },
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react";
import Reveal from "./components/Reveal";
import { Badge } from "./components/Badge";
export default function App() {
  return <Reveal><Badge /></Reveal>;
}`,
      },
    ],
    "ExportShimApp"
  );

  assert.equal(mixed.success, true, `Bundler failed: ${JSON.stringify(mixed.errors)}`);
  assert.equal(mixed.errors.length, 0);
});

test("Partner API key generator hashes credentials safely and enforces revocation, expiry, model scope, and RPM limits", () => {
  const { rawKey, keyHash, keyPrefix } = generatePartnerApiKey();
  assert.equal(rawKey.startsWith("bld_live_"), true);
  assert.equal(keyHash.length, 64);
  assert.equal(keyPrefix.includes("••••"), true);
  assert.equal(keyHash.includes(rawKey), false);

  const baseRecord: ApiCredentialRecord = {
    id: `key_test_${Date.now()}`,
    user_id: "user_1",
    label: "Partner Test",
    partner_name: "External Dev",
    key_prefix: keyPrefix,
    key_hash: keyHash,
    allowed_models: ["buildora-web-1.5b-local"],
    rate_limit_rpm: 2,
    requests_used: 0,
    active: true,
    expires_at: null,
    last_used_at: null,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  const dto = sanitizeApiCredential(baseRecord);
  assert.equal("key_hash" in dto, false);

  // Valid model & within 2 req/min limit
  assert.equal(
    evaluateCredentialAccess({ record: baseRecord, requestedModel: "buildora-web-1.5b-local" }).ok,
    true
  );
  assert.equal(
    evaluateCredentialAccess({ record: baseRecord, requestedModel: "buildora-web-1.5b-local" }).ok,
    true
  );
  // 3rd call hits RPM limit (429)
  const rpmDenied = evaluateCredentialAccess({
    record: baseRecord,
    requestedModel: "buildora-web-1.5b-local",
  });
  assert.equal(rpmDenied.ok, false);
  if (!rpmDenied.ok) assert.equal(rpmDenied.status, 429);

  // Disallowed model check
  const wrongModel = evaluateCredentialAccess({
    record: baseRecord,
    requestedModel: "qwen2.5-coder-7b-local",
    skipRateLimit: true,
  });
  assert.equal(wrongModel.ok, false);
  if (!wrongModel.ok) assert.equal(wrongModel.status, 403);

  // Revoked check
  const revoked = evaluateCredentialAccess({
    record: { ...baseRecord, active: false },
    skipRateLimit: true,
  });
  assert.equal(revoked.ok, false);
  if (!revoked.ok) assert.equal(revoked.status, 403);

  // Expired check
  const expired = evaluateCredentialAccess({
    record: { ...baseRecord, expires_at: "2020-01-01T00:00:00.000Z" },
    skipRateLimit: true,
  });
  assert.equal(expired.ok, false);
  if (!expired.ok) assert.equal(expired.status, 403);
});

test("Cloud host guardrail blocks loopback local GPU spawns on Render as well as Vercel", async () => {
  const prevRender = process.env.RENDER;
  process.env.RENDER = "true";
  try {
    await assert.rejects(
      () =>
        ensureLocalCustomLlmReady({
          baseUrl: "http://127.0.0.1:8090/v1",
          requestedModel: "buildora-web-1.5b-local",
          modelName: "buildora-web-1.5b-local",
        }),
      (err: unknown) =>
        err instanceof LocalLlmRuntimeError && err.message.includes("from Render cloud")
    );
  } finally {
    if (prevRender !== undefined) process.env.RENDER = prevRender;
    else delete process.env.RENDER;
  }

  await assert.rejects(
    () =>
      ensureLocalCustomLlmReady({
        baseUrl: "http://127.0.0.1:18999/v1",
        requestedModel: "buildora-web-1.5b-local",
        modelName: "buildora-web-1.5b-local",
        skipAutoSpawn: true,
      }),
    (err: unknown) =>
      err instanceof LocalLlmRuntimeError && err.message.includes("skipping auto-spawn")
  );
  await assert.rejects(() => assertSafeExternalHttpUrl("http://example.com"));
  await assert.rejects(() => assertSafeExternalHttpUrl("https://127.0.0.1:8088"));
  await assert.rejects(() => assertSafeExternalHttpUrl("https://169.254.169.254/latest"));
  await assert.rejects(() => assertSafeExternalHttpUrl("https://localhost:8088"));
  await assert.rejects(() => assertSafeExternalHttpUrl("https://gpu.internal/v1"));
});

test("Serverless guardrail blocks loopback custom LLM URLs explicitly", async () => {
  const prevVercel = process.env.VERCEL;
  process.env.VERCEL = "1";
  await assert.rejects(
    () =>
      ensureLocalCustomLlmReady({
        baseUrl: "http://127.0.0.1:8090/v1",
        requestedModel: "qwen2.5-coder-7b-local",
        modelName: "qwen2.5-coder-7b-local",
      }),
    (err: unknown) =>
      err instanceof LocalLlmRuntimeError && err.message.includes("cannot be reached from Vercel")
  );
  if (prevVercel !== undefined) process.env.VERCEL = prevVercel;
  else delete process.env.VERCEL;
});

test("AES-256-GCM fails closed without ENCRYPTION_KEY and encrypts/decrypts with strong key", () => {
  const prev = process.env.ENCRYPTION_KEY;
  delete process.env.ENCRYPTION_KEY;
  assert.throws(() => encryptSecret("secret-value"), /ENCRYPTION_KEY/);

  process.env.ENCRYPTION_KEY = "short";
  assert.throws(() => encryptSecret("secret-value"), /ENCRYPTION_KEY/);

  process.env.ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef";
  const secret = "postgresql://user:supersecret@db.example.com:5432/prod";
  const encrypted = encryptSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(encrypted.split(".").length, 3);
  assert.equal(decryptSecret(encrypted), secret);
  assert.equal(maskSecret(secret).includes("supersecret"), false);
  if (prev !== undefined) process.env.ENCRYPTION_KEY = prev;
  else delete process.env.ENCRYPTION_KEY;
});

test("Static security scanner detects vulnerabilities and redacts secret snippets", () => {
  const sampleGoogleKey = ["AIzaSyD", "1234567890ABCDEFGHIJKLMNOPQRSTUV"].join("");
  const vulnerable = [
    {
      path: "src/api.ts",
      language: "typescript",
      content: `const apiKey = "${sampleGoogleKey}";\nconst q = pool.query(\`SELECT * FROM users WHERE id = \${userId}\`);`,
    },
  ];
  const findings = runStaticSecurityScan(vulnerable);
  assert.equal(findings.length >= 2, true);
  assert.equal(findings.some((f) => f.severity === "critical" && f.confidence === "confirmed"), true);
  assert.equal(findings.some((f) => f.category === "SQL Injection" && f.confidence === "confirmed"), true);
  assert.equal(findings.every((f) => !(f.codeSnippet ?? "").includes(sampleGoogleKey)), true);
  assert.equal(computeOverallRisk(findings), "critical");

  const clean = [
    {
      path: "src/safe.ts",
      language: "typescript",
      content: `export async function getUser(pool: any, id: string) { return pool.query("SELECT id FROM users WHERE id = $1", [id]); }`,
    },
  ];
  assert.equal(runStaticSecurityScan(clean).length, 0);
  assert.equal(computeOverallRisk([]), "clean");
});

test("Path sanitizer, ZIP exporter, GitHub URL validator, SSRF guard, and rate limiter enforce security bounds", async () => {
  assert.equal(sanitizeRelativeProjectPath("/src/App.tsx"), "src/App.tsx");
  assert.throws(() => sanitizeRelativeProjectPath("../../etc/passwd"));
  assert.throws(() => sanitizeRelativeProjectPath("src\\..\\evil.ts"));
  assert.throws(() => createZipBuffer([{ path: "../../evil.txt", content: "x" }]));
  assert.equal(sanitizeDownloadFilename('my-app"; evil'), "my-appevil");

  assert.deepEqual(validateGithubRepoUrl("https://github.com/vercel/next.js"), {
    owner: "vercel",
    repo: "next.js",
  });
  assert.throws(() => validateGithubRepoUrl("https://evil.com/github.com/a/b"));
  assert.throws(() => validateGithubRepoUrl("http://github.com/a/b"));

  await assert.rejects(() => assertSafeExternalPgUrl("postgresql://u:p@127.0.0.1:5432/db"));
  await assert.rejects(() => assertSafeExternalPgUrl("postgresql://u:p@169.254.169.254:5432/db"));
  await assert.rejects(() => assertSafeExternalPgUrl("postgresql://u:p@localhost:5432/db"));
  await assert.rejects(() => assertSafeExternalPgUrl("http://1.1.1.1/not-postgres"));

  const key = `test-rl-${Date.now()}`;
  assert.equal(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed, true);
  assert.equal(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed, true);
  assert.equal(checkRateLimit({ key, limit: 2, windowMs: 10_000 }).allowed, false);
});

test("esbuild preview bundler compiles multi-file React/TSX and catches syntax errors", async () => {
  const good = await bundleProjectPreview(
    [
      {
        path: "src/components/Badge.tsx",
        language: "typescript",
        content: `import React from "react"; export function Badge({ label }: { label: string }) { return <span>{label}</span>; }`,
      },
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react"; import { Badge } from "./components/Badge"; export default function App() { return <div><Badge label="Live" /></div>; }`,
      },
    ],
    "TestApp"
  );
  assert.equal(good.success, true);
  assert.equal(good.errors.length, 0);
  assert.equal(good.html.includes("Live"), true);

  const bad = await bundleProjectPreview(
    [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `export default function App( { return <div>Broken; }`,
      },
    ],
    "BrokenApp"
  );
  assert.equal(bad.success, false);
  assert.equal(bad.errors.length > 0, true);

  const escaped = await bundleProjectPreview(
    [
      {
        path: "src/styles.css",
        language: "css",
        content: `body { color: red; }</style><script>alert(1)</script>`,
      },
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react"; import "./styles.css"; export default function App() { return <div>Safe</div>; }`,
      },
    ],
    `Test</title><script>alert(1)</script>`
  );
  assert.equal(escaped.html.includes("</title><script>alert(1)</script>"), false);
  assert.equal(escaped.html.includes("}</style><script>alert(1)"), false);
});

test("ZIP exporter builds valid PKZIP headers for project downloads", () => {
  const zip = createZipBuffer([
    { path: "src/App.tsx", content: "export default function App() { return null; }" },
    { path: "README.md", content: "# Buildora Export" },
  ]);
  assert.equal(zip.subarray(0, 4).toString("hex"), "504b0304");
  assert.equal(zip.includes(Buffer.from("src/App.tsx")), true);
  assert.equal(zip.includes(Buffer.from("README.md")), true);
});

test("esbuild preview bundler resolves named App export, Next.js shims, and extra npm importmap packages", async () => {
  const result = await bundleProjectPreview(
    [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `
import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import clsx from "clsx";

export function helperUtility() {
  return "helper-not-component";
}

export function App() {
  const router = useRouter();
  return (
    <main className={clsx("p-4", router ? "ready" : "")}>
      <Link href="/about">About</Link>
      <Image src="/logo.png" alt="Logo" width={32} height={32} />
    </main>
  );
}
        `.trim(),
      },
    ],
    "NamedExportApp"
  );

  assert.equal(result.success, true, `Bundler failed: ${result.errors.join("; ")}`);
  assert.equal(result.errors.length, 0);
  assert.equal(result.html.includes("NamedExportApp"), true);
  assert.equal(result.html.includes(`"clsx": "https://esm.sh/clsx?external=react,react-dom"`), true);
  assert.equal(/RootComponent\s*=\s*(?:[^;]*\bApp\b)/.test(result.html), true);
  assert.equal(result.html.includes("useRouter"), true);
  assert.equal(result.html.includes("isExtensionNoise"), true);
});

test("esbuild preview bundler auto-repairs unknown lucide-react icons while strict validator flags them", async () => {
  const sample = [
    {
      path: "src/App.tsx",
      language: "typescript",
      content: `import React from "react";
import { Google, ChartBar2, Shield } from "lucide-react";
export default function App() { return <div><Google /><ChartBar2 /><Shield /></div>; }`,
    },
  ];
  const strictErrors = validateLucideImports(sample);
  assert.equal(strictErrors.some((e) => e.text.includes("Google")), true);
  assert.equal(strictErrors.some((e) => e.text.includes("ChartBar2")), true);

  const out = await bundleProjectPreview(sample);
  assert.equal(out.success, true);
  assert.equal(out.html.includes("Globe as Google"), true);
  assert.equal(out.html.includes("BarChart2 as ChartBar2"), true);
  assert.equal(out.warnings.length >= 2, true);

  // Regression: repairLucideImports / validateLucideImports must NEVER cross `}` or `;`
  // from earlier local imports (e.g. ./types or ./data/mockData) into lucide-react!
  const multiImportFiles = [
    {
      path: "src/types.ts",
      language: "typescript",
      content: `export type TabType = "overview"; export interface UserSettings { name: string; }`,
    },
    {
      path: "src/data/mockData.ts",
      language: "typescript",
      content: `export const initialThreats = ["t1"]; export const initialDevices = ["d1"]; export const initialFirewallLogs = ["l1"];`,
    },
    {
      path: "src/App.tsx",
      language: "typescript",
      content: `import React from "react";
import { TabType, UserSettings } from "./types";
import {
  initialThreats,
  initialDevices,
  initialFirewallLogs,
} from "./data/mockData";
import { Shield, Google } from "lucide-react";
export default function App() {
  const t: TabType = "overview";
  const u: UserSettings = { name: "ok" };
  return <div><Shield /><Google />{t}{u.name}{initialThreats.length}{initialDevices.length}{initialFirewallLogs.length}</div>;
}`,
    },
  ];
  assert.equal(validateLucideImports(multiImportFiles).filter((e) => !e.text.includes("Google")).length, 0);
  const multiBundle = await bundleProjectPreview(multiImportFiles, "MultiImportSafety");
  assert.equal(multiBundle.success, true, `Multi-import regression failed: ${JSON.stringify(multiBundle.errors)}`);
  assert.equal(multiBundle.html.includes("Sparkles as initialThreats"), false);
  assert.equal(multiBundle.html.includes("Sparkles as TabType"), false);
  assert.equal(multiBundle.html.includes("Globe as Google"), true);
});

test("Bundler renders vanilla HTML + CSS + reveal JS without mistaking script files for React entry", async () => {
  const vanilla = [
    {
      path: "index.html",
      language: "html",
      content: `<!DOCTYPE html>
<html lang="en">
<head>
  <title>Apex Shop</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <section class="reveal"><h1>Shop</h1></section>
  <script src="reveal.js"></script>
</body>
</html>`,
    },
    {
      path: "styles.css",
      language: "css",
      content: `.reveal { opacity: 0; transition: opacity 0.6s; } .reveal.visible { opacity: 1; }`,
    },
    {
      path: "reveal.js",
      language: "javascript",
      content: `document.querySelectorAll('.reveal').forEach((el) => el.classList.add('visible'));`,
    },
  ];

  const out = await bundleProjectPreview(vanilla, "Apex Shop");
  assert.equal(out.success, true);
  assert.equal(out.errors.length, 0);
  assert.equal(out.html.includes(".reveal.visible { opacity: 1; }"), true);
  assert.equal(out.html.includes("el.classList.add('visible')"), true);
  assert.equal(out.html.includes(`href="./styles.css"`), false);
  assert.equal(out.html.includes(`src="reveal.js"`), false);
});

test("GPU training lock blocks conflicting local llama-server launch and auto-cleans stale locks", async () => {
  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), "buildora-lock-test-"));
  const modelsDir = path.join(tmpRoot, ".buildora-models");
  fs.mkdirSync(modelsDir, { recursive: true });
  const lockFile = path.join(modelsDir, ".training-lock.json");

  try {
    fs.writeFileSync(lockFile, JSON.stringify({ pid: process.pid }), "utf8");
    const active = getActiveTrainingLock(tmpRoot);
    assert.equal(active?.pid, process.pid);

    await assert.rejects(
      () =>
        ensureLocalCustomLlmReady({
          baseUrl: "http://127.0.0.1:8090/v1",
          requestedModel: "qwen2.5-coder-7b-local",
          modelName: "qwen2.5-coder-7b-local",
          rootDir: tmpRoot,
        }),
      (err: unknown) =>
        err instanceof LocalLlmRuntimeError && err.message.includes("QLoRA model training")
    );

    // Dead PID lock should auto-clean cleanly
    fs.writeFileSync(lockFile, JSON.stringify({ pid: 999999 }), "utf8");
    assert.equal(getActiveTrainingLock(tmpRoot), null);
    assert.equal(fs.existsSync(lockFile), false);
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }
});

test("Monaco library definitions include React, ReactDOM, Lucide icons, and workspace packages", () => {
  const libs = buildBaseMonacoExtraLibs();
  const paths = libs.map((l) => l.filePath);
  assert.equal(paths.some((p) => p.includes("@types/react/index.d.ts")), true);
  assert.equal(paths.some((p) => p.includes("lucide-react/index.d.ts")), true);

  const reactLib = libs.find((l) => l.filePath.includes("@types/react/index.d.ts"));
  const lucideLib = libs.find((l) => l.filePath.includes("lucide-react/index.d.ts"));
  assert.equal(Boolean(reactLib?.content.includes("export function useState")), true);
  assert.equal(Boolean(lucideLib?.content.includes("export const ShoppingBag: LucideIcon")), true);
  assert.equal(Boolean(lucideLib?.content.includes("export const BarChart3: LucideIcon")), true);

  const detected = collectExtraPackageDeclarations([
    {
      path: "src/App.tsx",
      content: `import confetti from "canvas-confetti"; import React from "react";`,
    },
  ]);
  assert.equal(Boolean(detected?.content.includes(`declare module "canvas-confetti"`)), true);
  assert.equal(detected?.content.includes(`declare module "react"`), false);

  assert.equal(toMonacoModelPath("/src/App.tsx"), "file:///src/App.tsx");
  assert.equal(getMonacoLanguage("src/App.tsx"), "typescript");
  assert.equal(getMonacoLanguage("db/schema.sql"), "sql");
});

test("Credit quota supports Free (8), Pro (20 · ₹300), and Studio (30 · ₹500) plans with 12-hour reset and upgrade alerts", () => {
  const t0 = Date.parse("2026-12-26T10:00:00.000Z");

  assert.equal(CREDIT_RESET_HOURS, 12);
  assert.equal(CREDIT_RESET_WINDOW_MS, 12 * 60 * 60 * 1000);
  assert.equal(CREDIT_PLANS.length, 3);
  assert.equal(getCreditPlan("free").maxCredits, 8);
  assert.equal(getCreditPlan("free").priceInr, 0);
  assert.equal(getCreditPlan("pro").maxCredits, 20);
  assert.equal(getCreditPlan("pro").priceInr, 300);
  assert.equal(getCreditPlan("studio").maxCredits, 30);
  assert.equal(getCreditPlan("studio").priceInr, 500);

  // Legacy 653-credit balance immediately migrates down to Free plan's 8 credits
  const migrated = evaluateCreditWindow({
    creditsRemaining: 653,
    creditsResetAt: null,
    maxCredits: getPlanCredits("free"),
    nowMs: t0,
  });
  assert.equal(migrated.creditsRemaining, MAX_WINDOW_CREDITS);
  assert.equal(migrated.changed, true);

  // First build deduction on Free drops 8 -> 7 and starts 12-hour window
  const d1 = deductCreditInWindow({
    creditsRemaining: 8,
    creditsResetAt: new Date(t0 - 60_000).toISOString(),
    maxCredits: 8,
    cost: 1,
    nowMs: t0,
  });
  assert.equal(d1.actualDeducted, 1);
  assert.equal(d1.creditsRemaining, 7);
  assert.equal(d1.creditsResetAt, new Date(t0).toISOString());
  assert.equal(formatResetCountdown(d1.nextResetAt, t0), "12h");

  // Before 12 hours pass (11h 59m), remaining credits stay locked at 0 after spending all 8
  const beforeReset = evaluateCreditWindow({
    creditsRemaining: 0,
    creditsResetAt: d1.creditsResetAt,
    maxCredits: 8,
    nowMs: t0 + CREDIT_RESET_WINDOW_MS - 60_000,
  });
  assert.equal(beforeReset.creditsRemaining, 0);
  assert.equal(beforeReset.changed, false);

  // After 12 hours elapse, Free resets cleanly back to 8
  const afterReset = evaluateCreditWindow({
    creditsRemaining: 0,
    creditsResetAt: d1.creditsResetAt,
    maxCredits: 8,
    nowMs: t0 + CREDIT_RESET_WINDOW_MS,
  });
  assert.equal(afterReset.creditsRemaining, 8);
  assert.equal(afterReset.nextResetAt, null);
  assert.equal(afterReset.changed, true);

  // Pro plan (20 credits) is preserved and resets back to 20 after 12 hours
  const proDeduct = deductCreditInWindow({
    creditsRemaining: 20,
    creditsResetAt: new Date(t0 - 60_000).toISOString(),
    maxCredits: 20,
    cost: 1,
    nowMs: t0,
  });
  assert.equal(proDeduct.creditsRemaining, 19);
  const proReset = evaluateCreditWindow({
    creditsRemaining: 0,
    creditsResetAt: proDeduct.creditsResetAt,
    maxCredits: 20,
    nowMs: t0 + CREDIT_RESET_WINDOW_MS,
  });
  assert.equal(proReset.creditsRemaining, 20);

  // Studio plan (30 credits) is preserved and resets back to 30 after 12 hours
  const studioDeduct = deductCreditInWindow({
    creditsRemaining: 30,
    creditsResetAt: new Date(t0 - 60_000).toISOString(),
    maxCredits: 30,
    cost: 1,
    nowMs: t0,
  });
  assert.equal(studioDeduct.creditsRemaining, 29);
  const studioReset = evaluateCreditWindow({
    creditsRemaining: 0,
    creditsResetAt: studioDeduct.creditsResetAt,
    maxCredits: 30,
    nowMs: t0 + CREDIT_RESET_WINDOW_MS,
  });
  assert.equal(studioReset.creditsRemaining, 30);

  // Upgrade exhaustion messages accurately report 8/8, 20/20, and 30/30 with 12-hour reset
  const freeMsg = formatCreditExhaustedMessage({
    planId: "free",
    creditsUsed: 8,
    maxCredits: 8,
    nextResetAt: new Date(t0 + 2 * 60 * 60 * 1000).toISOString(),
    nowMs: t0,
  });
  assert.equal(freeMsg.includes("8/8"), true);
  assert.equal(freeMsg.includes("Pro (20 credits · ₹300/month)"), true);
  assert.equal(freeMsg.includes("Studio (30 credits · ₹500/month)"), true);
  assert.equal(freeMsg.includes("12-hour cycle"), true);

  const proMsg = formatCreditExhaustedMessage({
    planId: "pro",
    creditsUsed: 20,
    maxCredits: 20,
    nextResetAt: new Date(t0 + 3 * 60 * 60 * 1000).toISOString(),
    nowMs: t0,
  });
  assert.equal(proMsg.includes("20/20"), true);
  assert.equal(proMsg.includes("Studio (30 credits · ₹500/month)"), true);

  const studioMsg = formatCreditExhaustedMessage({
    planId: "studio",
    creditsUsed: 30,
    maxCredits: 30,
    nextResetAt: new Date(t0 + 4 * 60 * 60 * 1000).toISOString(),
    nowMs: t0,
  });
  assert.equal(studioMsg.includes("30/30"), true);
  assert.equal(studioMsg.includes("Upgrade to"), false);
});

test("UPIPay payment gateway validates UTRs, computes exact paise, detects modes, and generates QR + deep links", async () => {
  assert.deepEqual(getPlanAmountInPaise("pro"), { amountInr: 300, amountPaise: 30000 });
  assert.deepEqual(getPlanAmountInPaise("studio"), { amountInr: 500, amountPaise: 50000 });

  assert.equal(normalizeUtr(" 4365 1234 5678 "), "436512345678");
  assert.equal(isValidUtr("436512345678"), true);
  assert.equal(isValidUtr("AB12CD34EF56"), true);
  assert.equal(isValidUtr("short123"), false);
  assert.equal(isValidUtr("bad-utr-with-symbols!"), false);

  const h1 = hashTransactionKey("upi-qr", "4365 1234 5678");
  const h2 = hashTransactionKey("UPI-QR", "436512345678");
  assert.equal(h1, h2);
  assert.equal(h1.length, 64);

  const orderId = generateUpiOrderId("pro");
  assert.match(orderId, /^bld_pro_[a-f0-9]{16}$/);

  assert.equal(getUpiGatewayConfig({}).mode, "unconfigured");
  assert.equal(
    getUpiGatewayConfig({ UPI_PAYEE_VPA: "demo@ptyes", UPI_PAYEE_NAME: "Demo Store" }).mode,
    "qr_manual"
  );
  const pspCfg = getUpiGatewayConfig({
    PHONEPE_CLIENT_ID: "cid",
    PHONEPE_CLIENT_SECRET: "csec",
    UPI_ENV: "production",
  });
  assert.equal(pspCfg.mode, "psp_auto");
  assert.equal(pspCfg.provider, "phonepe-v2");
  assert.equal(pspCfg.environment, "production");

  const qr = await buildPlanUpiQr({
    planId: "pro",
    orderId,
    vpa: "demo@ptyes",
    name: "Demo Store",
  });
  assert.equal(qr.amountInr, 300);
  assert.equal(qr.amountPaise, 30000);
  assert.equal(qr.qrImage.startsWith("data:image/png;base64,"), true);
  assert.equal(qr.upiUri.includes("am=300.00"), true);
  assert.equal(qr.intentLinks.phonepe.startsWith("phonepe://pay?"), true);
  assert.equal(qr.intentLinks.gpayApp?.startsWith("gpay://upi/pay?"), true);
  assert.equal(qr.intentLinks.paytm.startsWith("paytmmp://pay?"), true);
});

test("Rate limit headers include standard X-RateLimit-* and Retry-After plus account lockout", () => {
  const key = `test-headers-${Date.now()}`;
  const first = checkRateLimit({ key, limit: 1, windowMs: 60_000 });
  assert.equal(first.allowed, true);
  const okHeaders = rateLimitHeaders(first);
  assert.equal(okHeaders["X-RateLimit-Limit"], "1");
  assert.equal(okHeaders["X-RateLimit-Remaining"], "0");
  assert.equal(Boolean(okHeaders["X-RateLimit-Reset"]), true);
  assert.equal(okHeaders["Retry-After"], undefined);

  const blocked = checkRateLimit({ key, limit: 1, windowMs: 60_000 });
  assert.equal(blocked.allowed, false);
  const blockedHeaders = rateLimitHeaders(blocked);
  assert.equal(Number(blockedHeaders["Retry-After"]) >= 1, true);

  const email = `lockout-test-${Date.now()}@example.com`;
  clearFailedLoginAttempts(email);
  for (let i = 0; i < 10; i += 1) {
    recordFailedLoginAttempt(email);
  }
  assert.equal(checkAccountLockout(email).allowed, false);
  clearFailedLoginAttempts(email);
  assert.equal(checkAccountLockout(email).allowed, true);
});

test("Prompt context preserves old conversation turns, prioritizes mentioned files, and formats Antigravity verification summary", () => {
  const history = buildConversationHistoryContext(
    [
      {
        role: "user",
        content: "Build a silver and gold SaaS dashboard.",
        created_at: "2026-12-27T01:00:00.000Z",
      },
      {
        role: "assistant",
        content: "### Plan\n- Created silver and gold theme in src/App.tsx",
        created_at: "2026-12-27T01:00:30.000Z",
        agent_steps: { changedFiles: ["src/App.tsx"] },
      },
      {
        role: "user",
        content: "Add a dark navbar toggle.",
        created_at: "2026-12-27T01:01:00.000Z",
      },
    ],
    "Add a dark navbar toggle."
  );
  assert.equal(history.includes("silver and gold SaaS dashboard"), true);
  assert.equal(history.includes("Files changed in that turn: src/App.tsx"), true);
  assert.equal(history.includes("Add a dark navbar toggle."), false);

  const filesCtx = buildWorkspaceFilesContext(
    [
      { path: "src/components/Old.tsx", language: "typescript", content: "export const Old = 1;" },
      { path: "src/components/Navbar.tsx", language: "typescript", content: "export const Navbar = 2;" },
      { path: "src/App.tsx", language: "typescript", content: "export default function App() {}" },
    ],
    "Update Navbar.tsx styling"
  );
  assert.equal(filesCtx.includes("Workspace File Index (3 total)"), true);
  assert.equal(filesCtx.indexOf("--- src/App.tsx") < filesCtx.indexOf("--- src/components/Old.tsx"), true);
  assert.equal(filesCtx.indexOf("--- src/components/Navbar.tsx") < filesCtx.indexOf("--- src/components/Old.tsx"), true);

  const formatted = formatFinalAssistantResponse({
    rawAssistantText: "### Plan\n- Updated Navbar\n<buildora_file path=\"src/App.tsx\" action=\"upsert\">code</buildora_file>",
    changedPaths: ["src/App.tsx"],
    testSummary: "Compiled cleanly (3 files).",
    securitySummary: "0 findings.",
  });
  assert.equal(formatted.includes("<buildora_file"), false);
  assert.equal(formatted.includes("### Verification"), true);
  assert.equal(formatted.includes("`src/App.tsx`"), true);
  assert.equal(formatted.includes("Compiled cleanly (3 files)."), true);
  assert.equal(formatted.includes("0 findings."), true);
});

test("Web design skills engine defaults uploaded homepage images to exact 1:1 replica and handles expand, error, greenfield, and refinement modes", () => {
  assert.equal(WEB_DESIGN_SKILL_DEFINITIONS.length, 8);
  assert.equal(
    WEB_DESIGN_SKILL_DEFINITIONS.every((s) => s.id && s.title && s.directive.length > 40),
    true
  );

  // Uploaded homepage image (blank or "same homepage" / Marathi) -> STRICT 1:1 exact replica
  const replicaMode = detectWebDesignMode({
    prompt: "",
    hasImages: true,
    isFollowUp: false,
    existingFileCount: 0,
  });
  assert.equal(replicaMode.mode, "exact_homepage_replica");
  assert.equal(replicaMode.badgeLabel.includes("Exact Replica"), true);

  assert.equal(
    detectWebDesignMode({
      prompt: "same image sarkha exact homepage banav",
      hasImages: true,
      isFollowUp: true,
      existingFileCount: 3,
    }).mode,
    "exact_homepage_replica"
  );

  const replicaBuilderPrompt = buildWebDesignSkillPrompt({
    mode: replicaMode.mode,
    role: "builder",
  });
  assert.equal(replicaBuilderPrompt.includes(EXACT_HOMEPAGE_REPLICA_SKILL), true);
  assert.equal(replicaBuilderPrompt.includes("NO UNREQUESTED EXTRAS"), true);
  assert.equal(replicaBuilderPrompt.includes("Exact Image Replica Details"), true);

  const replicaPlannerPrompt = buildWebDesignSkillPrompt({
    mode: replicaMode.mode,
    role: "planner",
  });
  assert.equal(replicaPlannerPrompt.includes("exactReplicaSpec"), true);
  assert.equal(replicaPlannerPrompt.includes("exactSectionsInOrder"), true);
  assert.equal(replicaPlannerPrompt.includes("doNotAdd"), true);

  // Explicit request to expand below the fold -> image + expanded sections mode
  const expandMode = detectWebDesignMode({
    prompt: "use this homepage image and expand below the fold with extra sections",
    hasImages: true,
    isFollowUp: false,
    existingFileCount: 0,
  });
  assert.equal(expandMode.mode, "homepage_image_detail");
  assert.equal(expandMode.activeSkills.length, 8);
  assert.equal(
    buildWebDesignSkillPrompt({ mode: expandMode.mode, role: "builder" }).includes(
      HOMEPAGE_IMAGE_DETAIL_SKILL
    ),
    true
  );

  // Error screenshot without design intent -> focused regression-guarded fix
  const errMode = detectWebDesignMode({
    prompt: "fix this console error please",
    hasImages: true,
    isFollowUp: true,
    existingFileCount: 5,
  });
  assert.equal(errMode.mode, "error_screenshot_fix");
  assert.equal(
    buildWebDesignSkillPrompt({ mode: errMode.mode, role: "builder" }).includes(
      "WEB DESIGN REGRESSION GUARD"
    ),
    true
  );

  // Greenfield without image
  assert.equal(
    detectWebDesignMode({
      prompt: "Build a SaaS pricing page",
      hasImages: false,
      isFollowUp: false,
      existingFileCount: 0,
    }).mode,
    "web_design_greenfield"
  );

  // Follow-up modification without image
  assert.equal(
    detectWebDesignMode({
      prompt: "Change navbar background to dark blue",
      hasImages: false,
      isFollowUp: true,
      existingFileCount: 4,
    }).mode,
    "web_design_refinement"
  );
});

test("12-category design engine, project memory digest, validation audit, and 10 upgrade scenarios", async () => {
  // All 12 distinct website category blueprints exist and resolve accurately
  assert.equal(WEBSITE_CATEGORY_BLUEPRINTS.length, 12);
  const categoryCases: Array<[string, string]> = [
    ["Build a premium SaaS landing page with pricing", "saas"],
    ["Build an AI product website for our LLM copilot", "ai-product"],
    ["Create a corporate business website for consulting", "business"],
    ["Generate a complete designer portfolio website", "portfolio"],
    ["Generate a modern e-commerce store with cart and wishlist", "ecommerce"],
    ["Create an education platform with courses and quizzes", "education"],
    ["Build a healthcare clinic website with doctor booking", "healthcare"],
    ["Create an analytics dashboard with metrics table", "dashboard"],
    ["Build a creative digital agency website", "agency"],
    ["Create my personal website with bio and blog", "personal"],
    ["Build a startup beta launch site with waitlist", "startup"],
    ["Build a developer API documentation site", "documentation"],
  ];
  for (const [prompt, expectedId] of categoryCases) {
    const bp = resolveWebsiteCategoryBlueprint(prompt);
    assert.equal(bp.id, expectedId, `Expected "${expectedId}" for "${prompt}", got "${bp.id}"`);
    const text = buildCategoryDesignPrompt(bp);
    assert.equal(text.includes(bp.label.toUpperCase()), true);
    assert.equal(text.includes("prefers-reduced-motion"), true);
  }

  // Scenario 5 & 9: Project memory digest preserves tokens, exports, dependencies, and recent edits
  const digest = buildProjectMemoryDigest({
    projectName: "NovaStore",
    framework: "Next.js (TypeScript)",
    applicationType: "E-commerce",
    files: [
      {
        path: "src/index.css",
        language: "css",
        content: ":root { --bg: #FAFAFA; --accent: #0D343E; } @keyframes fadeUp { from { opacity: 0; } to { opacity: 1; } }",
      },
      {
        path: "src/components/Navbar.tsx",
        language: "typescript",
        content: `import React from "react"; import { ShoppingBag } from "lucide-react"; export function Navbar() { return <nav><ShoppingBag /></nav>; }`,
      },
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react"; import { Navbar } from "./components/Navbar"; export default function App() { return <Navbar />; }`,
      },
    ],
    recentModifications: ["Modified: src/components/Navbar.tsx"],
    knownIssues: ["Missing wishlist page"],
  });
  assert.equal(digest.designTokens.some((t) => t.name === "--accent" && t.value === "#0D343E"), true);
  assert.equal(
    digest.componentsAndExports.some(
      (c) => c.path === "src/components/Navbar.tsx" && c.exports.includes("Navbar")
    ),
    true
  );
  assert.equal(digest.detectedDependencies.includes("lucide-react"), true);
  assert.equal(digest.formatted.includes("Missing wishlist page"), true);
  assert.equal(digest.formatted.includes("Modified: src/components/Navbar.tsx"), true);

  // Scenarios 6, 7, 8 & Security: Validation audit catches imports, truncation, broken assets, fixed width, stubs, and unsafe paths
  const audit = runWorkspaceValidationAudit(
    [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react";
import { MissingWidget } from "./components/MissingWidget";
import evilPkg from "unknown-unsafe-pkg";
export default function App() {
  return <div className="w-[1200px] animate-bounce"><img src="/images/missing-hero.jpg" /><button onClick={() => {}}>TODO lorem ipsum</button><MissingWidget /></div>`,
      },
      {
        path: "index.html",
        language: "html",
        content: "<html><body></body></html>",
      },
    ],
    ["framer-motion", "evil-shell-pkg"]
  );
  assert.equal(audit.missingImports.some((e) => e.text.includes("./components/MissingWidget")), true);
  assert.equal(audit.truncationIssues.length >= 1, true);
  assert.equal(audit.assetWarnings.some((w) => w.text.includes("/images/missing-hero.jpg")), true);
  assert.equal(audit.responsiveWarnings.some((w) => w.text.includes("w-[1200px]")), true);
  assert.equal(audit.responsiveWarnings.some((w) => w.text.includes("viewport")), true);
  assert.equal(audit.stubWarnings.length >= 2, true);
  assert.equal(audit.animationWarnings.length >= 1, true);
  assert.equal(audit.dependencyReport.allowed.includes("framer-motion"), true);
  assert.equal(audit.dependencyReport.flagged.includes("unknown-unsafe-pkg"), true);
  assert.equal(audit.dependencyReport.flagged.includes("evil-shell-pkg"), true);
  assert.equal(audit.toolsUnavailable.length >= 2, true);

  assert.equal(validateGeneratedFilePath(".env.local").allowed, false);
  assert.equal(validateGeneratedFilePath(".git/config").allowed, false);
  assert.equal(validateGeneratedFilePath("certs/server.key").allowed, false);
  assert.equal(validateGeneratedFilePath("src/components/Hero.tsx").allowed, true);
  assert.deepEqual(validateDependencies(["lucide-react", "bad-pkg"]), {
    allowed: ["lucide-react"],
    flagged: ["bad-pkg"],
  });

  // Scenario 6 runtime CSS guarantee: preview bundler injects smooth-scroll + prefers-reduced-motion
  const previewOut = await bundleProjectPreview(
    [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react"; export default function App() { return <main><h1>Animated Site</h1></main>; }`,
      },
    ],
    "MotionSite"
  );
  assert.equal(previewOut.success, true);
  assert.equal(previewOut.html.includes("scroll-behavior: smooth"), true);
  assert.equal(previewOut.html.includes("prefers-reduced-motion: reduce"), true);

  // Scenario 10: Incomplete/ambiguous prompt triggers targeted clarification rather than blind codegen
  const req = buildBaseRequirements({
    prompt: "Create a website",
    projectName: "My Site",
  });
  const qs = buildDynamicClarificationQuestions({
    requirements: req,
    prompt: "Create a website",
    alreadyAnsweredFields: new Set<string>(),
    batchId: "test_batch",
  });
  assert.equal(qs.length > 0 && qs.length <= 3, true);
});

test("Code repair helpers group errors, discover siblings, extract clean code, and build auto-fix prompt", () => {
  const files = [
    {
      path: "src/App.tsx",
      language: "typescript",
      content: `import React from "react";\nimport { Header } from "./components/Header";\nexport default function App() { return <Header />; }`,
    },
    {
      path: "src/components/Header.tsx",
      language: "typescript",
      content: `export default function Header() { return <header>Hi</header>; }`,
    },
  ];
  const groups = groupErrorsByFile(
    [
      { file: "virtual:src/App.tsx", line: 2, text: "No matching export named Header" },
      { file: "virtual:src/App.tsx", line: 2, text: "No matching export named Header" },
      { file: "src/components/Header.tsx", line: 1, text: "Unexpected token" },
    ],
    files
  );
  assert.equal(groups.length, 2);
  assert.equal(groups[0].file.path, "src/App.tsx");
  assert.equal(groups[0].errors.length, 1);

  const siblings = extractImportedSiblingPaths(files[0], files);
  assert.equal(siblings.length, 1);
  assert.equal(siblings[0].path, "src/components/Header.tsx");

  const repairPrompt = buildRepairPrompt({
    projectName: "Shop",
    targetFile: files[0],
    errors: groups[0].errors,
    relatedFiles: siblings,
    conversationHistoryContext: "Keep dark navbar",
  });
  assert.equal(repairPrompt.includes("src/components/Header.tsx"), true);
  assert.equal(repairPrompt.includes("Keep dark navbar"), true);

  const extracted = extractRepairedFileCode(
    `<buildora_file path="src/App.tsx" action="upsert">\n\`\`\`tsx\nexport default function App() { return null; }\n\`\`\`\n</buildora_file>`
  );
  assert.equal(extracted, "export default function App() { return null; }");

  const fixPrompt = buildAutoFixUserPrompt("Google is not exported", [
    { file: "src/App.tsx", line: 3, text: "Invalid lucide-react export" },
  ]);
  assert.equal(fixPrompt.includes("Runtime Error: Google is not exported"), true);
  assert.equal(fixPrompt.includes("src/App.tsx:3"), true);
});

test("Truncated App.tsx keeps accurate bundler error, full repair source, and full follow-up context", async () => {
  const padding = Array.from({ length: 40 }, (_, i) => `  const item${i} = "${"x".repeat(900)}";`).join("\n");
  const truncatedApp = `import React from "react";\nexport default function App() {\n${padding}\n  return (\n    <div>\n      <h3`;

  const bundle = await bundleProjectPreview(
    [{ path: "src/App.tsx", language: "typescript", content: truncatedApp }],
    "Darkguard"
  );
  assert.equal(bundle.success, false);
  const errorText = bundle.errors.map((e) => e.text).join(" ");
  assert.equal(errorText.includes('found "App"'), false);

  assert.equal(isLikelyTruncatedSource(truncatedApp, bundle.errors), true);

  const repairPrompt = buildRepairPrompt({
    projectName: "Darkguard",
    targetFile: { path: "src/App.tsx", language: "typescript", content: truncatedApp },
    errors: bundle.errors,
    relatedFiles: [],
    conversationHistoryContext: "Build Darkguard dashboard",
  });
  assert.equal(repairPrompt.includes("<h3"), true);
  assert.equal(repairPrompt.includes("TRUNCATION RECOVERY NOTE"), true);

  const ctx = buildWorkspaceFilesContext(
    [{ path: "src/App.tsx", language: "typescript", content: truncatedApp }],
    "fix error"
  );
  assert.equal(ctx.includes("<h3"), true);
  assert.equal(ctx.includes("...(truncated at 8000 chars)"), false);
});

test("Website detailing blueprint enforces modular architecture, design system, interactivity, and accessibility", () => {
  assert.equal(ANTIGRAVITY_PLANNER_INSTRUCTION.includes("designSystem"), true);
  assert.equal(ANTIGRAVITY_PLANNER_INSTRUCTION.includes("sections"), true);
  assert.equal(ANTIGRAVITY_PLANNER_INSTRUCTION.includes("interactions"), true);
  assert.equal(ANTIGRAVITY_PLANNER_INSTRUCTION.includes("3 to 6 cohesive, modular files"), true);

  assert.equal(WEBSITE_DETAIL_SPEC.includes("Visual Identity & Design System"), true);
  assert.equal(WEBSITE_DETAIL_SPEC.includes("src/components/Reveal.tsx"), true);
  assert.equal(WEBSITE_DETAIL_SPEC.includes("Reset filters"), true);
  assert.equal(WEBSITE_DETAIL_SPEC.includes("prefers-reduced-motion"), true);
  assert.equal(WEBSITE_DETAIL_SPEC.includes("ZERO \"Lorem ipsum\""), true);
  assert.equal(WEBSITE_DETAIL_SPEC.includes("Escape-key dismissal"), true);
});

test("Image quota enforces 10 images and resets 16 hours after completion", () => {
  const t0 = Date.parse("2026-12-27T10:00:00.000Z");
  const initial = evaluateImageQuotaWindow({ nowMs: t0 });
  assert.equal(initial.imagesRemaining, MAX_WINDOW_IMAGES);
  assert.equal(initial.nextResetAt, null);

  // Consuming 6 images leaves 4 remaining without locking the 16-hour cooldown yet
  const part1 = consumeImagesInWindow({
    imagesRemaining: initial.imagesRemaining,
    imagesResetAt: initial.imagesResetAt,
    count: 6,
    nowMs: t0,
  });
  assert.equal(part1.allowed, true);
  assert.equal(part1.imagesRemaining, 4);
  assert.equal(part1.nextResetAt, null);

  // Trying to consume 5 when only 4 remain must fail without mutating
  const over = consumeImagesInWindow({
    imagesRemaining: part1.imagesRemaining,
    imagesResetAt: part1.imagesResetAt,
    count: 5,
    nowMs: t0 + 1000,
  });
  assert.equal(over.allowed, false);
  assert.equal(over.imagesRemaining, 4);

  // Completing the remaining 4 images (total 10) starts the 16-hour reset timer
  const completedAt = t0 + 60_000;
  const full = consumeImagesInWindow({
    imagesRemaining: part1.imagesRemaining,
    imagesResetAt: part1.imagesResetAt,
    count: 4,
    nowMs: completedAt,
  });
  assert.equal(full.allowed, true);
  assert.equal(full.imagesRemaining, 0);
  assert.equal(
    full.nextResetAt,
    new Date(completedAt + IMAGE_RESET_WINDOW_MS).toISOString()
  );

  // Still locked before 16 hours elapse
  const beforeReset = evaluateImageQuotaWindow({
    imagesRemaining: 0,
    imagesResetAt: full.imagesResetAt,
    nowMs: completedAt + IMAGE_RESET_WINDOW_MS - 60_000,
  });
  assert.equal(beforeReset.imagesRemaining, 0);
  assert.equal(
    formatImageQuotaExhaustedMessage({
      imagesRemaining: 0,
      requestedCount: 1,
      nextResetAt: beforeReset.nextResetAt,
    }).includes("16 hours"),
    true
  );

  // Automatically resets back to 10 after 16 hours
  const afterReset = evaluateImageQuotaWindow({
    imagesRemaining: 0,
    imagesResetAt: full.imagesResetAt,
    nowMs: completedAt + IMAGE_RESET_WINDOW_MS,
  });
  assert.equal(afterReset.imagesRemaining, MAX_WINDOW_IMAGES);
  assert.equal(afterReset.nextResetAt, null);
});

test("Screenshot attachment helpers normalize MIME, strip data URLs, and include vision rules", () => {
  assert.equal(normalizeImageMimeType("image/jpg"), "image/jpeg");
  assert.equal(isAllowedImageMimeType("image/jpg"), true);
  assert.equal(isAllowedImageMimeType("image/svg+xml"), false);
  assert.equal(stripDataUrlPrefix("data:image/png;base64, abc\n123 "), "abc123");
  assert.equal(isImageAttachment({ mimeType: "image/png", base64Data: "abc" }), true);
  assert.equal(isImageAttachment({ mimeType: "image/svg+xml", base64Data: "abc" }), false);
  assert.equal(SCREENSHOT_ANALYSIS_RULES.includes("UI design, website, wireframe"), true);
  assert.equal(SCREENSHOT_ANALYSIS_RULES.includes("error message, broken layout"), true);
});

test("200-component catalog covers 20 categories x 10 items with valid lucide icons and TSX syntax", async () => {
  assert.equal(COMPONENT_CATALOG.length, 200);
  assert.equal(COMPONENT_CATEGORIES.length, 21);

  const ids = new Set<string>();
  const names = new Set<string>();
  const exportNames = new Set<string>();
  const files = new Set<string>();
  const counts = new Map<string, number>();

  for (let i = 0; i < COMPONENT_CATALOG.length; i += 1) {
    const item = COMPONENT_CATALOG[i];
    assert.equal(item.number, i + 1);
    assert.equal(ids.has(item.id), false, `Duplicate id: ${item.id}`);
    assert.equal(names.has(item.name), false, `Duplicate name: ${item.name}`);
    assert.equal(exportNames.has(item.exportName), false, `Duplicate exportName: ${item.exportName}`);
    assert.equal(files.has(item.fileName), false, `Duplicate fileName: ${item.fileName}`);
    ids.add(item.id);
    names.add(item.name);
    exportNames.add(item.exportName);
    files.add(item.fileName);
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  for (const cat of COMPONENT_CATEGORIES.slice(1)) {
    assert.equal(counts.get(cat), 10, `Expected 10 items in ${cat}`);
  }

  const lucideErrors = validateLucideImports(
    COMPONENT_CATALOG.map((item) => ({
      path: item.fileName,
      language: "typescript",
      content: item.code,
    }))
  );
  assert.deepEqual(lucideErrors, []);

  for (const item of COMPONENT_CATALOG) {
    await esbuild.transform(item.code, {
      loader: "tsx",
      sourcefile: item.fileName,
    });
  }
});

test("500-animation catalog covers 25 categories x 20 effects with valid lucide icons, code, and examples", async () => {
  assert.equal(ANIMATION_CATALOG.length, 500);
  assert.equal(ANIMATION_CATEGORIES.length, 26);

  const ids = new Set<string>();
  const exportNames = new Set<string>();
  const files = new Set<string>();
  const counts = new Map<string, number>();

  for (let i = 0; i < ANIMATION_CATALOG.length; i += 1) {
    const item = ANIMATION_CATALOG[i];
    assert.equal(item.number, i + 1);
    assert.equal(ids.has(item.id), false, `Duplicate id: ${item.id}`);
    assert.equal(exportNames.has(item.exportName), false, `Duplicate exportName: ${item.exportName}`);
    assert.equal(files.has(item.fileName), false, `Duplicate fileName: ${item.fileName}`);
    ids.add(item.id);
    exportNames.add(item.exportName);
    files.add(item.fileName);
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  for (const cat of ANIMATION_CATEGORIES.slice(1)) {
    assert.equal(counts.get(cat), 20, `Expected 20 items in ${cat}`);
  }

  const lucideErrors = validateLucideImports(
    ANIMATION_CATALOG.flatMap((item) => [
      { path: item.fileName, language: "typescript", content: item.code },
      { path: `${item.fileName}.example.tsx`, language: "typescript", content: item.exampleCode },
    ])
  );
  assert.deepEqual(lucideErrors, []);

  for (const item of ANIMATION_CATALOG) {
    await esbuild.transform(item.code, {
      loader: "tsx",
      sourcefile: item.fileName,
    });
    await esbuild.transform(item.exampleCode, {
      loader: "tsx",
      sourcefile: `${item.exportName}Example.tsx`,
    });
  }

  // Ensure every single uploaded bld-* class exists in buildora-animations.css with no non-fade bldFadeIn fallbacks
  const cssPath = path.resolve("src/lib/editor/animations/buildora-animations.css");
  const cssText = fs.readFileSync(cssPath, "utf8");
  for (const item of ANIMATION_CATALOG) {
    const ruleRe = new RegExp(`\\.${item.bldClassName}\\s*\\{([^}]+)\\}`);
    const match = cssText.match(ruleRe);
    assert.ok(match, `Missing CSS rule for .${item.bldClassName}`);
    if (item.category !== "Fade Animations") {
      assert.equal(
        /animation-name:\s*bldFadeIn\b/.test(match[1]),
        false,
        `Non-fade effect .${item.bldClassName} should not fall back to bldFadeIn`
      );
    }
  }
});

test("500 multi-site motion templates cover 25 categories x 20 effects with valid lucide icons, esbuild TSX, and keyframes", async () => {
  assert.equal(MOTION_TEMPLATES.length, 500);
  assert.equal(MOTION_TEMPLATE_CATEGORIES.length, 26);
  assert.equal(INSPIRATION_SITES.length, 8);
  assert.equal(
    INSPIRATION_SITES.some((s) => s.url === "https://github.com/DavidHDev/react-bits"),
    true
  );
  assert.equal(
    INSPIRATION_SITES.some((s) => s.url === "https://github.com/magicuidesign/magicui"),
    true
  );
  assert.equal(
    INSPIRATION_SITES.some((s) => s.url === "https://github.com/imskyleen/animate-ui"),
    true
  );
  assert.equal(JITTER_TEMPLATES_URL, "https://jitter.video/templates/");

  const validSiteUrls = new Set(INSPIRATION_SITES.map((s) => s.url));
  const usedSiteIds = new Set<string>();
  const ids = new Set<string>();
  const exportNames = new Set<string>();
  const fileNames = new Set<string>();
  const counts = new Map<string, number>();

  for (let i = 0; i < MOTION_TEMPLATES.length; i += 1) {
    const item = MOTION_TEMPLATES[i];
    assert.equal(item.number, i + 1);
    assert.equal(validSiteUrls.has(item.referenceUrl), true, `Unexpected site URL: ${item.referenceUrl}`);
    assert.equal(ids.has(item.id), false, `Duplicate id: ${item.id}`);
    assert.equal(exportNames.has(item.exportName), false, `Duplicate exportName: ${item.exportName}`);
    assert.equal(fileNames.has(item.fileName), false, `Duplicate fileName: ${item.fileName}`);
    usedSiteIds.add(item.referenceSiteId);
    ids.add(item.id);
    exportNames.add(item.exportName);
    fileNames.add(item.fileName);
    counts.set(item.category, (counts.get(item.category) ?? 0) + 1);
  }

  for (const cat of MOTION_TEMPLATE_CATEGORIES.slice(1)) {
    assert.equal(counts.get(cat), 20, `Expected 20 templates in ${cat}`);
  }
  assert.equal(usedSiteIds.size >= 7, true, "Expected all 7 template inspiration sites to be represented");

  const lucideErrors = validateLucideImports(
    MOTION_TEMPLATES.flatMap((item) => [
      { path: item.fileName, language: "typescript", content: item.code },
      { path: `${item.fileName}.example.tsx`, language: "typescript", content: item.exampleCode },
    ])
  );
  assert.deepEqual(lucideErrors, []);

  const cssPath = path.resolve("src/lib/editor/animations/buildora-animations.css");
  const cssText = fs.readFileSync(cssPath, "utf8");

  for (const item of MOTION_TEMPLATES) {
    await esbuild.transform(item.code, {
      loader: "tsx",
      sourcefile: item.fileName,
    });
    await esbuild.transform(item.exampleCode, {
      loader: "tsx",
      sourcefile: `${item.exportName}Example.tsx`,
    });
    for (const cls of item.bldClasses) {
      const ruleRe = new RegExp(`\\.${cls}\\s*\\{([^}]+)\\}`);
      const match = cssText.match(ruleRe);
      assert.ok(match, `Missing CSS class .${cls} used by ${item.name}`);
      if (item.category !== "Fade Animations") {
        assert.equal(
          /animation-name:\s*bldFadeIn\b/.test(match[1]),
          false,
          `Non-fade motion template .${cls} should not fall back to bldFadeIn`
        );
      }
    }
  }
});

test("Positive response & explanation rules apply across planner, builder, and external API gateway", () => {
  assert.equal(POSITIVE_EXPLANATION_STYLE_RULES.includes("encouraging"), true);
  assert.equal(POSITIVE_EXPLANATION_STYLE_RULES.includes("Explain WHAT"), true);
  assert.equal(POSITIVE_EXPLANATION_STYLE_RULES.includes("Explain WHY"), true);
  assert.equal(POSITIVE_EXPLANATION_STYLE_RULES.includes("Explain HOW"), true);

  assert.equal(
    ANTIGRAVITY_PLANNER_INSTRUCTION.includes("POSITIVE TONE & CLEAR EXPLANATION STANDARD"),
    true
  );
  assert.equal(
    ANTIGRAVITY_BUILDER_STYLE_RULES.includes("POSITIVE TONE & CLEAR EXPLANATION STANDARD"),
    true
  );
  assert.equal(
    POSITIVE_API_SYSTEM_PROMPT.includes("POSITIVE TONE & CLEAR EXPLANATION STANDARD"),
    true
  );

  // Core Buildora AI website developer persona & engineering contract
  assert.equal(BUILDORA_DEVELOPER_SYSTEM_PROMPT.includes("CORE BEHAVIOR:"), true);
  assert.equal(BUILDORA_DEVELOPER_SYSTEM_PROMPT.includes("Do not invent libraries or APIs"), true);
  assert.equal(BUILDORA_DEVELOPER_SYSTEM_PROMPT.includes("preserve unrelated components"), true);
  assert.equal(BUILDORA_DEVELOPER_SYSTEM_PROMPT.includes("ask one focused clarification"), true);
  assert.equal(BUILDORA_DEVELOPER_SYSTEM_PROMPT.includes("better working website"), true);
  assert.equal(
    BUILDORA_DEVELOPER_SYSTEM_PROMPT.includes("available validation checks have passed"),
    true
  );
  const agentsSrc = fs.readFileSync(path.join(process.cwd(), "src/lib/ai/agents.ts"), "utf8");
  const architectSrc = fs.readFileSync(
    path.join(process.cwd(), "src/app/api/projects/[id]/architect/route.ts"),
    "utf8"
  );
  assert.equal(agentsSrc.includes("BUILDORA_DEVELOPER_SYSTEM_PROMPT"), true);
  assert.equal(architectSrc.includes("BUILDORA_DEVELOPER_SYSTEM_PROMPT"), true);

  // Prepends system prompt when absent
  const injected = applyPositiveApiSystemPrompt([
    { role: "user", content: "Explain React hooks." },
  ]) as Array<{ role: string; content: string }>;
  assert.equal(injected.length, 2);
  assert.equal(injected[0].role, "system");
  assert.equal(injected[0].content.includes("POSITIVE TONE & CLEAR EXPLANATION STANDARD"), true);

  // Merges cleanly with existing leading system message and stays idempotent
  const merged = applyPositiveApiSystemPrompt([
    { role: "system", content: "You specialize in TypeScript." },
    { role: "user", content: "Help me debug." },
  ]) as Array<{ role: string; content: string }>;
  assert.equal(merged.length, 2);
  assert.equal(merged[0].content.includes("You specialize in TypeScript."), true);
  assert.equal(merged[0].content.includes("POSITIVE TONE & CLEAR EXPLANATION STANDARD"), true);

  const twice = applyPositiveApiSystemPrompt(merged);
  assert.equal(twice, merged);

  // Leaves non-array payloads untouched
  assert.equal(applyPositiveApiSystemPrompt(undefined), undefined);

  // Positive fallback wording when model returns empty prose
  const fallback = formatFinalAssistantResponse({
    rawAssistantText: "",
    changedPaths: ["src/App.tsx"],
    testSummary: "Great news — compiled 1 files cleanly with 0 errors.",
  });
  assert.equal(fallback.includes("Great — I completed the requested update"), true);
  assert.equal(fallback.includes("### Verification"), true);
});

test("Undeclared identifier check catches missing runtime variables without false positives", () => {
  const broken = validateUndeclaredIdentifiers([
    {
      path: "src/App.tsx",
      language: "typescript",
      content: `import React, { useState } from "react";
import { Bell } from "lucide-react";
export default function App() {
  const [alerts] = useState([{ severity: "Critical" }]);
  return <button><Bell /> {criticalAlertsCount + highAlertsCount}</button>;
}`,
    },
  ]);
  assert.equal(broken.some((e) => e.text.includes("criticalAlertsCount")), true);
  assert.equal(broken.some((e) => e.text.includes("highAlertsCount")), true);

  const clean = validateUndeclaredIdentifiers([
    {
      path: "src/App.tsx",
      language: "typescript",
      content: `import React, { useState } from "react";
import { Bell } from "lucide-react";
export default function App() {
  const [alerts] = useState([{ severity: "Critical" }, { severity: "High" }]);
  const criticalAlertsCount = alerts.filter((a) => a.severity === "Critical").length;
  const highAlertsCount = alerts.filter((a) => a.severity === "High").length;
  return <button onClick={() => console.log(window.location.href)}><Bell /> {criticalAlertsCount + highAlertsCount}</button>;
}`,
    },
  ]);
  assert.deepEqual(clean, []);
});

test("Intelligent Conversational Website Engine passes all 7 acceptance scenarios and real catalog import checks", async () => {
  // TEST 1: Portfolio website asks portfolio-specific clarifying questions (max 3)
  const t1Prompt = "Create a portfolio website.";
  assert.equal(detectProjectCategory(t1Prompt), "Portfolio");
  assert.equal(classifyPromptIntent(t1Prompt, false), "greenfield_complex");
  const t1Req = buildBaseRequirements({ prompt: t1Prompt, projectName: "My Portfolio" });
  const t1Qs = buildDynamicClarificationQuestions({
    prompt: t1Prompt,
    requirements: t1Req,
    alreadyAnsweredFields: new Set(),
    batchId: "b1",
  });
  assert.equal(t1Qs.length >= 1 && t1Qs.length <= 3, true);
  assert.equal(t1Qs.some((q) => q.field === "portfolio_type"), true);

  // TEST 2: E-commerce with roles/inventory/tracking skips already-answered roles/inventory questions
  const t2Prompt =
    "Create an e-commerce platform with customer and administrator dashboards, product inventory and order tracking.";
  assert.equal(detectProjectCategory(t2Prompt), "E-commerce");
  const t2Req = buildBaseRequirements({ prompt: t2Prompt, projectName: "ShopOS" });
  assert.equal(t2Req.userRoles.includes("Customer"), true);
  assert.equal(t2Req.userRoles.includes("Administrator"), true);
  assert.equal(t2Req.features.includes("Product inventory management"), true);
  assert.equal(t2Req.features.includes("Order tracking"), true);
  const t2Qs = buildDynamicClarificationQuestions({
    prompt: t2Prompt,
    requirements: t2Req,
    alreadyAnsweredFields: new Set(),
    batchId: "b2",
  });
  assert.equal(t2Qs.some((q) => q.field === "user_roles"), false);
  assert.equal(t2Qs.some((q) => q.field === "inventory_tracking"), false);
  assert.equal(t2Qs.length >= 1 && t2Qs.length <= 3, true);

  // TEST 3: Student LMS asks remaining assessments / live classes / access questions
  const t3Prompt =
    "Create a student learning management platform with teacher registration, recorded courses and student progress.";
  assert.equal(detectProjectCategory(t3Prompt), "Education platform");
  const t3Req = buildBaseRequirements({ prompt: t3Prompt, projectName: "LearnHub" });
  const t3Qs = buildDynamicClarificationQuestions({
    prompt: t3Prompt,
    requirements: t3Req,
    alreadyAnsweredFields: new Set(),
    batchId: "b3",
  });
  assert.equal(t3Qs.some((q) => q.field === "lms_features"), true);

  // TEST 4: Simple one-page business landing page skips unnecessary questions
  const t4Prompt = "Create a simple one-page business landing page.";
  assert.equal(classifyPromptIntent(t4Prompt, false), "greenfield_simple");
  const t4Req = buildBaseRequirements({ prompt: t4Prompt, projectName: "BizLanding" });
  const t4Plan = buildDeterministicPlan(t4Req, []);
  assert.equal(t4Plan.pageStructure.length >= 3, true);

  // TEST 5 & TEST 6: Continuous modifications on existing project target modification intent
  assert.equal(
    classifyPromptIntent("Change the dashboard background to dark blue.", true),
    "modification"
  );
  assert.equal(
    classifyPromptIntent("Add a wishlist to my shopping application.", true),
    "modification"
  );

  // TEST 7: Security prompt triggers security_audit intent (never fake complete security)
  assert.equal(classifyPromptIntent("Make the application secure.", true), "security_audit");

  // Answer merging & completeness statuses
  const { requirements: mergedReq, updatedQuestions } = applyAnswersToRequirements(
    t1Req,
    t1Qs,
    [{ questionId: t1Qs[0].id, value: "Agency / Studio portfolio" }]
  );
  assert.equal(updatedQuestions[0].status, "answered");
  assert.equal(
    computeCompletenessStatus({
      state: "AWAITING_APPROVAL",
      hasPendingQuestions: false,
      hasPlan: true,
      planApproved: false,
      hasPreview: false,
      hasValidationErrors: false,
    }),
    "Ready for project planning"
  );
  assert.equal(mergedReq.features.length >= t1Req.features.length, true);

  // Catalog matching + real Motion Template materialization compiles cleanly with esbuild!
  const matched = matchBuildoraCatalogForPrompt({ prompt: t2Prompt, category: "E-commerce" });
  assert.equal(matched.components.length >= 1, true);
  assert.equal(matched.animations.length, 0);
  assert.equal(matched.templates.length >= 1, true);

  const searched = searchBuildoraCatalog("marquee", 5);
  assert.equal(searched.length >= 1, true);

  const materialized = resolveCatalogFilesToMaterialize({
    templates: [matched.templates[0], matched.templates[1]].filter(Boolean),
  });
  assert.equal(
    materialized.some((f) => f.path === "src/styles/buildora-animations.css"),
    true
  );
  const importCtx = buildCatalogImportContext(materialized);
  assert.equal(importCtx.includes("BUILDORA MOTION PACKS"), true);

  const tplFile = materialized.find((f) => f.assetRef?.kind === "template");
  assert.ok(tplFile);

  const appRelTpl = `./${tplFile.path.replace(/^src\//, "").replace(/\.tsx$/, "")}`;
  const bundle = await bundleProjectPreview(
    [
      ...materialized.map((m) => ({
        path: m.path,
        language: m.language,
        content: m.content,
      })),
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react";
import "./styles/buildora-animations.css";
import { ${tplFile.exportName} } from "${appRelTpl}";
export default function App() {
  return (<div><${tplFile.exportName} /></div>);
}`,
      },
    ],
    "MotionTemplateImportCheck"
  );
  assert.equal(bundle.success, true, `Catalog import bundle failed: ${JSON.stringify(bundle.errors)}`);
  assert.equal(bundle.html.includes("bld-"), true);
});

test("React Bits, Magic UI, and Animate UI motion packs provide 36 valid esbuild-compiled interactive components", async () => {
  assert.equal(MOTION_PACK_META.length, 3);
  assert.equal(MOTION_PACK_ITEMS.length, 36);
  for (const packId of ["reactbits", "magicui", "animateui"] as const) {
    assert.equal(MOTION_PACK_ITEMS.filter((i) => i.pack === packId).length, 12);
  }

  const lucideErrors = validateLucideImports(
    MOTION_PACK_ITEMS.map((item) => ({
      path: item.fileName,
      language: "typescript",
      content: item.code,
    }))
  );
  assert.equal(lucideErrors.length, 0, `Invalid lucide icons in motion packs: ${JSON.stringify(lucideErrors)}`);

  for (const item of MOTION_PACK_ITEMS) {
    await esbuild.transform(item.code, {
      loader: "tsx",
      sourcefile: item.fileName,
    });
  }

  const materialized = resolveCatalogFilesToMaterialize({
    selectedIds: ["rb-spotlight-card", "mu-border-beam", "au-sliding-tabs"],
  });
  assert.equal(materialized.some((f) => f.path === "src/styles/motion-packs.css"), true);
  assert.equal(materialized.some((f) => f.path === "src/components/motion/SpotlightCard.tsx"), true);
  assert.equal(materialized.some((f) => f.path === "src/components/motion/BorderBeamCard.tsx"), true);
  assert.equal(materialized.some((f) => f.path === "src/components/motion/SlidingTabs.tsx"), true);

  const ctx = buildCatalogImportContext(materialized);
  assert.equal(ctx.includes("src/styles/motion-packs.css"), true);
  assert.equal(ctx.includes("SpotlightCard"), true);
  assert.equal(ctx.includes("BorderBeamCard"), true);
  assert.equal(ctx.includes("SlidingTabs"), true);

  const bundle = await bundleProjectPreview(
    [
      ...materialized.map((m) => ({ path: m.path, language: m.language, content: m.content })),
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react";
import "./styles/motion-packs.css";
import { SpotlightCard } from "./components/motion/SpotlightCard";
import { BorderBeamCard } from "./components/motion/BorderBeamCard";
import { SlidingTabs } from "./components/motion/SlidingTabs";
export default function App() {
  return <main><SlidingTabs /><SpotlightCard><BorderBeamCard>Live</BorderBeamCard></SpotlightCard></main>;
}`,
      },
    ],
    "MotionPacksBundleCheck"
  );
  assert.equal(bundle.success, true, `Motion packs bundle failed: ${JSON.stringify(bundle.errors)}`);
  assert.equal(bundle.html.includes("mp-border-beam-conic"), true);
});

test("bolt.diy workbench helpers support diff, search, file locking, prompt profiles, stack detection, and preview inspector", async () => {
  // 1) Prompt Library profiles (incl. read-only Discuss mode)
  assert.equal(BOLT_PROMPT_PROFILES.length, 4);
  assert.equal(getBoltPromptProfile("standard").editsFiles, true);
  assert.equal(getBoltPromptProfile("concise").editsFiles, true);
  assert.equal(getBoltPromptProfile("diligent").editsFiles, true);
  assert.equal(getBoltPromptProfile("discuss").editsFiles, false);
  assert.equal(getBoltPromptProfile("unknown").id, "standard");

  // 2) File Locking normalizes relative paths and blocks traversal
  const locks = normalizeLockedPaths(["/src/App.tsx", "./src\\App.tsx", "../../etc/passwd", "src/index.css"]);
  assert.deepEqual(locks, ["src/App.tsx", "src/index.css"]);
  assert.equal(isFileLocked("/src/App.tsx", locks), true);
  assert.equal(isFileLocked("src/components/Hero.tsx", locks), false);
  assert.equal(isFileLocked("../src/App.tsx", locks), false);

  // 3) Unified line diff engine
  const diff = computeLineDiff("line1\nold2\nline3", "line1\nnew2a\nnew2b\nline3");
  assert.equal(diff.hasChanges, true);
  assert.equal(diff.removedCount, 1);
  assert.equal(diff.addedCount, 2);
  assert.equal(diff.unchangedCount, 2);
  const sameDiff = computeLineDiff("a\nb", "a\nb");
  assert.equal(sameDiff.hasChanges, false);
  assert.equal(sameDiff.unchangedCount, 2);

  // 4) Full-text and regex codebase search
  const files = [
    { path: "src/App.tsx", content: "export default function App() {\n  return <Hero title=\"Hello\" />;\n}" },
    { path: "src/Hero.tsx", content: "export function Hero() { return <h1>hello world</h1>; }" },
  ];
  const ci = searchWorkspaceFiles(files, "hello");
  assert.equal(ci.matches.length, 2);
  assert.equal(ci.filesMatched, 2);
  assert.equal(ci.error, null);
  const cs = searchWorkspaceFiles(files, "Hello", { caseSensitive: true });
  assert.equal(cs.matches.length, 1);
  const rx = searchWorkspaceFiles(files, "Hero|App", { useRegex: true });
  assert.equal(rx.matches.length >= 2, true);
  const badRx = searchWorkspaceFiles(files, "[unclosed", { useRegex: true });
  assert.ok(badRx.error);

  // 5) Starter stack detection
  assert.equal(detectStarterStack([]).id, "empty");
  assert.equal(detectStarterStack([{ path: "src/App.tsx", content: "className='p-4'" }]).id, "react-tsx");
  assert.equal(detectStarterStack([{ path: "src/app/layout.tsx" }, { path: "src/app/page.tsx" }]).id, "nextjs");
  assert.equal(detectStarterStack([{ path: "index.html" }]).id, "static-html");

  // 6) Inspector prompt formatting
  const ref = formatInspectedElementPrompt({
    tag: "BUTTON",
    id: "cta-btn",
    classes: "bg-black text-white",
    text: "Start Building",
    selector: "button#cta-btn",
  });
  assert.equal(ref.includes("<button>"), true);
  assert.equal(ref.includes("#cta-btn"), true);
  assert.equal(ref.includes("Start Building"), true);

  // 7) Live preview HTML includes inspector postMessage bridge
  const bundled = await bundleProjectPreview(
    [{ path: "src/App.tsx", language: "typescript", content: "export default function App(){return <h1>Hi</h1>;}" }],
    "InspectorCheck"
  );
  assert.equal(bundled.success, true);
  assert.equal(bundled.html.includes("buildora:inspector-toggle"), true);
  assert.equal(bundled.html.includes("buildora:element-selected"), true);
});

test("bundler resolves src/main.tsx relative imports, rejects unresolved local imports, and injects safe tailwind.config theme", async () => {
  // 1) Entry src/main.tsx with createRoot() must resolve "./App" relative to "src/" (NOT leave it external!)
  const mainEntry = await bundleProjectPreview(
    [
      {
        path: "tailwind.config.js",
        language: "javascript",
        content: `export default { darkMode: "class", theme: { extend: { colors: { cyber: { 900: "#0b0f19" }, accent: "#06b6d4" } } }, plugins: [require("evil")] };`,
      },
      {
        path: "index.html",
        language: "html",
        content: `<!doctype html><html lang="en" class="dark"><body><div id="root"></div></body></html>`,
      },
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react"; export default function App() { return <div className="bg-cyber-900 text-accent">SentinelLive</div>; }`,
      },
      {
        path: "src/main.tsx",
        language: "typescript",
        content: `import React from "react"; import ReactDOM from "react-dom/client"; import App from "./App"; ReactDOM.createRoot(document.getElementById("root")!).render(<App />);`,
      },
    ],
    "MainEntryCheck"
  );
  assert.equal(mainEntry.success, true, `main.tsx bundle failed: ${JSON.stringify(mainEntry.errors)}`);
  assert.equal(mainEntry.html.includes("SentinelLive"), true);
  assert.equal(mainEntry.html.includes('from "./App"'), false);
  assert.equal(mainEntry.html.includes('tailwind.config = {"darkMode":"class"'), true);
  assert.equal(mainEntry.html.includes("#0b0f19"), true);
  assert.equal(mainEntry.html.includes("evil"), false);
  assert.equal(mainEntry.html.includes('class="dark"'), true);
  assert.equal(mainEntry.html.includes("showFallbackError"), true);

  // 2) Missing local relative import must fail loudly instead of emitting a blank screen
  const missingLocal = await bundleProjectPreview(
    [
      {
        path: "src/App.tsx",
        language: "typescript",
        content: `import React from "react"; import { Ghost } from "./DoesNotExist"; export default function App() { return <Ghost />; }`,
      },
    ],
    "MissingLocalCheck"
  );
  assert.equal(missingLocal.success, false);
  assert.equal(missingLocal.errors.some((e) => e.text.includes("Unresolved local import")), true);
});
