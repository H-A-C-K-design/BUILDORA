import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import {
  deletePartnerApiKey,
  updatePartnerApiKey,
} from "@/lib/security/api-keys";

export const dynamic = "force-dynamic";

const patchKeySchema = z.object({
  active: z.boolean().optional(),
  label: z.string().trim().min(2).max(80).optional(),
  rateLimitRpm: z.number().int().min(1).max(300).optional(),
  allowedModels: z.array(z.string().trim().min(1).max(80)).min(1).max(12).optional(),
});

export async function PATCH(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const body = patchKeySchema.parse(await req.json());

    const updated = await updatePartnerApiKey({
      id,
      userId: user.id,
      active: body.active,
      label: body.label,
      rateLimitRpm: body.rateLimitRpm,
      allowedModels: body.allowedModels,
    });
    if (!updated) {
      return jsonError("API credential not found", 404);
    }
    return jsonOk({ credential: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _req: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await requireAuthenticatedUser();
    const { id } = await context.params;
    const deleted = await deletePartnerApiKey(id, user.id);
    if (!deleted) {
      return jsonError("API credential not found", 404);
    }
    return jsonOk({ deleted: true, id });
  } catch (err) {
    return handleApiError(err);
  }
}
