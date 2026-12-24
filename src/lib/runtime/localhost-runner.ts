import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { getCloudHostPlatform } from "@/lib/ai/local-runtime";
import { listProjectFiles } from "@/lib/db/firestore-store";
import { bundleProjectPreview } from "@/lib/preview/bundler";
import { sanitizeRelativeProjectPath } from "@/lib/security/paths";

export interface LocalhostFileEntry {
  path: string;
  sizeBytes: number;
  language: string;
}

export interface LocalhostRunnerStatus {
  supported: boolean;
  reason?: string;
  running: boolean;
  projectId: string;
  projectName: string;
  port: number | null;
  url: string | null;
  workspaceDir: string | null;
  filesOnDisk: LocalhostFileEntry[];
  compileSuccess: boolean;
  compileErrors: Array<{ file: string; line: number; text: string }>;
  startedAt: string | null;
  logs: string[];
}

interface ActiveLocalhostInstance {
  projectId: string;
  userId: string;
  projectName: string;
  port: number;
  workspaceDir: string;
  compiledHtml: string;
  compileSuccess: boolean;
  compileErrors: Array<{ file: string; line: number; text: string }>;
  filesOnDisk: LocalhostFileEntry[];
  startedAt: string;
  logs: string[];
  server: http.Server;
}

declare global {
  var __buildoraLocalServers: Map<string, ActiveLocalhostInstance> | undefined;
}

const activeServers = global.__buildoraLocalServers ?? new Map<string, ActiveLocalhostInstance>();
if (!global.__buildoraLocalServers) {
  global.__buildoraLocalServers = activeServers;
}

const MIME_BY_EXT: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".ts": "text/plain; charset=utf-8",
  ".tsx": "text/plain; charset=utf-8",
  ".jsx": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".sql": "text/plain; charset=utf-8",
  ".md": "text/plain; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
};

export function isLocalhostExecutionSupported(): { supported: boolean; reason?: string } {
  const cloudPlatform = getCloudHostPlatform();
  if (cloudPlatform) {
    return {
      supported: false,
      reason: `Localhost child servers run only in local Buildora Studio mode (not inside ${cloudPlatform} cloud hosting). Use Sandboxed Preview or Export ZIP.`,
    };
  }
  return { supported: true };
}

function validateSafeProjectId(projectId: string): string {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(projectId)) {
    throw new Error("Invalid project identifier for workspace path.");
  }
  return projectId;
}

function getWorkspaceRoot(projectId: string): string {
  const safeId = validateSafeProjectId(projectId);
  return path.resolve(process.cwd(), ".buildora-workspaces", safeId);
}

/**
 * Materializes all Firestore project files cleanly to `.buildora-workspaces/<projectId>/`
 * and compiles the live HTML bundle to `.buildora-dist/index.html`.
 */
export async function materializeProjectToDisk(
  projectId: string,
  userId: string,
  projectName: string
): Promise<{
  workspaceDir: string;
  filesOnDisk: LocalhostFileEntry[];
  compiledHtml: string;
  compileSuccess: boolean;
  compileErrors: Array<{ file: string; line: number; text: string }>;
}> {
  const workspaceDir = getWorkspaceRoot(projectId);
  const files = await listProjectFiles(projectId, userId);

  // Cleanly recreate workspace folder contents for deterministic file parity
  if (fs.existsSync(workspaceDir)) {
    fs.rmSync(workspaceDir, { recursive: true, force: true });
  }
  fs.mkdirSync(workspaceDir, { recursive: true });

  const filesOnDisk: LocalhostFileEntry[] = [];
  for (const f of files) {
    let cleanRel: string;
    try {
      cleanRel = sanitizeRelativeProjectPath(f.path);
    } catch {
      continue;
    }
    const targetPath = path.resolve(workspaceDir, cleanRel);
    if (!targetPath.startsWith(workspaceDir + path.sep)) {
      continue;
    }
    fs.mkdirSync(path.dirname(targetPath), { recursive: true });
    fs.writeFileSync(targetPath, f.content, "utf8");
    filesOnDisk.push({
      path: cleanRel,
      sizeBytes: Buffer.byteLength(f.content, "utf8"),
      language: f.language,
    });
  }

  const compiled = await bundleProjectPreview(
    files.map((f) => ({ path: f.path, language: f.language, content: f.content })),
    projectName
  );

  const distDir = path.join(workspaceDir, ".buildora-dist");
  fs.mkdirSync(distDir, { recursive: true });
  fs.writeFileSync(path.join(distDir, "index.html"), compiled.html, "utf8");

  return {
    workspaceDir,
    filesOnDisk,
    compiledHtml: compiled.html,
    compileSuccess: compiled.success,
    compileErrors: compiled.errors,
  };
}

function appendLog(inst: ActiveLocalhostInstance, line: string) {
  const ts = new Date().toLocaleTimeString();
  inst.logs.push(`[${ts}] ${line}`);
  if (inst.logs.length > 60) {
    inst.logs = inst.logs.slice(-60);
  }
}

async function listenOnAvailablePort(
  server: http.Server,
  preferredPort?: number
): Promise<number> {
  const usedPorts = new Set(Array.from(activeServers.values()).map((s) => s.port));
  const candidates: number[] = [];
  if (preferredPort && preferredPort >= 4100 && preferredPort <= 4999) {
    candidates.push(preferredPort);
  }
  for (let p = 4100; p <= 4199; p++) {
    if (!usedPorts.has(p) && p !== preferredPort) {
      candidates.push(p);
    }
  }

  for (const port of candidates) {
    try {
      await new Promise<void>((resolve, reject) => {
        const onError = (err: Error) => {
          server.removeListener("listening", onListening);
          reject(err);
        };
        const onListening = () => {
          server.removeListener("error", onError);
          resolve();
        };
        server.once("error", onError);
        server.once("listening", onListening);
        server.listen(port, "127.0.0.1");
      });
      return port;
    } catch {
      continue;
    }
  }

  throw new Error("No available localhost ports in range 4100-4199.");
}

export async function startProjectLocalhostServer(opts: {
  projectId: string;
  userId: string;
  projectName: string;
}): Promise<LocalhostRunnerStatus> {
  const envCheck = isLocalhostExecutionSupported();
  if (!envCheck.supported) {
    return {
      supported: false,
      reason: envCheck.reason,
      running: false,
      projectId: opts.projectId,
      projectName: opts.projectName,
      port: null,
      url: null,
      workspaceDir: null,
      filesOnDisk: [],
      compileSuccess: false,
      compileErrors: [],
      startedAt: null,
      logs: [],
    };
  }

  const materialized = await materializeProjectToDisk(
    opts.projectId,
    opts.userId,
    opts.projectName
  );

  const existing = activeServers.get(opts.projectId);
  if (existing && existing.userId === opts.userId) {
    existing.projectName = opts.projectName;
    existing.workspaceDir = materialized.workspaceDir;
    existing.compiledHtml = materialized.compiledHtml;
    existing.compileSuccess = materialized.compileSuccess;
    existing.compileErrors = materialized.compileErrors;
    existing.filesOnDisk = materialized.filesOnDisk;
    appendLog(
      existing,
      `Synced ${materialized.filesOnDisk.length} file(s) to disk and refreshed http://localhost:${existing.port}`
    );
    return toStatus(existing);
  }

  const instLogs: string[] = [];
  let serverPort = 0;

  const instance: ActiveLocalhostInstance = {
    projectId: opts.projectId,
    userId: opts.userId,
    projectName: opts.projectName,
    port: 0,
    workspaceDir: materialized.workspaceDir,
    compiledHtml: materialized.compiledHtml,
    compileSuccess: materialized.compileSuccess,
    compileErrors: materialized.compileErrors,
    filesOnDisk: materialized.filesOnDisk,
    startedAt: new Date().toISOString(),
    logs: instLogs,
    server: null as unknown as http.Server,
  };

  const server = http.createServer((req, res) => {
    const reqUrl = new URL(req.url || "/", `http://127.0.0.1:${serverPort || 4100}`);
    const pathname = decodeURIComponent(reqUrl.pathname);

    if (pathname === "/__buildora/health") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(
        JSON.stringify({
          ok: true,
          projectId: instance.projectId,
          port: instance.port,
          fileCount: instance.filesOnDisk.length,
        })
      );
      return;
    }

    if (pathname === "/__buildora/files") {
      res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
      res.end(
        JSON.stringify({
          workspaceDir: instance.workspaceDir,
          files: instance.filesOnDisk,
        })
      );
      return;
    }

    // Serve disk files directly under `/files/<path>` for inspection
    if (pathname.startsWith("/files/")) {
      const rawRel = pathname.slice("/files/".length);
      try {
        const safeRel = sanitizeRelativeProjectPath(rawRel);
        const full = path.resolve(instance.workspaceDir, safeRel);
        if (full.startsWith(instance.workspaceDir + path.sep) && fs.existsSync(full)) {
          const ext = path.extname(full).toLowerCase();
          res.writeHead(200, {
            "Content-Type": MIME_BY_EXT[ext] || "text/plain; charset=utf-8",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
          });
          res.end(fs.readFileSync(full));
          appendLog(instance, `GET ${pathname} 200`);
          return;
        }
      } catch {
        // fall through to 404
      }
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end("File not found");
      return;
    }

    // Check matching static asset if requested directly (excluding / and unknown SPA routes)
    if (pathname !== "/" && pathname.includes(".")) {
      try {
        const safeRel = sanitizeRelativeProjectPath(pathname);
        const full = path.resolve(instance.workspaceDir, safeRel);
        if (full.startsWith(instance.workspaceDir + path.sep) && fs.existsSync(full)) {
          const ext = path.extname(full).toLowerCase();
          res.writeHead(200, {
            "Content-Type": MIME_BY_EXT[ext] || "application/octet-stream",
            "X-Content-Type-Options": "nosniff",
            "Cache-Control": "no-store",
          });
          res.end(fs.readFileSync(full));
          appendLog(instance, `GET ${pathname} 200`);
          return;
        }
      } catch {
        // serve SPA root HTML below
      }
    }

    res.writeHead(200, {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff",
    });
    res.end(instance.compiledHtml);
    appendLog(instance, `GET ${pathname} 200`);
  });

  serverPort = await listenOnAvailablePort(server);
  instance.port = serverPort;
  instance.server = server;
  appendLog(
    instance,
    `Started localhost website server at http://localhost:${serverPort} (${materialized.filesOnDisk.length} files written to ${materialized.workspaceDir})`
  );
  activeServers.set(opts.projectId, instance);

  return toStatus(instance);
}

export async function stopProjectLocalhostServer(opts: {
  projectId: string;
  userId: string;
  projectName: string;
}): Promise<LocalhostRunnerStatus> {
  const existing = activeServers.get(opts.projectId);
  if (existing && existing.userId === opts.userId) {
    await new Promise<void>((resolve) => {
      existing.server.close(() => resolve());
    });
    activeServers.delete(opts.projectId);
  }
  return getProjectLocalhostStatus(opts);
}

export async function getProjectLocalhostStatus(opts: {
  projectId: string;
  userId: string;
  projectName: string;
}): Promise<LocalhostRunnerStatus> {
  const envCheck = isLocalhostExecutionSupported();
  if (!envCheck.supported) {
    return {
      supported: false,
      reason: envCheck.reason,
      running: false,
      projectId: opts.projectId,
      projectName: opts.projectName,
      port: null,
      url: null,
      workspaceDir: null,
      filesOnDisk: [],
      compileSuccess: false,
      compileErrors: [],
      startedAt: null,
      logs: [],
    };
  }

  const existing = activeServers.get(opts.projectId);
  if (existing && existing.userId === opts.userId) {
    return toStatus(existing);
  }

  // Also check if files already exist on disk from a prior session
  let workspaceDir: string | null = null;
  const filesOnDisk: LocalhostFileEntry[] = [];
  try {
    const dir = getWorkspaceRoot(opts.projectId);
    if (fs.existsSync(dir)) {
      workspaceDir = dir;
      const stored = await listProjectFiles(opts.projectId, opts.userId);
      for (const f of stored) {
        filesOnDisk.push({
          path: f.path,
          sizeBytes: f.size_bytes,
          language: f.language,
        });
      }
    }
  } catch {
    workspaceDir = null;
  }

  return {
    supported: true,
    running: false,
    projectId: opts.projectId,
    projectName: opts.projectName,
    port: null,
    url: null,
    workspaceDir,
    filesOnDisk,
    compileSuccess: true,
    compileErrors: [],
    startedAt: null,
    logs: [],
  };
}

export function listRunningLocalhostProjects(userId: string): LocalhostRunnerStatus[] {
  const out: LocalhostRunnerStatus[] = [];
  for (const inst of activeServers.values()) {
    if (inst.userId === userId) {
      out.push(toStatus(inst));
    }
  }
  return out;
}

function toStatus(inst: ActiveLocalhostInstance): LocalhostRunnerStatus {
  return {
    supported: true,
    running: true,
    projectId: inst.projectId,
    projectName: inst.projectName,
    port: inst.port,
    url: `http://localhost:${inst.port}`,
    workspaceDir: inst.workspaceDir,
    filesOnDisk: inst.filesOnDisk,
    compileSuccess: inst.compileSuccess,
    compileErrors: inst.compileErrors,
    startedAt: inst.startedAt,
    logs: inst.logs,
  };
}
