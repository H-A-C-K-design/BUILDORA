import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/api/responses";
import {
  createPartnerApiKey,
  listPartnerApiKeys,
} from "@/lib/security/api-keys";

export const dynamic = "force-dynamic";

const createKeySchema = z.object({
  label: z.string().trim().min(2, "Credential label is required").max(80),
  partnerName: z.string().trim().max(80).optional(),
  allowedModels: z.array(z.string().trim().min(1).max(80)).max(12).optional(),
  rateLimitRpm: z.number().int().min(1).max(300).optional(),
  expiresInDays: z.number().int().min(1).max(3650).nullable().optional(),
});

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const keys = await listPartnerApiKeys(user.id);
    return jsonOk({ keys });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const body = createKeySchema.parse(await req.json());
    const { credential, rawKey } = await createPartnerApiKey({
      userId: user.id,
      label: body.label,
      partnerName: body.partnerName,
      allowedModels: body.allowedModels,
      rateLimitRpm: body.rateLimitRpm,
      expiresInDays: body.expiresInDays,
    });
    return jsonOk({ credential, rawKey }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
