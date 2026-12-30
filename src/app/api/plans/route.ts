import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import {
  CREDIT_PLANS,
  CREDIT_RESET_HOURS,
  getCreditPlan,
  getNextUpgradePlan,
} from "@/lib/credits";
import {
  listUserPaymentOrders,
  listUserUpgradeRequests,
  switchUserPlanToFree,
} from "@/lib/db/firestore-store";
import { getPublicUpiGatewaySummary } from "@/lib/payments/upi";
import { checkRateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const planSwitchSchema = z
  .object({
    planId: z.enum(["free", "pro", "studio"]),
  })
  .strict();

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const [upgradeRequests, paymentOrders] = await Promise.all([
      listUserUpgradeRequests(user.id),
      listUserPaymentOrders(user.id),
    ]);
    const currentPlan = getCreditPlan(user.planId);
    const nextPlan = getNextUpgradePlan(user.planId);
    const creditsUsedInWindow = Math.max(0, user.maxCredits - user.creditsRemaining);
    const gateway = getPublicUpiGatewaySummary();

    return jsonOk({
      plans: CREDIT_PLANS,
      currentPlan,
      nextPlan,
      isAdmin: user.role === "admin",
      credits: {
        planId: user.planId,
        planName: user.planName,
        planExpiresAt: user.planExpiresAt,
        remaining: user.creditsRemaining,
        usedInWindow: creditsUsedInWindow,
        maxCredits: user.maxCredits,
        exhausted: user.creditsRemaining <= 0,
        nextResetAt: user.nextCreditResetAt,
        resetWindowHours: CREDIT_RESET_HOURS,
      },
      paymentGateway: gateway,
      paymentGatewayConnected: gateway.pspConfigured || gateway.qrConfigured,
      paymentOrders,
      upgradeRequests,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const rl = checkRateLimit({
      key: `plans_switch:${user.id}`,
      limit: 10,
      windowMs: 300_000,
    });
    const rlHeaders = rateLimitHeaders(rl);
    if (!rl.allowed) {
      return jsonError(
        "Too many plan requests. Please wait a few minutes before trying again.",
        429,
        undefined,
        rlHeaders
      );
    }

    const body = planSwitchSchema.parse(await req.json());
    const targetPlan = getCreditPlan(body.planId);

    if (body.planId === user.planId) {
      return jsonError(`You are already on the ${targetPlan.name} plan.`, 400);
    }

    // Paid plans can NEVER be activated through /api/plans — strictly require verified UPI payment!
    if (body.planId !== "free") {
      return jsonError(
        `Paid plans (${targetPlan.name} · ${targetPlan.priceLabel}/month) require verified UPI payment. Start payment using UPIPay checkout.`,
        402
      );
    }

    const result = await switchUserPlanToFree(user.id);
    return jsonOk({
      status: "switched",
      plan: targetPlan,
      credits: {
        remaining: result.creditsRemaining,
        maxCredits: targetPlan.maxCredits,
        nextResetAt: result.nextResetAt,
      },
      message: "Switched back to the Free plan (8 credits per 12-hour cycle).",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
