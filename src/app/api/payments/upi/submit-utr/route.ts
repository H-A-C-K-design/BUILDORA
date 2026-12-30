import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { submitPaymentOrderUtr } from "@/lib/db/firestore-store";
import { isValidUtr, normalizeUtr } from "@/lib/payments/upi";
import { checkRateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const submitUtrSchema = z
  .object({
    orderId: z.string().trim().min(5).max(128),
    utr: z.string().trim().min(12).max(32),
  })
  .strict();

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const rl = checkRateLimit({
      key: `upi_utr:${user.id}`,
      limit: 10,
      windowMs: 300_000,
    });
    const rlHeaders = rateLimitHeaders(rl);
    if (!rl.allowed) {
      return jsonError(
        "Too many UTR submission attempts. Please wait a few minutes.",
        429,
        undefined,
        rlHeaders
      );
    }

    const body = submitUtrSchema.parse(await req.json());
    const normalizedUtr = normalizeUtr(body.utr);
    if (!isValidUtr(normalizedUtr)) {
      return jsonError(
        "Invalid UPI UTR / transaction reference. Enter the 12-digit numeric (or 12-22 alphanumeric) reference shown in your UPI app.",
        400
      );
    }

    const result = await submitPaymentOrderUtr({
      orderId: body.orderId,
      userId: user.id,
      utr: normalizedUtr,
    });

    if (!result.ok) {
      return jsonError(result.error, result.status);
    }

    return jsonOk({
      verified: false,
      status: result.order.status,
      order: result.order,
      message:
        "UTR submitted for verification. Your plan stays on its current tier until the payment is verified against the bank/UPI receipt.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
