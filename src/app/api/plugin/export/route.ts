import fs from "node:fs";
import path from "node:path";
import { NextResponse } from "next/server";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError } from "@/lib/api/responses";
import { createZipBuffer } from "@/lib/projects/zip";
import { resolveGatewayConfig } from "@/lib/gateway/runtime";

export const dynamic = "force-dynamic";

function collectPluginFiles(
  baseDir: string,
  gatewayUrl: string,
  defaultModel: string,
  partnerApiKey?: string
): Array<{ path: string; content: string }> {
  const results: Array<{ path: string; content: string }> = [];

  const walk = (dir: string, relPrefix: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      const rel = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        walk(full, rel);
        continue;
      }
      let content = fs.readFileSync(full, "utf8");
      if (rel === ".env.example") {
        content = [
          `BUILDORA_API_URL=${gatewayUrl}`,
          `BUILDORA_API_KEY=${partnerApiKey || "REPLACE_WITH_ISSUED_BLD_LIVE_KEY"}`,
          `BUILDORA_MODEL=${defaultModel}`,
          "",
        ].join("\n");
      } else if (rel === "README.md" || rel === "examples/openai-sdk.mjs") {
        content = content
          .replace(/http:\/\/localhost:8088\/v1/g, gatewayUrl)
          .replace(/http:\/\/localhost:8088\/plugin\//g, `${gatewayUrl.replace(/\/v1\/?$/, "")}/plugin/`)
          .replace(/buildora-web-1\.5b-local/g, defaultModel);
      } else if (rel === "mcp_config.json") {
        content = JSON.stringify(
          {
            mcpServers: {
              "buildora-gpu-gateway": {
                command: "node",
                args: ["./mcp-server.mjs"],
                env: {
                  BUILDORA_API_URL: gatewayUrl,
                  BUILDORA_API_KEY: "${BUILDORA_API_KEY}",
                  BUILDORA_MODEL: defaultModel,
                },
              },
            },
          },
          null,
          2
        );
      }

      results.push({ path: `buildora-gpu-plugin/${rel}`, content });
    }
  };

  walk(baseDir, "");

  if (partnerApiKey && partnerApiKey.trim()) {
    results.push({
      path: "buildora-gpu-plugin/.env",
      content: [
        `BUILDORA_API_URL=${gatewayUrl}`,
        `BUILDORA_API_KEY=${partnerApiKey.trim()}`,
        `BUILDORA_MODEL=${defaultModel}`,
        "",
      ].join("\n"),
    });
  }

  return results;
}

function buildExportResponse(gatewayUrlRaw?: string | null, modelRaw?: string | null, keyRaw?: string | null) {
  const { gatewayPublicUrl } = resolveGatewayConfig();
  const safeGatewayUrl = (gatewayUrlRaw?.trim() || gatewayPublicUrl).replace(/\/+$/, "");
  const safeModel = (modelRaw?.trim() || "buildora-web-1.5b-local").replace(/[^a-zA-Z0-9._:-]/g, "");
  const pluginDir = path.join(process.cwd(), "plugins", "buildora-gpu-plugin");

  const files = collectPluginFiles(pluginDir, safeGatewayUrl, safeModel, keyRaw?.trim() || undefined);
  const zipBuf = createZipBuffer(files);

  return new NextResponse(new Uint8Array(zipBuf), {
    status: 200,
    headers: {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="buildora-gpu-plugin.zip"',
      "Cache-Control": "no-store",
    },
  });
}

export async function GET(req: Request) {
  try {
    await requireAuthenticatedUser();
    const { searchParams } = new URL(req.url);
    return buildExportResponse(
      searchParams.get("gatewayUrl"),
      searchParams.get("model")
    );
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await requireAuthenticatedUser();
    const body = (await req.json().catch(() => ({}))) as {
      gatewayUrl?: string;
      model?: string;
      apiKey?: string;
    };
    return buildExportResponse(body.gatewayUrl, body.model, body.apiKey);
  } catch (err) {
    return handleApiError(err);
  }
}
