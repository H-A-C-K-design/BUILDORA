import fs from "node:fs";
import path from "node:path";
import { runMigrations, isDatabaseConfigured } from "./pool";

function loadDotEnvIfPresent() {
  for (const envName of [".env.local", ".env"]) {
    const fullPath = path.join(process.cwd(), envName);
    if (!fs.existsSync(fullPath)) continue;
    const raw = fs.readFileSync(fullPath, "utf8");
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const idx = trimmed.indexOf("=");
      if (idx === -1) continue;
      const key = trimmed.slice(0, idx).trim();
      let val = trimmed.slice(idx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = val;
      }
    }
  }
}

async function main() {
  loadDotEnvIfPresent();
  if (!isDatabaseConfigured()) {
    console.error(
      "[buildora:migrate] DATABASE_URL is not set. Add DATABASE_URL to .env.local and rerun npm run db:migrate."
    );
    process.exit(1);
  }
  const result = await runMigrations();
  console.log(
    `[buildora:migrate] PostgreSQL migration complete. Public tables verified: ${result.tables}`
  );
  process.exit(0);
}

const isEntrypoint =
  typeof process !== "undefined" &&
  process.argv[1] &&
  path.resolve(process.argv[1]).endsWith(path.join("db", "migrate.ts"));

if (isEntrypoint) {
  main().catch((err) => {
    console.error("[buildora:migrate] Migration failed:", err);
    process.exit(1);
  });
}
