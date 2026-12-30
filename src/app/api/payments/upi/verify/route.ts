import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import {
  activatePlanFromVerifiedOrder,
  getPaymentOrder,
  markPaymentOrderFailed,
} from "@/lib/db/firestore-store";
import { createUpiPayClient, getUpiGatewayConfig } from "@/lib/payments/upi";
import { checkRateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const verifySchema = z
  .object({
    orderId: z.string().trim().min(5).max(128),
  })
  .strict();

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const rl = checkRateLimit({
      key: `upi_verify:${user.id}`,
      limit: 20,
      windowMs: 300_000,
    });
    const rlHeaders = rateLimitHeaders(rl);
    if (!rl.allowed) {
      return jsonError("Too many status checks. Please wait briefly.", 429, undefined, rlHeaders);
    }

    const body = verifySchema.parse(await req.json());
    const order = await getPaymentOrder(body.orderId);
    if (!order || order.user_id !== user.id) {
      return jsonError("Payment order not found.", 404);
    }

    if (order.status === "verified") {
      return jsonOk({
        verified: true,
        alreadyVerified: true,
        status: order.status,
        order,
        message: "Payment is already verified and your plan is active.",
      });
    }

    // Raw UPI QR orders have no bank webhook/status API — NEVER self-approve!
    if (order.verification_mode === "manual_admin" || order.provider === "upi-qr") {
      return jsonOk({
        verified: false,
        status: order.status,
        order,
        message:
          order.status === "pending_verification"
            ? "Your UTR is queued for manual verification. Premium activates only once an admin verifies the payment receipt."
            : order.status === "rejected"
            ? order.rejection_reason || "Payment could not be verified."
            : "Complete payment via UPI QR and submit your 12-digit UTR reference for verification.",
      });
    }

    // Automated PSP verification strictly via UPIPay checkStatus() + expectedAmount check
    const config = getUpiGatewayConfig();
    if (!config.pspConfigured || config.provider !== order.provider) {
      return jsonError(
        "The UPI PSP provider credentials for this order are not currently configured on the server.",
        503
      );
    }

    const client = createUpiPayClient(config);
    const statusRes = await client.checkStatus(order.order_id, {
      expectedAmount: order.amount_paise,
      maxRetries: 2,
    });

    if (statusRes.status === "SUCCESS") {
      if (statusRes.amount !== order.amount_paise) {
        return jsonError(
          "Payment amount mismatch detected. Order cannot be activated.",
          400
        );
      }
      if (!statusRes.transactionId) {
        return jsonError(
          "Payment provider did not return a verified transaction ID.",
          400
        );
      }

      const activated = await activatePlanFromVerifiedOrder({
        orderId: order.order_id,
        provider: order.provider,
        transactionRef: statusRes.transactionId,
        amountPaise: statusRes.amount,
        verifiedBy: `${order.provider}:status_api`,
      });

      if (!activated.ok) {
        return jsonError(activated.error, activated.status);
      }

      return jsonOk({
        verified: true,
        alreadyVerified: activated.alreadyVerified,
        status: "verified",
        order: activated.order,
        planExpiresAt: activated.planExpiresAt,
        message: `Payment verified via ${order.provider}. Your ${order.plan_id.toUpperCase()} plan is now active.`,
      });
    }

    if (statusRes.status === "FAILED") {
      await markPaymentOrderFailed({
        orderId: order.order_id,
        reason: "Payment failed or was cancelled at the UPI provider.",
      });
      return jsonOk({
        verified: false,
        status: "failed",
        order: { ...order, status: "failed" },
        message: "Payment failed or was cancelled. Premium was not activated.",
      });
    }

    return jsonOk({
      verified: false,
      status: statusRes.status.toLowerCase(),
      order,
      message: "Payment is still pending confirmation from your UPI app. Please check again in a moment.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
