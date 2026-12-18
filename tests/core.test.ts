import test from "node:test";
import assert from "node:assert/strict";
import { encryptSecret, decryptSecret, maskSecret } from "../src/lib/crypto.ts";
import { runStaticSecurityScan, computeOverallRisk } from "../src/lib/security/scanner.ts";
import { bundleProjectPreview } from "../src/lib/preview/bundler.ts";
import { createZipBuffer } from "../src/lib/projects/zip.ts";
import { normalizeModelId } from "../src/lib/ai/models.ts";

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

test("AES-256-GCM encrypts, decrypts, and masks credentials", () => {
  const secret = "postgresql://user:supersecret@db.example.com:5432/prod";
  const encrypted = encryptSecret(secret);
  assert.notEqual(encrypted, secret);
  assert.equal(encrypted.split(".").length, 3);
  assert.equal(decryptSecret(encrypted), secret);
  assert.equal(maskSecret(secret).includes("supersecret"), false);
});

test("Static security scanner distinguishes confirmed vulnerabilities from clean code", () => {
  const vulnerable = [
    {
      path: "src/api.ts",
      language: "typescript",
      content: `const apiKey = "AIzaSyD1234567890ABCDEFGHIJKLMNOPQRSTUV";\nconst q = pool.query(\`SELECT * FROM users WHERE id = \${userId}\`);`,
    },
  ];
  const findings = runStaticSecurityScan(vulnerable);
  assert.equal(findings.length >= 2, true);
  assert.equal(findings.some((f) => f.severity === "critical" && f.confidence === "confirmed"), true);
  assert.equal(findings.some((f) => f.category === "SQL Injection" && f.confidence === "confirmed"), true);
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
