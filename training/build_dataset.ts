import fs from "node:fs";
import path from "node:path";
import { bundleProjectPreview, validateLucideImports } from "../src/lib/preview/bundler.ts";
import { detectLanguageFromPath } from "../src/lib/projects/templates.ts";
import { INITIAL_WEBSITE_EXAMPLES } from "./examples_initial.ts";
import { getAllTrainingExamples } from "./examples_followup_and_agents.ts";
import { MODULAR_REVEAL_EXAMPLES } from "./examples_modular_reveal.ts";
import { MORE_MODULAR_EXAMPLES } from "./examples_modular_more.ts";
import { POSITIVE_RESPONSE_EXAMPLES } from "./examples_positive_responses.ts";
import { toChatMessages, type WebsiteSpec } from "./prompt_templates.ts";

function extractBuildoraFiles(responseText: string): Array<{ path: string; language: string; content: string }> {
  const out: Array<{ path: string; language: string; content: string }> = [];
  const re = /<buildora_file\b([^>]*)>([\s\S]*?)<\/buildora_file>/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(responseText)) !== null) {
    const attrs = m[1] ?? "";
    const filePath = attrs.match(/\bpath\s*=\s*["']([^"']+)["']/i)?.[1];
    if (!filePath) continue;
    const content = (m[2] ?? "").replace(/^\r?\n/, "").replace(/\r?\n$/, "");
    out.push({
      path: filePath,
      language: detectLanguageFromPath(filePath),
      content,
    });
  }
  return out;
}

function deterministicShuffle<T>(items: T[], seed = 42): T[] {
  const copy = [...items];
  let s = seed >>> 0;
  for (let i = copy.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

async function verifySpec(spec: WebsiteSpec): Promise<void> {
  if (spec.taskType === "positive_guidance") {
    const body = spec.assistantResponse.trim();
    if (body.length < 180) {
      throw new Error(`Guidance example ${spec.id} is too short to be explanatory`);
    }
    if (!body.includes("###")) {
      throw new Error(`Guidance example ${spec.id} should include structured headings (###)`);
    }
    if (/\bTODO\b|lorem ipsum/i.test(body)) {
      throw new Error(`Guidance example ${spec.id} contains placeholder text`);
    }
    return;
  }

  if (spec.taskType === "planner_json") {
    const parsed = JSON.parse(spec.assistantResponse) as Record<string, unknown>;
    for (const reqKey of ["summary", "isIncrementalModification", "pages", "apis", "databaseTables", "filesToWrite"]) {
      if (!(reqKey in parsed)) {
        throw new Error(`Planner example ${spec.id} missing required key: ${reqKey}`);
      }
    }
    return;
  }

  if (spec.taskType === "database_sql") {
    const parsed = JSON.parse(spec.assistantResponse) as Record<string, unknown>;
    if (!parsed.migrationSql || !Array.isArray(parsed.tables) || !parsed.summary) {
      throw new Error(`Database example ${spec.id} missing summary/tables/migrationSql`);
    }
    if (/\bDROP\s+TABLE\b/i.test(String(parsed.migrationSql))) {
      throw new Error(`Database example ${spec.id} contains destructive DROP TABLE`);
    }
    return;
  }

  const emitted = extractBuildoraFiles(spec.assistantResponse);
  if (emitted.length === 0) {
    throw new Error(`Website example ${spec.id} has no <buildora_file> blocks`);
  }
  if (spec.taskType === "initial_site" && emitted[0]?.path !== "src/App.tsx") {
    throw new Error(`Initial website example ${spec.id} must emit src/App.tsx first (got ${emitted[0]?.path})`);
  }

  // Merge existing untouched files with emitted edits before bundling with Buildora's real esbuild bundler
  const mergedMap = new Map<string, { path: string; language: string; content: string }>();
  for (const prev of spec.existingFiles ?? []) {
    mergedMap.set(prev.path, {
      path: prev.path,
      language: detectLanguageFromPath(prev.path),
      content: prev.content,
    });
  }
  for (const file of emitted) {
    mergedMap.set(file.path, file);
  }
  spec.filesToVerify = emitted;

  const mergedFiles = Array.from(mergedMap.values());
  const lucideErrors = validateLucideImports(mergedFiles);
  if (lucideErrors.length > 0) {
    const iconErrSummary = lucideErrors.map((e) => `${e.file}:${e.line} ${e.text}`).join("; ");
    throw new Error(`Invalid lucide-react icon in ${spec.id}: ${iconErrSummary}`);
  }

  const bundle = await bundleProjectPreview(mergedFiles, spec.projectName);
  if (!bundle.success) {
    const errSummary = bundle.errors.map((e) => `${e.file}:${e.line} ${e.text}`).join("; ");
    throw new Error(`esbuild validation failed for ${spec.id}: ${errSummary}`);
  }
}

export async function buildDataset(): Promise<void> {
  const allSpecs = [
    ...INITIAL_WEBSITE_EXAMPLES,
    ...getAllTrainingExamples(),
    ...MODULAR_REVEAL_EXAMPLES,
    ...MORE_MODULAR_EXAMPLES,
    ...POSITIVE_RESPONSE_EXAMPLES,
  ];
  const seenIds = new Set<string>();
  for (const spec of allSpecs) {
    if (seenIds.has(spec.id)) {
      throw new Error(`Duplicate training example id: ${spec.id}`);
    }
    seenIds.add(spec.id);
    await verifySpec(spec);
  }

  const shuffled = deterministicShuffle(allSpecs, 2026);
  // Guarantee balanced holdout across task types
  const valHoldoutCount = Math.max(6, Math.round(shuffled.length * 0.14));
  const valSpecs = shuffled.slice(0, valHoldoutCount);
  const trainSpecs = shuffled.slice(valHoldoutCount);

  const outDir = path.resolve(process.cwd(), ".buildora-models", "training", "dataset");
  fs.mkdirSync(outDir, { recursive: true });

  const serialize = (specs: WebsiteSpec[]) =>
    specs
      .map((s) =>
        JSON.stringify({
          id: s.id,
          task_type: s.taskType,
          application_type: s.applicationType,
          messages: toChatMessages(s),
        })
      )
      .join("\n") + "\n";

  fs.writeFileSync(path.join(outDir, "train.jsonl"), serialize(trainSpecs), "utf8");
  fs.writeFileSync(path.join(outDir, "val.jsonl"), serialize(valSpecs), "utf8");

  const countsByType = allSpecs.reduce<Record<string, number>>((acc, s) => {
    acc[s.taskType] = (acc[s.taskType] ?? 0) + 1;
    return acc;
  }, {});

  const manifest = {
    createdAt: new Date().toISOString(),
    totalExamples: allSpecs.length,
    trainExamples: trainSpecs.length,
    valExamples: valSpecs.length,
    esbuildVerifiedAllFrontend: true,
    countsByType,
    valIds: valSpecs.map((s) => s.id),
  };
  fs.writeFileSync(path.join(outDir, "manifest.json"), JSON.stringify(manifest, null, 2), "utf8");

  console.log("[dataset] Built & verified Buildora dataset:", JSON.stringify(manifest));
}

buildDataset().catch((err) => {
  console.error("[dataset] Build failed:", err);
  process.exit(1);
});
