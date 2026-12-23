import test from "node:test";
import assert from "node:assert/strict";
import { encryptSecret, decryptSecret, maskSecret } from "../src/lib/crypto.ts";
import { runStaticSecurityScan, computeOverallRisk } from "../src/lib/security/scanner.ts";
import { bundleProjectPreview, validateLucideImports } from "../src/lib/preview/bundler.ts";
import { createZipBuffer } from "../src/lib/projects/zip.ts";
import { normalizeModelId, buildFailoverCandidateList } from "../src/lib/ai/models.ts";
import { ensureLocalCustomLlmReady, isLoopbackUrl, LocalLlmRuntimeError } from "../src/lib/ai/local-runtime.ts";
import {
  sanitizeDownloadFilename,
  sanitizeRelativeProjectPath,
  validateGithubRepoUrl,
} from "../src/lib/security/paths.ts";
import { assertSafeExternalPgUrl } from "../src/lib/security/network.ts";
import { checkRateLimit } from "../src/lib/security/rate-limit.ts";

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
  assert.equal(isLoopbackUrl("http://127.0.0.1:8090/v1"), true);
  assert.equal(isLoopbackUrl("http://localhost:8090/v1"), true);
  assert.equal(isLoopbackUrl("https://llm.example.com/v1"), false);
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
});
