import { z } from "zod";
import { getAdminAuth } from "@/lib/firebase/admin";
import { handleApiError, jsonOk } from "@/lib/api/responses";

const recoverSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
});

export async function POST(req: Request) {
  try {
    const body = recoverSchema.parse(await req.json());
    const adminAuth = getAdminAuth();
    let linkGenerated = false;
    try {
      await adminAuth.generatePasswordResetLink(body.email);
      linkGenerated = true;
    } catch {
      // Do not leak user existence
    }

    return jsonOk({
      message:
        "If an account exists for that email, Firebase Auth will handle password reset delivery.",
      linkGenerated,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
