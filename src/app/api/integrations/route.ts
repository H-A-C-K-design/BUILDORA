import { z } from "zod";
import { GoogleGenAI } from "@google/genai";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { getAdminDb } from "@/lib/firebase/admin";
import { integrationDocId, nowIso } from "@/lib/db/firestore-store";
import { encryptSecret, maskSecret } from "@/lib/crypto";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { getEnvHealth } from "@/lib/env";
import { getCloudHostPlatform } from "@/lib/ai/local-runtime";

export const dynamic = "force-dynamic";

const saveIntegrationSchema = z.object({
  provider: z.enum([
    "gemini",
    "opencode",
    "openai",
    "anthropic",
    "github",
    "vercel",
    "supabase",
    "docker",
  ]),
  apiKey: z.string().trim().min(4, "Credential or token is required"),
  accountLabel: z.string().trim().max(80).optional(),
  metadata: z.record(z.unknown()).optional(),
});

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const env = getEnvHealth();
    const db = getAdminDb();

    const snap = await db
      .collection("integrations")
      .where("user_id", "==", user.id)
      .get();

    const byProvider = new Map(
      snap.docs.map((d) => {
        const data = d.data() as {
          provider: string;
          status: string;
          account_label: string | null;
          metadata: unknown;
          last_verified_at: string | null;
          updated_at: string;
        };
        return [
          data.provider,
          {
            id: d.id,
            provider: data.provider,
            status: data.status,
            account_label: data.account_label,
            metadata: data.metadata,
            last_verified_at: data.last_verified_at,
            updated_at: data.updated_at,
          },
        ];
      })
    );

    const providers = [
      {
        provider: "gemini",
        name: "Google Gemini AI",
        envConfigured: env.geminiConfigured,
        record: byProvider.get("gemini") ?? null,
      },
      {
        provider: "opencode",
        name: "OpenCode AI (Zen / Go)",
        envConfigured: env.opencodeConfigured,
        record: byProvider.get("opencode") ?? null,
      },
      {
        provider: "github",
        name: "GitHub API",
        envConfigured: env.githubConfigured,
        record: byProvider.get("github") ?? null,
      },
      {
        provider: "vercel",
        name: "Vercel Deployment API",
        envConfigured: env.vercelConfigured,
        record: byProvider.get("vercel") ?? null,
      },
      {
        provider: "supabase",
        name: "PostgreSQL / Supabase",
        envConfigured: env.postgresConfigured,
        record: byProvider.get("supabase") ?? null,
      },
    ];

    const encryptionConfigured = Boolean(
      process.env.ENCRYPTION_KEY?.trim() && process.env.ENCRYPTION_KEY.trim().length >= 32
    );

    return jsonOk({
      providers,
      env,
      cloudHost: getCloudHostPlatform(),
      encryptionConfigured,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const body = saveIntegrationSchema.parse(await req.json());

    let accountLabel = body.accountLabel || maskSecret(body.apiKey);

    if (body.provider === "gemini") {
      try {
        const ai = new GoogleGenAI({ apiKey: body.apiKey });
        await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: "Reply with OK.",
        });
      } catch (e) {
        return jsonError(
          `Gemini credential check failed: ${e instanceof Error ? e.message : "Invalid key"}`,
          400
        );
      }
    } else if (body.provider === "opencode") {
      const modelsRes = await fetch("https://opencode.ai/zen/v1/models", {
        headers: { Authorization: `Bearer ${body.apiKey}` },
      });
      if (!modelsRes.ok) {
        return jsonError(`OpenCode API credential check failed (HTTP ${modelsRes.status}).`, 400);
      }
      const probeRes = await fetch("https://opencode.ai/zen/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${body.apiKey}`,
          "x-opencode-session": "ses_buildora_verify",
        },
        body: JSON.stringify({
          model: "deepseek-v4.1-flash-free",
          messages: [{ role: "user", content: "OK" }],
          max_tokens: 4,
        }),
      });
      if (!probeRes.ok) {
        const probeErr = (await probeRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        return jsonError(
          probeErr.error?.message ||
            `OpenCode API inference check failed (HTTP ${probeRes.status}). Check OpenCode usage/balance.`,
          400
        );
      }
    } else if (body.provider === "openai") {
      const res = await fetch("https://api.openai.com/v1/models", {
        headers: { Authorization: `Bearer ${body.apiKey}` },
      });
      if (!res.ok) {
        return jsonError(`OpenAI credential check failed (HTTP ${res.status}).`, 400);
      }
    } else if (body.provider === "anthropic") {
      const modelsRes = await fetch("https://api.anthropic.com/v1/models", {
        headers: {
          "x-api-key": body.apiKey,
          "anthropic-version": "2023-06-01",
        },
      });
      if (!modelsRes.ok) {
        return jsonError(`Anthropic credential check failed (HTTP ${modelsRes.status}).`, 400);
      }
      const modelsData = (await modelsRes.json().catch(() => ({}))) as {
        data?: Array<{ id?: string }>;
      };
      const probeModel =
        modelsData.data?.[0]?.id || "claude-sonnet-5-6";

      // Verify actual Messages inference (credit balance & billing eligibility)
      const msgRes = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-api-key": body.apiKey,
          "anthropic-version": "2023-06-01",
        },
        body: JSON.stringify({
          model: probeModel,
          max_tokens: 1,
          messages: [{ role: "user", content: "OK" }],
        }),
      });
      if (!msgRes.ok) {
        const msgErr = (await msgRes.json().catch(() => ({}))) as {
          error?: { message?: string };
        };
        return jsonError(
          msgErr.error?.message ||
            `Anthropic inference check failed (HTTP ${msgRes.status}). Check Plans & Billing credits.`,
          400
        );
      }
    } else if (body.provider === "github") {
      const res = await fetch("https://api.github.com/user", {
        headers: {
          Authorization: `Bearer ${body.apiKey}`,
          "User-Agent": "Buildora-AI-Studio",
        },
      });
      if (!res.ok) {
        return jsonError(`GitHub token verification failed (HTTP ${res.status}).`, 400);
      }
      const ghUser = (await res.json()) as { login?: string };
      if (ghUser.login) accountLabel = `@${ghUser.login}`;
    } else if (body.provider === "vercel") {
      const res = await fetch("https://api.vercel.com/v2/user", {
        headers: { Authorization: `Bearer ${body.apiKey}` },
      });
      if (!res.ok) {
        return jsonError(`Vercel token verification failed (HTTP ${res.status}).`, 400);
      }
      const vUser = (await res.json()) as { user?: { username?: string } };
      if (vUser.user?.username) accountLabel = vUser.user.username;
    }

    const encKey = process.env.ENCRYPTION_KEY?.trim() || "";
    if (encKey.length < 32) {
      return jsonError(
        "ENCRYPTION_KEY (at least 32 characters) is missing or too short in server Environment Variables, so encrypted keys cannot be saved yet.",
        500
      );
    }

    const encrypted = encryptSecret(body.apiKey);
    const db = getAdminDb();
    const docId = integrationDocId(user.id, body.provider);
    const ts = nowIso();

    await db.collection("integrations").doc(docId).set({
      user_id: user.id,
      provider: body.provider,
      status: "connected",
      account_label: accountLabel,
      encrypted_credentials: encrypted,
      metadata: body.metadata ?? {},
      last_verified_at: ts,
      created_at: ts,
      updated_at: ts,
    });

    return jsonOk({ connected: true, provider: body.provider, accountLabel });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const { searchParams } = new URL(req.url);
    const provider = saveIntegrationSchema.shape.provider.parse(
      searchParams.get("provider")
    );

    const db = getAdminDb();
    await db.collection("integrations").doc(integrationDocId(user.id, provider)).delete();
    return jsonOk({ disconnected: true, provider });
  } catch (err) {
    return handleApiError(err);
  }
}
