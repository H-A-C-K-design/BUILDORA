import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import {
  activatePlanFromVerifiedOrder,
  getPaymentOrder,
  listPaymentOrdersForAdmin,
  rejectPaymentOrder,
} from "@/lib/db/firestore-store";
import { checkRateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const adminVerifySchema = z
  .object({
    orderId: z.string().trim().min(5).max(128),
    action: z.enum(["approve", "reject"]),
    verifiedAmountInr: z.number().positive().max(1_000_000).optional(),
    reason: z.string().trim().max(300).optional(),
  })
  .strict();

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "admin") {
      return jsonError("Forbidden: admin access required.", 403);
    }
    const orders = await listPaymentOrdersForAdmin(80);
    return jsonOk({ orders });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    if (user.role !== "admin") {
      return jsonError("Forbidden: admin access required.", 403);
    }

    const rl = checkRateLimit({
      key: `admin_pay_verify:${user.id}`,
      limit: 60,
      windowMs: 300_000,
    });
    const rlHeaders = rateLimitHeaders(rl);
    if (!rl.allowed) {
      return jsonError("Rate limit exceeded.", 429, undefined, rlHeaders);
    }

    const body = adminVerifySchema.parse(await req.json());
    const order = await getPaymentOrder(body.orderId);
    if (!order) {
      return jsonError("Payment order not found.", 404);
    }

    if (body.action === "reject") {
      const rejected = await rejectPaymentOrder({
        orderId: order.order_id,
        adminEmail: user.email,
        reason: body.reason ?? null,
      });
      if (!rejected.ok) return jsonError(rejected.error, rejected.status);
      return jsonOk({
        order: rejected.order,
        message: "Order rejected. No plan or credits were granted.",
      });
    }

    if (order.status !== "pending_verification" || !order.utr) {
      return jsonError(
        "Only orders with a submitted UTR in pending_verification status can be manually approved.",
        400
      );
    }

    if (
      body.verifiedAmountInr !== undefined &&
      Math.round(body.verifiedAmountInr * 100) !== order.amount_paise
    ) {
      return jsonError(
        `Verified amount ₹${body.verifiedAmountInr} does not match expected ₹${order.amount_inr}.`,
        400
      );
    }

    const activated = await activatePlanFromVerifiedOrder({
      orderId: order.order_id,
      provider: order.provider,
      transactionRef: order.utr,
      amountPaise: order.amount_paise,
      verifiedBy: `admin:${user.email}`,
    });

    if (!activated.ok) {
      return jsonError(activated.error, activated.status);
    }

    return jsonOk({
      order: activated.order,
      alreadyVerified: activated.alreadyVerified,
      planExpiresAt: activated.planExpiresAt,
      message: `Verified UTR ${order.utr} and activated ${order.plan_id.toUpperCase()} for ${order.email}.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
