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
  createUpgradeRequest,
  listUserUpgradeRequests,
  switchUserPlanToFree,
} from "@/lib/db/firestore-store";
import { checkRateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const planRequestSchema = z
  .object({
    planId: z.enum(["free", "pro", "studio"]),
    paymentReference: z.string().trim().max(120).optional(),
  })
  .strict();

export async function GET() {
  try {
    const user = await requireAuthenticatedUser();
    const upgradeRequests = await listUserUpgradeRequests(user.id);
    const currentPlan = getCreditPlan(user.planId);
    const nextPlan = getNextUpgradePlan(user.planId);
    const creditsUsedInWindow = Math.max(0, user.maxCredits - user.creditsRemaining);

    return jsonOk({
      plans: CREDIT_PLANS,
      currentPlan,
      nextPlan,
      credits: {
        planId: user.planId,
        planName: user.planName,
        remaining: user.creditsRemaining,
        usedInWindow: creditsUsedInWindow,
        maxCredits: user.maxCredits,
        exhausted: user.creditsRemaining <= 0,
        nextResetAt: user.nextCreditResetAt,
        resetWindowHours: CREDIT_RESET_HOURS,
      },
      paymentGatewayConnected: false,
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
      key: `plans_upgrade:${user.id}`,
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

    const body = planRequestSchema.parse(await req.json());
    const targetPlan = getCreditPlan(body.planId);

    if (body.planId === user.planId) {
      return jsonError(`You are already on the ${targetPlan.name} plan.`, 400);
    }

    if (body.planId === "free") {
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
    }

    const { request, alreadyPending } = await createUpgradeRequest({
      userId: user.id,
      email: user.email,
      currentPlanId: user.planId,
      requestedPlanId: body.planId,
      paymentReference: body.paymentReference ?? null,
    });

    return jsonOk(
      {
        status: "pending_payment",
        alreadyPending,
        request,
        message: alreadyPending
          ? `Your ${targetPlan.name} (${targetPlan.priceLabel}/month) upgrade request is already pending payment verification.`
          : `Upgrade request saved for ${targetPlan.name} (${targetPlan.priceLabel}/month · ${targetPlan.maxCredits} credits per 12h cycle). Paid credits activate once payment is verified.`,
      },
      alreadyPending ? 200 : 201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
