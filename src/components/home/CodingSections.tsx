"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Bot,
  Cpu,
  Database,
  ShieldCheck,
  Terminal,
  GitBranch,
  Rocket,
  Code2,
  Layers,
  Lock,
  Sparkles,
  ArrowRight,
  CheckCircle2,
  RefreshCw,
  FileCode2,
  Workflow,
} from "lucide-react";
import type { HomepageTelemetry } from "@/lib/public/showcase";
import {
  Reveal,
  CodeRevealBlock,
  FourPointStar,
  type RevealVariant,
} from "./RevealPrimitives";

interface CodingSectionsProps {
  telemetry: HomepageTelemetry;
  isAuthenticated: boolean;
}

const MODEL_PROVIDERS = {
  gemini: {
    name: "Google Gemini 4",
    sdk: "@google/genai · Interactions API (v1)",
    badge: "PRIMARY ENGINE",
    summary:
      "Stateful multi-turn interactions with native multimodal image/code ingestion, real-time SSE token deltas, structured JSON schemas, and automatic model normalization.",
    models: [
      {
        id: "gemini-4-hydrogen",
        context: "1M Tokens",
        role: "Balanced default agentic coding & full-stack generation",
      },
      {
        id: "gemini-4-neon",
        context: "1M Tokens",
        role: "Frontier intelligence with ultra-fast end-to-end build completion",
      },
      {
        id: "gemini-4-carbon",
        context: "1M Tokens",
        role: "Deep reasoning for complex schemas & security vulnerability audits",
      },
      {
        id: "gemini-3.5-flash-lite",
        context: "1M Tokens",
        role: "High-throughput low-latency planning & lightweight edits",
      },
    ],
    code: [
      'import { GoogleGenAI } from "@google/genai";',
      "",
      "const ai = new GoogleGenAI({ apiKey: resolvedGeminiKey });",
      "const stream = await ai.interactions.create({",
      '  model: "gemini-4-hydrogen",',
      "  system_instruction: frontendAgentSystemPrompt,",
      "  previous_interaction_id: conversation.last_interaction_id,",
      "  input: promptWithFilesAndImages,",
      "  stream: true,",
      "});",
      "",
      "for await (const event of stream) {",
      '  if (event.event_type === "step.delta" && event.delta?.type === "text") {',
      '    emitSse("token", { text: event.delta.text });',
      "  }",
      "}",
    ],
  },
  openai: {
    name: "OpenAI Frontier",
    sdk: "OpenAI Chat Completions REST API",
    badge: "CONFIGURABLE",
    summary:
      "Drop-in support for GPT-4.1, GPT-4o, and o4-mini with multimodal image URLs, strict JSON object responses, and per-project model overrides.",
    models: [
      {
        id: "gpt-4.1",
        context: "1M Tokens",
        role: "High-precision TypeScript, API & instruction following",
      },
      {
        id: "gpt-4o",
        context: "128K Tokens",
        role: "Multimodal UI wireframe-to-code & interactive workflows",
      },
      {
        id: "o4-mini",
        context: "200K Tokens",
        role: "Fast algorithmic logic, SQL query optimization & verification",
      },
    ],
    code: [
      'const res = await fetch("https://api.openai.com/v1/chat/completions", {',
      '  method: "POST",',
      "  headers: {",
      '    "Content-Type": "application/json",',
      "    Authorization: `Bearer ${resolvedOpenAiKey}`,",
      "  },",
      "  body: JSON.stringify({",
      '    model: "gpt-4.1",',
      "    messages: [",
      '      { role: "system", content: systemInstruction },',
      '      { role: "user", content: multimodalUserParts },',
      "    ],",
      "  }),",
      "});",
    ],
  },
  claude: {
    name: "Anthropic Claude",
    sdk: "Anthropic Messages API (/v1/messages)",
    badge: "CONFIGURABLE",
    summary:
      "Direct integration with Claude Sonnet 4.5, Opus 4.1, and Haiku 4.5 supporting base64 image inspection, architectural refactoring, and token usage metering.",
    models: [
      {
        id: "claude-sonnet-4-5",
        context: "200K Tokens",
        role: "Production React UI craftsmanship & incremental file diffs",
      },
      {
        id: "claude-opus-4-1",
        context: "200K Tokens",
        role: "Deep multi-module architecture & security threat modeling",
      },
      {
        id: "claude-haiku-4-5",
        context: "200K Tokens",
        role: "Rapid code edits, validation & classification tasks",
      },
    ],
    code: [
      'const res = await fetch("https://api.anthropic.com/v1/messages", {',
      '  method: "POST",',
      "  headers: {",
      '    "Content-Type": "application/json",',
      '    "x-api-key": resolvedAnthropicKey,',
      '    "anthropic-version": "2023-06-01",',
      "  },",
      "  body: JSON.stringify({",
      '    model: "claude-sonnet-4-5",',
      "    max_tokens: 8192,",
      "    system: systemInstruction,",
      '    messages: [{ role: "user", content: contentBlocks }],',
      "  }),",
      "});",
    ],
  },
} as const;

const MONACO_SAMPLES = [
  {
    path: "src/App.tsx",
    lang: "TSX / React 19",
    lines: [
      'import React, { useState } from "react";',
      'import { ShieldCheck, Database } from "lucide-react";',
      "",
      "export default function SecurityConsole() {",
      '  const [filter, setFilter] = useState<"all" | "confirmed">("confirmed");',
      "  return (",
      '    <main className="min-h-screen bg-[#0D343E] text-[#EFECE6] p-8">',
      '      <header className="flex items-center justify-between border-b border-white/15 pb-5">',
      '        <h1 className="text-2xl font-bold uppercase">Zero-Trust Monitor</h1>',
      "        <ShieldCheck className=\"w-6 h-6 text-[#E5A9AA]\" />",
      "      </header>",
      "      {/* Live esbuild preview executes this TSX directly in-browser */}",
      "    </main>",
      "  );",
      "}",
    ],
  },
  {
    path: "db/schema.sql",
    lang: "PostgreSQL DDL",
    lines: [
      "CREATE TABLE IF NOT EXISTS projects (",
      "  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),",
      "  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,",
      "  name TEXT NOT NULL,",
      "  framework TEXT NOT NULL DEFAULT 'Next.js (TypeScript)',",
      "  deployment_status TEXT NOT NULL DEFAULT 'not_deployed',",
      "  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()",
      ");",
      "",
      "ALTER TABLE projects ENABLE ROW LEVEL SECURITY;",
      "CREATE POLICY projects_owner_policy ON projects",
      "  USING (user_id::text = current_setting('app.current_user_id', true));",
    ],
  },
  {
    path: "src/app/api/auth/session/route.ts",
    lang: "TypeScript API",
    lines: [
      'import { z } from "zod";',
      'import { createSessionCookieFromIdToken, setSessionCookie } from "@/lib/auth/session";',
      'import { ensureUserDocuments } from "@/lib/db/firestore-store";',
      "",
      "const sessionSchema = z.object({",
      "  idToken: z.string().min(20),",
      "});",
      "",
      "export async function POST(req: Request) {",
      "  const body = sessionSchema.parse(await req.json());",
      "  const verified = await createSessionCookieFromIdToken(body.idToken);",
      "  await ensureUserDocuments({ uid: verified.uid, email: verified.email });",
      "  await setSessionCookie(verified.sessionCookie);",
      "  return Response.json({ authenticated: true, uid: verified.uid });",
      "}",
    ],
  },
  {
    path: "workers/audit_service.py",
    lang: "Python FastAPI",
    lines: [
      "from fastapi import FastAPI, HTTPException",
      "from pydantic import BaseModel",
      "import hashlib",
      "",
      "app = FastAPI(title='Buildora Audit Worker')",
      "",
      "class ArtifactChecksum(BaseModel):",
      "    project_id: str",
      "    payload: str",
      "",
      "@app.post('/verify-checksum')",
      "def verify_checksum(item: ArtifactChecksum):",
      "    digest = hashlib.sha256(item.payload.encode('utf-8')).hexdigest()",
      "    return {'project_id': item.project_id, 'sha256': digest}",
    ],
  },
];

const REVEAL_DEMO_VARIANTS: Array<{
  variant: RevealVariant;
  label: string;
  desc: string;
}> = [
  { variant: "curtain-up", label: "Curtain Up", desc: "Clip-path vertical slice reveal" },
  { variant: "curtain-left", label: "Curtain Left", desc: "Editorial horizontal wipe" },
  { variant: "curtain-right", label: "Curtain Right", desc: "Reverse edge wipe" },
  { variant: "iris-reveal", label: "Iris Aperture", desc: "Zoomed frame unclip" },
  { variant: "tilt-up", label: "3D Tilt Settle", desc: "Perspective X-axis straighten" },
  { variant: "flip-card", label: "Flip Card", desc: "3D Y-axis architectural turn" },
  { variant: "blur-focus", label: "Optical Blur Focus", desc: "Rack-focus sharp settle" },
  { variant: "diagonal-shear", label: "Diagonal Shear", desc: "Skewed polygon sweep" },
  { variant: "drop-bounce", label: "Spring Drop", desc: "Overshoot spring settle" },
  { variant: "scale-in", label: "Geometric Scale", desc: "Center scale reveal" },
  { variant: "fade-rise", label: "Fade Rise", desc: "Classic vertical lift" },
  { variant: "line-expand", label: "Hairline Draw", desc: "X-axis rule extension" },
];

export default function CodingSections({
  telemetry,
  isAuthenticated,
}: CodingSectionsProps) {
  const [activeProvider, setActiveProvider] = useState<"gemini" | "openai" | "claude">(
    "gemini"
  );
  const [activeMonacoIdx, setActiveMonacoIdx] = useState(0);
  const [demoVariant, setDemoVariant] = useState<RevealVariant>("diagonal-shear");
  const [demoNonce, setDemoNonce] = useState(1);

  const selectedProvider = MODEL_PROVIDERS[activeProvider];
  const selectedFile = MONACO_SAMPLES[activeMonacoIdx];
  const ctaHref = isAuthenticated ? "/dashboard/projects/new" : "/register";

  return (
    <>
      {/* ===================================================================== */}
      {/* PAGE 06 — AI WEB BUILDING PIPELINE (PROMPT TO PRODUCTION)             */}
      {/* ===================================================================== */}
      <section
        id="page-06"
        data-page="06"
        className="w-full bg-[#0D343E] text-[#EFECE6] py-20 md:py-28 border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-4">
              <Reveal variant="curtain-left">
                <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#E5A9AA]">
                  / 06 · AI WEB BUILDING ENGINE
                </p>
              </Reveal>
              <Reveal variant="blur-focus" delayMs={100}>
                <h2 className="font-display text-4xl md:text-6xl font-bold uppercase leading-[0.94]">
                  FROM NATURAL LANGUAGE PROMPT TO COMPILED FULL-STACK CODEBASE.
                </h2>
              </Reveal>
            </div>
            <div className="lg:col-span-5">
              <Reveal variant="fade-rise" delayMs={180}>
                <p className="text-sm leading-relaxed text-[#EFECE6]/80">
                  Every prompt in Buildora AI drives a deterministic engineering pipeline backed by
                  Cloud Firestore persistence, server-sent event (SSE) streaming, in-memory{" "}
                  <code className="font-mono text-white">esbuild</code> compilation, and automated
                  vulnerability checks—never static mockups or fake terminal logs.
                </p>
              </Reveal>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-9 gap-3">
            {[
              { step: "01", title: "Intent Parse", detail: "Prompt + attachments" },
              { step: "02", title: "AST Plan", detail: "Pages, APIs, tables" },
              { step: "03", title: "SQL DDL", detail: "Normalized schema" },
              { step: "04", title: "Backend API", detail: "Route handlers & auth" },
              { step: "05", title: "React TSX", detail: "Responsive UI stream" },
              { step: "06", title: "Version Snap", detail: "Auto JSONB backup" },
              { step: "07", title: "esbuild Check", detail: "Real TS/JSX compile" },
              { step: "08", title: "Security Scan", detail: "Confirmed vs suspected" },
              { step: "09", title: "Live Preview", detail: "Sandboxed runtime" },
            ].map((item, idx) => (
              <Reveal key={item.step} variant="drop-bounce" delayMs={idx * 55}>
                <div className="h-full border border-white/15 bg-[#09242B] p-4 flex flex-col justify-between gap-4 hover:border-[#E5A9AA] transition-colors">
                  <span className="font-mono-label text-[10px] text-[#E5A9AA]">{item.step}</span>
                  <div>
                    <p className="font-display text-lg font-bold uppercase leading-tight">
                      {item.title}
                    </p>
                    <p className="font-mono text-[10px] text-white/65 mt-1">{item.detail}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <CodeRevealBlock
            title="src/lib/ai/agents.ts · Pipeline Entrypoint"
            language="TypeScript"
            theme="teal"
            lines={[
              "export async function* orchestrateBuildWorkflow(opts: BuildWorkflowOptions) {",
              "  // 1. Load existing files from Cloud Firestore for incremental edits",
              "  const existingFiles = await listProjectFiles(opts.projectId);",
              "  // 2. Planner Agent produces strict JSON architecture & target file list",
              "  const plan = await runPlannerAgent({ prompt: opts.prompt, existingFiles });",
              "  // 3. Database Agent proposes Firestore / SQL schemas & migration approvals",
              "  if (plan.databaseTables.length > 0) await runDatabaseAgent(plan);",
              "  // 4. Backend + Frontend Agents stream tokens & emit <buildora_file> diffs",
              "  for await (const event of streamCodeGeneration(plan)) yield event;",
              "  // 5. Testing Agent bundles via esbuild; Security Agent audits every file",
              "  yield { type: 'test.result', data: await bundleProjectPreview(latestFiles) };",
              "  yield { type: 'security.result', data: await executeProjectSecurityScan(latestFiles) };",
              "}",
            ]}
          />
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 07 — MULTI-AGENT ORCHESTRATION (PLANNER, FRONTEND, BACKEND)      */}
      {/* ===================================================================== */}
      <section
        id="page-07"
        data-page="07"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="space-y-12">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <Reveal variant="curtain-left">
                <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#6F0D10]">
                  / 07 · MULTI-AGENT ORCHESTRATION · PART I
                </p>
              </Reveal>
              <Reveal variant="curtain-up" delayMs={80}>
                <h2 className="font-display text-4xl md:text-6xl font-bold uppercase leading-[0.94]">
                  SPECIALIZED AGENTS FOR ARCHITECTURE, UI &amp; BACKEND LOGIC.
                </h2>
              </Reveal>
            </div>
            <Link
              href={isAuthenticated ? "/dashboard/agents" : "/login"}
              className="inline-flex items-center gap-2 bg-[#141414] hover:bg-[#6F0D10] text-[#EFECE6] px-5 py-3 font-mono-label text-xs uppercase tracking-[0.14em] transition-colors"
            >
              <Bot className="w-4 h-4" />
              OPEN AGENT CONTROL CENTER
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[
              {
                num: "AGENT 01",
                name: "Planner Agent",
                mode: "Structured JSON Schema",
                points: [
                  "Parses user intent + uploaded docs or screenshots",
                  "Determines new build vs. targeted incremental edit",
                  "Maps required pages, API routes, and SQL tables",
                  "Emits explicit filesToWrite graph before codegen",
                ],
                sample: `{
  "summary": "Cybersecurity console with RBAC",
  "isIncrementalModification": false,
  "pages": ["/login", "/dashboard", "/users"],
  "databaseTables": ["users", "audit_logs"],
  "filesToWrite": ["src/App.tsx", "db/schema.sql"]
}`,
              },
              {
                num: "AGENT 02",
                name: "Frontend Agent",
                mode: "Streaming TSX + Tailwind",
                points: [
                  "Streams live component code token-by-token",
                  "Generates React hooks, responsive layouts & motion",
                  "Reads existing files on follow-up edits to preserve state",
                  "Outputs valid entry modules ready for esbuild preview",
                ],
                sample: `<buildora_file path="src/App.tsx" action="upsert">
export default function App() {
  const [theme, setTheme] = useState("silver-gold");
  return <DashboardShell theme={theme} />;
}
</buildora_file>`,
              },
              {
                num: "AGENT 03",
                name: "Backend Agent",
                mode: "Route Handlers & Zod",
                points: [
                  "Generates REST endpoints & business logic handlers",
                  "Enforces parameterized SQL ($1, $2) & input schemas",
                  "Separates server-only secrets from client bundles",
                  "Logs execution duration & output metadata in DB",
                ],
                sample: `export async function POST(req: Request) {
  const payload = createItemSchema.parse(await req.json());
  const ref = await getAdminDb().collection("items").add({
    name: payload.name,
  });
  return NextResponse.json({ id: ref.id }, { status: 201 });
}`,
              },
            ].map((agent, idx) => (
              <Reveal key={agent.name} variant="flip-card" delayMs={idx * 110}>
                <div className="h-full bg-[#F6F4EF] border border-[#141414]/15 p-6 flex flex-col justify-between gap-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[#141414]/12 pb-3">
                      <span className="font-mono-label text-[10px] tracking-[0.16em] text-[#6F0D10] font-semibold">
                        {agent.num}
                      </span>
                      <span className="font-mono text-[10px] px-2 py-0.5 bg-[#0D343E] text-white">
                        {agent.mode}
                      </span>
                    </div>
                    <h3 className="font-display text-3xl font-bold uppercase">{agent.name}</h3>
                    <ul className="space-y-2 text-xs text-[#4A4843]">
                      {agent.points.map((pt) => (
                        <li key={pt} className="flex items-start gap-2">
                          <span className="text-[#6F0D10] font-bold">/</span>
                          <span>{pt}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <pre className="bg-[#141414] text-[#EFECE6] p-3.5 font-mono text-[10px] leading-relaxed overflow-x-auto">
                    {agent.sample}
                  </pre>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 08 — MULTI-AGENT SYSTEM PART II (DATABASE, TESTING, SECURITY)    */}
      {/* ===================================================================== */}
      <section
        id="page-08"
        data-page="08"
        className="w-full bg-[#141414] text-[#EFECE6] py-20 md:py-28 border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3">
              <Reveal variant="curtain-right">
                <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#E5A9AA]">
                  / 08 · MULTI-AGENT ORCHESTRATION · PART II
                </p>
              </Reveal>
              <Reveal variant="curtain-up" delayMs={100}>
                <h2 className="font-display text-4xl md:text-6xl font-bold uppercase leading-[0.94]">
                  AUTONOMOUS SCHEMA DESIGN, ESBUILD VERIFICATION &amp; SECURITY AUDITS.
                </h2>
              </Reveal>
            </div>
            <div className="lg:col-span-5 font-mono text-xs text-white/70">
              All 6 agents record live status, execution milliseconds, and structured outputs to
              the <code className="text-white">agent_tasks</code> PostgreSQL table.
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {[
              {
                tag: "AGENT 04 · DATABASE",
                title: "Database Agent",
                icon: Database,
                desc: "Analyzes domain entities (e.g. students, teachers, courses, enrollments, attendance), generates normalized PostgreSQL tables with foreign keys, and stages migration SQL for explicit approval.",
              },
              {
                tag: "AGENT 05 · TESTING",
                title: "Testing Agent",
                icon: Terminal,
                desc: "Runs real esbuild AST & bundler checks across every .ts, .tsx, .js, .jsx, and .json file in the workspace—flagging exact file and line compilation errors before preview launch.",
              },
              {
                tag: "AGENT 06 · SECURITY",
                title: "Security Agent",
                icon: ShieldCheck,
                desc: "Executes static pattern scans plus Gemini/LLM security review against real generated code, classifying confirmed vulnerabilities vs suspected issues with concrete remediations.",
              },
            ].map((item, idx) => {
              const Icon = item.icon;
              return (
                <Reveal key={item.title} variant="diagonal-shear" delayMs={idx * 120}>
                  <div className="h-full border border-white/15 bg-[#1B1D23] p-6 space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="font-mono-label text-[10px] tracking-[0.16em] text-[#E5A9AA]">
                        {item.tag}
                      </span>
                      <Icon className="w-5 h-5 text-[#E5A9AA]" />
                    </div>
                    <h3 className="font-display text-3xl font-bold uppercase">{item.title}</h3>
                    <p className="text-xs leading-relaxed text-white/75">{item.desc}</p>
                  </div>
                </Reveal>
              );
            })}
          </div>

          <CodeRevealBlock
            title="Real Agent Telemetry Persistence (Cloud Firestore agent_tasks)"
            language="TypeScript + Firestore"
            theme="dark"
            lines={[
              "await db.collection('agent_tasks').add({",
              "  project_id: opts.projectId, user_id: opts.userId,",
              "  agent_name: 'Testing', status: 'completed',",
              "  summary: 'Compiled 14 files cleanly with 0 errors.', duration_ms: 412",
              "});",
              "",
              "// Every run also meters actual token usage inside Firestore usage_records:",
              "await db.collection('usage_records').add({",
              "  user_id: opts.userId, model: 'gemini-4-hydrogen', total_tokens: 4820, credits_delta: 5",
              "});",
            ]}
          />
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 09 — MULTI-MODEL MATRIX: GEMINI 4, OPENAI & CLAUDE               */}
      {/* ===================================================================== */}
      <section
        id="page-09"
        data-page="09"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3">
              <Reveal variant="curtain-left">
                <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#6F0D10]">
                  / 09 · CONFIGURABLE MULTI-LLM ARCHITECTURE
                </p>
              </Reveal>
              <Reveal variant="blur-focus" delayMs={80}>
                <h2 className="font-display text-4xl md:text-6xl font-bold uppercase leading-[0.94]">
                  POWERED BY GEMINI 4, OPENAI &amp; ANTHROPIC CLAUDE.
                </h2>
              </Reveal>
            </div>
            <div className="lg:col-span-5 flex flex-wrap gap-2 lg:justify-end">
              {[
                { label: "GEMINI", ready: telemetry.geminiConfigured },
                { label: "OPENAI", ready: telemetry.openaiConfigured },
                { label: "CLAUDE", ready: telemetry.anthropicConfigured },
              ].map((st) => (
                <span
                  key={st.label}
                  className={`px-3 py-1.5 font-mono-label text-[10px] uppercase tracking-[0.14em] border ${
                    st.ready
                      ? "bg-emerald-700 text-white border-emerald-700"
                      : "bg-[#F6F4EF] text-[#5C5953] border-[#141414]/20"
                  }`}
                >
                  {st.label}: {st.ready ? "ENV READY" : "INTEGRATIONS / ENV"}
                </span>
              ))}
            </div>
          </div>

          {/* Interactive Provider Tabs */}
          <div className="flex flex-wrap gap-2 border-b border-[#141414]/15 pb-4">
            {(["gemini", "openai", "claude"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setActiveProvider(key)}
                className={`px-5 py-2.5 font-mono-label text-xs uppercase tracking-[0.14em] border transition-colors cursor-pointer ${
                  activeProvider === key
                    ? "bg-[#6F0D10] text-white border-[#6F0D10]"
                    : "bg-[#F6F4EF] text-[#141414] border-[#141414]/20 hover:bg-[#141414] hover:text-white"
                }`}
              >
                {MODEL_PROVIDERS[key].name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            <div className="lg:col-span-6 space-y-5">
              <div className="bg-[#F6F4EF] border border-[#141414]/15 p-6 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-[#6F0D10]">
                    {selectedProvider.sdk}
                  </span>
                  <span className="font-mono text-[10px] px-2 py-0.5 bg-[#0D343E] text-white">
                    {selectedProvider.badge}
                  </span>
                </div>
                <h3 className="font-display text-3xl font-bold uppercase">
                  {selectedProvider.name}
                </h3>
                <p className="text-xs leading-relaxed text-[#4A4843]">
                  {selectedProvider.summary}
                </p>
              </div>

              <div className="divide-y divide-[#141414]/12 border border-[#141414]/15 bg-[#F6F4EF]">
                {selectedProvider.models.map((m) => (
                  <div key={m.id} className="p-4 flex items-center justify-between gap-4">
                    <div>
                      <p className="font-mono text-xs font-bold text-[#0D343E]">{m.id}</p>
                      <p className="text-xs text-[#4A4843] mt-0.5">{m.role}</p>
                    </div>
                    <span className="font-mono-label text-[10px] uppercase px-2 py-1 border border-[#141414]/15 shrink-0">
                      {m.context}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-6">
              <CodeRevealBlock
                key={activeProvider}
                title={`src/lib/ai/client.ts · ${selectedProvider.name} Adapter`}
                language="TypeScript"
                theme="dark"
                lines={[...selectedProvider.code]}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 10 — REAL-TIME SSE STREAMING & INCREMENTAL DIFFS                 */}
      {/* ===================================================================== */}
      <section
        id="page-10"
        data-page="10"
        className="w-full bg-[#0D343E] text-[#EFECE6] py-20 md:py-28 border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#E5A9AA]">
                / 10 · STREAMING SSE &amp; FOLLOW-UP DIFFS
              </p>
            </Reveal>
            <Reveal variant="curtain-up" delayMs={100}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                INCREMENTAL EDITS WITHOUT REGENERATING YOUR ENTIRE APP.
              </h2>
            </Reveal>
            <Reveal variant="fade-rise" delayMs={180}>
              <p className="text-sm text-[#EFECE6]/80 leading-relaxed">
                When you follow up with{" "}
                <span className="font-mono text-white">
                  &ldquo;Change the dashboard theme to silver and gold&rdquo;
                </span>
                , Buildora passes existing project file context and{" "}
                <code className="font-mono text-white">previous_interaction_id</code> to modify only
                the affected style &amp; component files while streaming every step over Server-Sent
                Events with AbortController cancellation.
              </p>
            </Reveal>
            <div className="grid grid-cols-2 gap-3 pt-2 font-mono text-[11px]">
              {[
                "event: agent.status",
                "event: token",
                "event: file.updated",
                "event: version.created",
              ].map((ev) => (
                <div key={ev} className="border border-white/20 bg-[#09242B] px-3 py-2">
                  {ev}
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7">
            <CodeRevealBlock
              title="src/app/api/projects/[id]/builder/stream/route.ts"
              language="TypeScript SSE"
              theme="teal"
              lines={[
                "const stream = new ReadableStream({",
                "  async start(controller) {",
                "    const send = (event: string, data: unknown) =>",
                "      controller.enqueue(encoder.encode(`event: ${event}\\ndata: ${JSON.stringify(data)}\\n\\n`));",
                "",
                "    for await (const evt of orchestrateBuildWorkflow({",
                "      userId: user.id,",
                "      projectId,",
                "      conversationId: conv.id,",
                "      previousInteractionId: conv.last_interaction_id,",
                "      signal: req.signal, // Wired to UI Stop Generation button",
                "    })) {",
                "      send(evt.type, evt.data);",
                "    }",
                "  },",
                "});",
              ]}
            />
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 11 — SANDBOXED LIVE EXECUTION RUNTIME (ESBUILD VIRTUAL FS)       */}
      {/* ===================================================================== */}
      <section
        id="page-11"
        data-page="11"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 order-2 lg:order-1">
            <CodeRevealBlock
              title="src/lib/preview/bundler.ts · In-Memory Virtual FS Plugin"
              language="TypeScript"
              theme="light"
              lines={[
                "const virtualPlugin: esbuild.Plugin = {",
                '  name: "buildora-virtual-fs",',
                "  setup(build) {",
                "    build.onResolve({ filter: /.*/ }, (args) => {",
                '      if (args.path.startsWith("@/")) return resolveFromDbFiles("src", args.path.slice(2));',
                '      if (args.path.startsWith(".")) return resolveRelative(args.importer, args.path);',
                "      return { path: args.path, external: true }; // Mapped via ESM importmap",
                "    });",
                "    build.onLoad({ filter: /.*/, namespace: 'virtual' }, (args) => {",
                "      const file = fileMap.get(args.path);",
                "      return { contents: file.content, loader: detectEsbuildLoader(file.path) };",
                "    });",
                "  },",
                "};",
              ]}
            />
          </div>

          <div className="lg:col-span-5 space-y-5 order-1 lg:order-2">
            <Reveal variant="curtain-right">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#6F0D10]">
                / 11 · LIVE SANDBOXED EXECUTION
              </p>
            </Reveal>
            <Reveal variant="tilt-up" delayMs={100}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                REAL EXECUTABLE PREVIEWS COMPILED STRAIGHT FROM POSTGRESQL.
              </h2>
            </Reveal>
            <Reveal variant="fade-rise" delayMs={180}>
              <p className="text-sm text-[#4A4843] leading-relaxed">
                No static screenshots. Buildora pulls your generated React/TSX/CSS modules from
                Cloud Firestore, resolves internal imports inside an isolated{" "}
                <code className="font-mono bg-white px-1">esbuild</code> virtual filesystem plugin,
                injects a React <code className="font-mono bg-white px-1">ErrorBoundary</code> +{" "}
                <code className="font-mono bg-white px-1">postMessage</code> bridge, and runs the
                live application across Desktop, Tablet, and Mobile viewports.
              </p>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 12 — MONACO CODE WORKSPACE & FILE EXPLORER                       */}
      {/* ===================================================================== */}
      <section
        id="page-12"
        data-page="12"
        className="w-full bg-[#141414] text-[#EFECE6] py-20 md:py-28 border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-10">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="space-y-3 max-w-2xl">
              <Reveal variant="curtain-left">
                <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#E5A9AA]">
                  / 12 · MONACO CODE WORKSPACE
                </p>
              </Reveal>
              <Reveal variant="curtain-up" delayMs={100}>
                <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                  FULL MONACO EDITOR FOR TSX, TYPESCRIPT, SQL, PYTHON &amp; JSON.
                </h2>
              </Reveal>
            </div>
            <Link
              href={isAuthenticated ? "/dashboard/editor" : "/login"}
              className="inline-flex items-center gap-2 border border-white/25 hover:bg-white hover:text-[#141414] px-5 py-3 font-mono-label text-xs uppercase tracking-[0.14em] transition-colors"
            >
              <Code2 className="w-4 h-4" />
              LAUNCH CODE EDITOR
            </Link>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 border border-white/15 bg-[#191B20]">
            {/* Interactive File Explorer */}
            <div className="lg:col-span-4 border-b lg:border-b-0 lg:border-r border-white/15 p-4 space-y-2">
              <p className="font-mono-label text-[10px] uppercase tracking-[0.16em] text-white/50 px-2 pb-2 border-b border-white/10">
                WORKSPACE EXPLORER
              </p>
              {MONACO_SAMPLES.map((sample, idx) => (
                <button
                  key={sample.path}
                  type="button"
                  onClick={() => setActiveMonacoIdx(idx)}
                  className={`w-full text-left px-3 py-2.5 font-mono text-xs flex items-center justify-between transition-colors cursor-pointer ${
                    activeMonacoIdx === idx
                      ? "bg-[#6F0D10] text-white"
                      : "hover:bg-white/10 text-white/80"
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <FileCode2 className="w-3.5 h-3.5 shrink-0" />
                    {sample.path}
                  </span>
                  <span className="text-[10px] opacity-70">{sample.lang}</span>
                </button>
              ))}
            </div>

            {/* Interactive Code View */}
            <div className="lg:col-span-8">
              <CodeRevealBlock
                key={selectedFile.path}
                title={selectedFile.path}
                language={selectedFile.lang}
                theme="dark"
                staggerMs={30}
                lines={selectedFile.lines}
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 13 — POSTGRESQL & SUPABASE RELATIONAL SCHEMA ENGINE              */}
      {/* ===================================================================== */}
      <section
        id="page-13"
        data-page="13"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="space-y-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-end">
            <div className="lg:col-span-7 space-y-3">
              <Reveal variant="curtain-left">
                <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#6F0D10]">
                  / 13 · CLOUD FIRESTORE &amp; POSTGRESQL ENGINE
                </p>
              </Reveal>
              <Reveal variant="curtain-up" delayMs={100}>
                <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                  14 FIRESTORE COLLECTIONS, SECURITY RULES &amp; POSTGRESQL EXPLORER.
                </h2>
              </Reveal>
            </div>
            <div className="lg:col-span-5 text-xs text-[#4A4843]">
              Powered by Firebase Auth &amp; Cloud Firestore (strict owner-only{" "}
              <code className="font-mono bg-white px-1">firestore.rules</code>) alongside PostgreSQL /
              Supabase inspection, row preview, and guarded migrations for generated apps.
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
            {[
              "users",
              "profiles",
              "projects",
              "project_files",
              "project_versions",
              "conversations",
              "messages",
              "agent_tasks",
              "database_connections",
              "deployments",
              "security_scans",
              "security_findings",
              "integrations",
              "usage_records",
            ].map((tbl, idx) => (
              <Reveal key={tbl} variant="scale-in" delayMs={idx * 35}>
                <div className="border border-[#141414]/15 bg-[#F6F4EF] p-3 font-mono text-[11px] flex items-center justify-between">
                  <span className="truncate font-semibold">{tbl}</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-[#0D343E] shrink-0" />
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 14 — SECURITY CENTER: CONFIRMED VS SUSPECTED AUDITING            */}
      {/* ===================================================================== */}
      <section
        id="page-14"
        data-page="14"
        className="w-full bg-[#6F0D10] text-[#EFECE6] py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-white/75">
                / 14 · SECURITY CENTER &amp; CODE AUDITOR
              </p>
            </Reveal>
            <Reveal variant="curtain-up" delayMs={100}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                REAL VULNERABILITY SCANNING—NEVER INVENTED FINDINGS.
              </h2>
            </Reveal>
            <p className="text-sm text-white/85 leading-relaxed">
              Every scan inspects actual source files in Cloud Firestore for exposed API secrets, SQL
              string interpolation, dynamic <code className="font-mono">eval()</code>, unsafe HTML
              injection, weak hashing, TLS bypasses, and dependency advisories—clearly separating{" "}
              <strong>Confirmed</strong> vs. <strong>Suspected</strong> risk and tracking retests.
            </p>
            <div className="flex flex-wrap gap-2 font-mono-label text-[10px] uppercase">
              {["CRITICAL", "HIGH", "MEDIUM", "LOW", "INFORMATIONAL", "RETEST VERIFIED"].map(
                (sev) => (
                  <span key={sev} className="border border-white/30 px-3 py-1.5 bg-black/20">
                    {sev}
                  </span>
                )
              )}
            </div>
          </div>

          <div className="lg:col-span-6">
            <CodeRevealBlock
              title="src/lib/security/scanner.ts · Static Rules Engine"
              language="TypeScript"
              theme="dark"
              lines={[
                "{",
                '  id: "sql-string-interpolation",',
                "  regex: /\\.(?:query|execute)\\s*\\(\\s*`[^`]*\\$\\{[^}]+\\}[^`]*`/,",
                '  severity: "high",',
                '  confidence: "confirmed",',
                '  category: "SQL Injection",',
                '  remediation: "Use parameterized placeholders ($1, $2) instead of interpolation."',
                "},",
                "{",
                '  id: "hardcoded-gemini-key",',
                "  regex: /AIza[0-9A-Za-z\\-_]{30,}/,",
                '  severity: "critical",',
                '  confidence: "confirmed",',
                "}",
              ]}
            />
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 15 — 4-WAY PROJECT INGESTION WORKFLOW                            */}
      {/* ===================================================================== */}
      <section
        id="page-15"
        data-page="15"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="space-y-10">
          <div className="space-y-3 max-w-2xl">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#6F0D10]">
                / 15 · PROJECT INGESTION
              </p>
            </Reveal>
            <Reveal variant="curtain-up" delayMs={80}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                START FROM PROMPT, GITHUB REPO, LOCAL FILES OR TEMPLATES.
              </h2>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                num: "01",
                title: "Natural Language",
                detail:
                  "Describe business logic, auth, and database needs; redirects directly into streaming multi-agent build.",
              },
              {
                num: "02",
                title: "GitHub Repository",
                detail:
                  "Fetches real repository file trees via api.github.com and imports source files into Cloud Firestore.",
              },
              {
                num: "03",
                title: "Uploaded Source",
                detail:
                  "Batch upload multi-file codebases directly from disk with automatic language detection.",
              },
              {
                num: "04",
                title: "Starter Templates",
                detail:
                  "Launch Cybersecurity SOC, SaaS Analytics, or Editorial Portfolio architectures with v1 snapshots.",
              },
            ].map((card, idx) => (
              <Reveal key={card.num} variant="tilt-up" delayMs={idx * 90}>
                <div className="h-full border border-[#141414]/15 bg-[#F6F4EF] p-6 space-y-3">
                  <span className="font-mono-label text-xs text-[#6F0D10]">{card.num}</span>
                  <h3 className="font-display text-2xl font-bold uppercase">{card.title}</h3>
                  <p className="text-xs text-[#4A4843] leading-relaxed">{card.detail}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 16 — VERSION HISTORY & NON-DESTRUCTIVE RESTORE                   */}
      {/* ===================================================================== */}
      <section
        id="page-16"
        data-page="16"
        className="w-full bg-[#0D343E] text-[#EFECE6] py-20 md:py-28 border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-5 space-y-5">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#E5A9AA]">
                / 16 · RECOVERABLE VERSION HISTORY
              </p>
            </Reveal>
            <Reveal variant="blur-focus" delayMs={90}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                IMMUTABLE SNAPSHOTS, FILE DIFFS &amp; SAFE ROLLBACKS.
              </h2>
            </Reveal>
            <p className="text-sm text-[#EFECE6]/80 leading-relaxed">
              Every AI build automatically creates a recoverable snapshot in{" "}
              <code className="font-mono text-white">project_versions</code>. Restoring an older
              milestone automatically preserves your current workspace first as a pre-restore
              backup snapshot.
            </p>
          </div>
          <div className="lg:col-span-7">
            <CodeRevealBlock
              title="src/app/api/projects/[id]/versions/route.ts · Safe Restore"
              language="TypeScript"
              theme="teal"
              lines={[
                "// 1. Preserve current workspace files before overwriting",
                "const backup = await createProjectVersionSnapshot({",
                "  projectId, userId: user.id,",
                "  label: 'Pre-restore safety snapshot',",
                "  snapshotType: 'restore',",
                "});",
                "// 2. Rehydrate project_files in Firestore from selected target snapshot",
                "for (const file of target.files_snapshot) {",
                "  await upsertProjectFile({ projectId, userId: user.id, ...file });",
                "}",
              ]}
            />
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 17 — DEPLOYMENT MANAGER & ENCRYPTED SECRETS                      */}
      {/* ===================================================================== */}
      <section
        id="page-17"
        data-page="17"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-6 space-y-5">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#6F0D10]">
                / 17 · DEPLOYMENT MANAGER
              </p>
            </Reveal>
            <Reveal variant="curtain-up" delayMs={80}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                EXPLICIT APPROVAL GATES &amp; ZERO-LEAK ENVIRONMENT SECRETS.
              </h2>
            </Reveal>
            <p className="text-sm text-[#4A4843] leading-relaxed">
              Deployments enter <code className="font-mono bg-white px-1">pending_approval</code>{" "}
              and cannot execute until explicitly confirmed by the project owner. Environment
              secrets are encrypted with AES-256-GCM; build logs and browser API payloads expose
              only key names.
            </p>
            <div className="grid grid-cols-3 gap-3 text-xs font-mono">
              <div className="p-3 bg-[#F6F4EF] border border-[#141414]/15">
                <Rocket className="w-4 h-4 text-[#6F0D10] mb-1.5" />
                Vercel v13 API
              </div>
              <div className="p-3 bg-[#F6F4EF] border border-[#141414]/15">
                <GitBranch className="w-4 h-4 text-[#0D343E] mb-1.5" />
                GitHub Releases
              </div>
              <div className="p-3 bg-[#F6F4EF] border border-[#141414]/15">
                <Lock className="w-4 h-4 text-[#141414] mb-1.5" />
                Runtime Sandbox
              </div>
            </div>
          </div>

          <div className="lg:col-span-6">
            <CodeRevealBlock
              title="src/lib/crypto.ts · AES-256-GCM Secret Envelope"
              language="TypeScript"
              theme="light"
              lines={[
                "export function encryptSecret(plaintext: string): string {",
                "  const iv = crypto.randomBytes(12);",
                "  const key = crypto.createHash('sha256').update(serverSecret).digest();",
                "  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);",
                "  const encrypted = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);",
                "  const tag = cipher.getAuthTag();",
                "  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;",
                "}",
              ]}
            />
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 18 — FULL-STACK API SURFACE & AUTH SPECIFICATION                 */}
      {/* ===================================================================== */}
      <section
        id="page-18"
        data-page="18"
        className="w-full bg-[#141414] text-[#EFECE6] py-20 md:py-28 border-b border-white/10"
      >
        <div className="max-w-[1440px] mx-auto px-5 md:px-10 space-y-10">
          <div className="space-y-3">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#E5A9AA]">
                / 18 · FULL-STACK API &amp; AUTH SURFACE
              </p>
            </Reveal>
            <Reveal variant="curtain-up" delayMs={80}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                PRODUCTION ROUTE MAP · ZOD VALIDATED · JWT PROTECTED.
              </h2>
            </Reveal>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 font-mono text-xs">
            {[
              { method: "POST", route: "/api/auth/register", desc: "bcrypt cost-12 hash + JWT cookie" },
              { method: "POST", route: "/api/auth/login", desc: "Verified HttpOnly session issuance" },
              { method: "GET", route: "/api/public/showcase", desc: "Live DB telemetry synced to homepage" },
              { method: "POST", route: "/api/projects", desc: "Prompt / GitHub / Upload / Template" },
              { method: "POST", route: "/api/projects/[id]/builder/stream", desc: "SSE multi-agent AI build stream" },
              { method: "GET", route: "/api/projects/[id]/preview", desc: "esbuild virtual-FS HTML runner" },
              { method: "POST", route: "/api/projects/[id]/database", desc: "PG/Supabase schema & guarded SQL" },
              { method: "POST", route: "/api/projects/[id]/security", desc: "Static + AI security scan & retest" },
              { method: "POST", route: "/api/projects/[id]/deployments", desc: "Approval gate + Vercel/Sandbox deploy" },
            ].map((ep, idx) => (
              <Reveal key={ep.route} variant="fade-rise" delayMs={idx * 45}>
                <div className="border border-white/15 bg-[#1B1D23] p-4 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 bg-[#6F0D10] text-white text-[10px]">
                      {ep.method}
                    </span>
                    <span className="text-white font-semibold truncate">{ep.route}</span>
                  </div>
                  <p className="text-[11px] text-white/65">{ep.desc}</p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* ===================================================================== */}
      {/* PAGE 19 — INTERACTIVE REVEAL ANIMATION LAB & ACCEPTANCE MATRIX        */}
      {/* ===================================================================== */}
      <section
        id="page-19"
        data-page="19"
        className="max-w-[1440px] mx-auto px-5 md:px-10 py-20 md:py-28 border-b border-[#141414]/15"
      >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          {/* Interactive Reveal Showcase */}
          <div className="lg:col-span-6 space-y-5">
            <Reveal variant="curtain-left">
              <p className="font-mono-label text-[11px] tracking-[0.2em] uppercase text-[#6F0D10]">
                / 19 · MOTION SYSTEM &amp; REVEAL PLAYGROUND
              </p>
            </Reveal>
            <Reveal variant="curtain-up" delayMs={80}>
              <h2 className="font-display text-4xl md:text-5xl font-bold uppercase leading-[0.95]">
                12 ARCHITECTURAL REVEAL TRANSITIONS.
              </h2>
            </Reveal>

            <div className="flex flex-wrap gap-2">
              {REVEAL_DEMO_VARIANTS.map((item) => (
                <button
                  key={item.variant}
                  type="button"
                  onClick={() => {
                    setDemoVariant(item.variant);
                    setDemoNonce((n) => n + 1);
                  }}
                  className={`px-3 py-1.5 font-mono-label text-[10px] uppercase border transition-colors cursor-pointer ${
                    demoVariant === item.variant
                      ? "bg-[#6F0D10] text-white border-[#6F0D10]"
                      : "bg-[#F6F4EF] border-[#141414]/20 hover:bg-[#141414] hover:text-white"
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="border border-[#141414]/20 bg-[#E4E0D8] p-6">
              <Reveal key={`${demoVariant}-${demoNonce}`} variant={demoVariant} immediate durationMs={850}>
                <div className="bg-[#0D343E] text-[#EFECE6] p-6 space-y-3 border border-[#141414]">
                  <div className="flex items-center justify-between">
                    <span className="font-mono-label text-[10px] uppercase text-[#E5A9AA]">
                      ACTIVE VARIANT · {demoVariant}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDemoNonce((n) => n + 1)}
                      className="inline-flex items-center gap-1 text-[10px] font-mono uppercase border border-white/25 px-2.5 py-1 hover:bg-white hover:text-[#141414] cursor-pointer"
                    >
                      <RefreshCw className="w-3 h-3" />
                      Replay
                    </button>
                  </div>
                  <p className="font-display text-3xl font-bold uppercase">
                    {REVEAL_DEMO_VARIANTS.find((v) => v.variant === demoVariant)?.label}
                  </p>
                  <p className="text-xs text-white/75">
                    {REVEAL_DEMO_VARIANTS.find((v) => v.variant === demoVariant)?.desc} — GPU
                    accelerated with prefers-reduced-motion fallback.
                  </p>
                </div>
              </Reveal>
            </div>
          </div>

          {/* 15-Point Platform Readiness Matrix */}
          <div className="lg:col-span-6 bg-[#F6F4EF] border border-[#141414]/15 p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#141414]/12 pb-3">
              <span className="font-mono-label text-xs uppercase font-bold flex items-center gap-2">
                <Workflow className="w-4 h-4 text-[#6F0D10]" />
                PLATFORM CAPABILITY CHECKLIST
              </span>
              <Link
                href={ctaHref}
                className="font-mono-label text-[10px] uppercase text-[#6F0D10] hover:underline flex items-center gap-1"
              >
                LAUNCH STUDIO <ArrowRight className="w-3 h-3" />
              </Link>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
              {[
                "Google, GitHub & Email Auth via Firebase",
                "Cloud Firestore + firestore.rules isolation",
                "Prompt, GitHub, Upload & Template start",
                "Gemini 4, OpenAI & Claude AI routing",
                "SSE streaming & AbortController stop",
                "Incremental follow-up edits",
                "Monaco Editor multi-language IDE",
                "Live esbuild sandboxed preview",
                "Desktop, Tablet & Mobile viewports",
                "PostgreSQL Table & SQL Query Editor",
                "Destructive SQL explicit approval",
                "Static + AI Security Center & Retest",
                "Recoverable version snapshots & diffs",
                "Approval-gated Vercel & Sandbox deploy",
              ].map((item) => (
                <div key={item} className="flex items-center gap-2 p-2 bg-white border border-[#141414]/10">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700 shrink-0" />
                  <span>{item}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
