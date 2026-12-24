#!/usr/bin/env node
import { spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const nginxDir = path.join(rootDir, "nginx");
const nginxConf = path.join(nginxDir, "buildora-gpu.conf");

function findNginxExe() {
  if (process.env.NGINX_BIN && fs.existsSync(process.env.NGINX_BIN)) {
    return process.env.NGINX_BIN;
  }
  const direct = ["C:\\nginx\\nginx.exe", "C:\\tools\\nginx\\nginx.exe"];
  for (const p of direct) {
    if (fs.existsSync(p)) return p;
  }
  const localAppData = process.env.LOCALAPPDATA;
  if (localAppData) {
    const wingetRoot = path.join(localAppData, "Microsoft", "WinGet", "Packages");
    if (fs.existsSync(wingetRoot)) {
      for (const entry of fs.readdirSync(wingetRoot, { withFileTypes: true })) {
        if (!entry.isDirectory() || !entry.name.toLowerCase().startsWith("nginx")) continue;
        const pkg = path.join(wingetRoot, entry.name);
        for (const sub of fs.readdirSync(pkg, { withFileTypes: true })) {
          if (!sub.isDirectory()) continue;
          const candidate = path.join(pkg, sub.name, "nginx.exe");
          if (fs.existsSync(candidate)) return candidate;
        }
      }
    }
  }
  const whichCmd = process.platform === "win32" ? "where" : "which";
  const found = spawnSync(whichCmd, ["nginx"], { encoding: "utf8" });
  if (found.status === 0 && found.stdout?.trim()) {
    return found.stdout.trim().split(/\r?\n/)[0];
  }
  return null;
}

if (!fs.existsSync(nginxConf)) {
  console.error(`[nginx-gateway] Config file missing: ${nginxConf}`);
  process.exit(1);
}

const dockerCheck = spawnSync("docker", ["compose", "version"], { stdio: "ignore" });
const useDocker = process.argv.includes("--docker");

if (useDocker && dockerCheck.status === 0) {
  console.log("[nginx-gateway] Starting Linux NGINX container via Docker Compose on port 8088...");
  const child = spawn("docker", ["compose", "-f", path.join(nginxDir, "docker-compose.yml"), "up"], {
    cwd: rootDir,
    stdio: "inherit",
  });
  child.on("exit", (code) => process.exit(code ?? 0));
} else {
  const nginxExe = findNginxExe();
  if (!nginxExe) {
    console.error("[nginx-gateway] No nginx binary found.");
    console.error("[nginx-gateway] Options:");
    console.error("  1. Windows with Smart App Control: install Docker Desktop or WSL and run 'docker compose -f nginx/docker-compose.yml up -d'.");
    console.error("  2. Or run Buildora's signed Node reverse-proxy gateway directly: 'npm run gateway:start'.");
    process.exit(1);
  }

  const runtimePrefix = path.join(rootDir, ".buildora-models", "nginx-runtime");
  fs.mkdirSync(path.join(runtimePrefix, "logs"), { recursive: true });
  fs.mkdirSync(path.join(runtimePrefix, "temp"), { recursive: true });

  const mimeSrc = path.join(path.dirname(nginxExe), "conf", "mime.types");
  const mimeDest = path.join(runtimePrefix, "mime.types");
  if (fs.existsSync(mimeSrc) && !fs.existsSync(mimeDest)) {
    fs.copyFileSync(mimeSrc, mimeDest);
  }

  const preparedConf = path.join(runtimePrefix, "nginx.conf");
  const confText = fs
    .readFileSync(nginxConf, "utf8")
    .replace(/\.\.\/plugins\/buildora-gpu-plugin\/sdk\//g, `${path.join(rootDir, "plugins", "buildora-gpu-plugin", "sdk").replace(/\\/g, "/")}/`);
  fs.writeFileSync(preparedConf, confText, "utf8");

  console.log(`[nginx-gateway] Testing ${nginxExe} -c ${preparedConf}`);
  const testRes = spawnSync(nginxExe, ["-t", "-p", runtimePrefix, "-c", preparedConf], {
    encoding: "utf8",
  });

  if (testRes.error || testRes.status !== 0) {
    const errDetail = testRes.error?.message || testRes.stderr || "";
    console.error(`[nginx-gateway] Failed to run ${nginxExe}: ${errDetail}`);
    if (/EACCES|ENOENT|policy|blocked|UNKNOWN/i.test(errDetail) || process.platform === "win32") {
      console.error("");
      console.error("[nginx-gateway] Windows Smart App Control blocks unsigned Win32 nginx.exe binaries.");
      console.error("[nginx-gateway] Use either:");
      console.error("  • npm run gateway:start     (Runs immediately via signed Node.js with identical auth & /v1 GPU routes)");
      console.error("  • docker compose -f nginx/docker-compose.yml up -d   (Runs official Linux NGINX container)");
    }
    process.exit(1);
  }

  console.log("[nginx-gateway] Launching NGINX GPU API gateway on http://0.0.0.0:8088 ...");
  const child = spawn(nginxExe, ["-p", runtimePrefix, "-c", preparedConf, "-g", "daemon off;"], {
    stdio: "inherit",
  });
  child.on("exit", (code) => process.exit(code ?? 0));
}
