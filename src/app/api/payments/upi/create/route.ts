import { z } from "zod";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { handleApiError, jsonError, jsonOk } from "@/lib/api/responses";
import { getCreditPlan } from "@/lib/credits";
import { createPaymentOrder } from "@/lib/db/firestore-store";
import {
  buildPlanUpiQr,
  createUpiPayClient,
  generateUpiOrderId,
  getPlanAmountInPaise,
  getUpiGatewayConfig,
  resolvePublicAppOrigin,
} from "@/lib/payments/upi";
import { checkRateLimit, rateLimitHeaders } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

const createOrderSchema = z
  .object({
    planId: z.enum(["pro", "studio"]),
    customerPhone: z
      .string()
      .trim()
      .regex(/^[6-9]\d{9}$/, "Enter a valid 10-digit Indian mobile number.")
      .optional(),
  })
  .strict();

export async function POST(req: Request) {
  try {
    const user = await requireAuthenticatedUser();
    const rl = checkRateLimit({
      key: `upi_create:${user.id}`,
      limit: 10,
      windowMs: 300_000,
    });
    const rlHeaders = rateLimitHeaders(rl);
    if (!rl.allowed) {
      return jsonError(
        "Too many payment attempts. Please wait a few minutes and try again.",
        429,
        undefined,
        rlHeaders
      );
    }

    const body = createOrderSchema.parse(await req.json());
    const plan = getCreditPlan(body.planId);

    if (user.planId === body.planId) {
      return jsonError(`Your account already has the active ${plan.name} plan.`, 400);
    }

    const config = getUpiGatewayConfig();
    if (config.mode === "unconfigured") {
      return jsonError(
        "UPI payment gateway is not configured on this server. Set PhonePe/Paytm merchant credentials or UPI_PAYEE_VPA & UPI_PAYEE_NAME.",
        503
      );
    }

    const orderId = generateUpiOrderId(body.planId);
    const { amountInr, amountPaise } = getPlanAmountInPaise(body.planId);

    // Automated PSP mode (PhonePe PG v2 / PhonePe v1 / Paytm Business)
    if (config.mode === "psp_auto" && config.provider && config.provider !== "upi-qr") {
      if (config.provider !== "phonepe-v2" && !body.customerPhone) {
        return jsonError(
          "A 10-digit Indian mobile number is required to start checkout with this UPI provider.",
          400
        );
      }

      const client = createUpiPayClient(config);
      const origin = resolvePublicAppOrigin(req);
      const callbackUrl = `${origin}/api/payments/upi/webhook`;
      const redirectUrl = `${origin}/dashboard/plans?orderId=${encodeURIComponent(orderId)}`;

      const payment = await client.createPayment({
        amount: amountPaise,
        orderId,
        customerPhone: body.customerPhone || "9999999999",
        customerName: user.fullName,
        customerEmail: user.email,
        callbackUrl,
        redirectUrl,
        idempotencyKey: orderId,
        metadata: {
          planId: body.planId,
          userId: user.id,
        },
      });

      const order = await createPaymentOrder({
        orderId,
        userId: user.id,
        email: user.email,
        planId: body.planId,
        amountInr,
        amountPaise,
        provider: config.provider,
        verificationMode: "psp_auto",
        paymentUrl: payment.paymentUrl,
      });

      return jsonOk(
        {
          mode: "psp_auto",
          provider: config.provider,
          environment: config.environment,
          order,
          paymentUrl: payment.paymentUrl,
          message: "Complete payment on the secure UPI gateway. Premium activates only after server verification.",
        },
        201
      );
    }

    // Direct UPIPay QR mode (requires manual UTR verification by admin before premium activates)
    const qr = await buildPlanUpiQr({
      planId: body.planId,
      orderId,
      vpa: config.payeeVpa!,
      name: config.payeeName!,
      mcc: config.mcc,
    });

    const order = await createPaymentOrder({
      orderId,
      userId: user.id,
      email: user.email,
      planId: body.planId,
      amountInr: qr.amountInr,
      amountPaise: qr.amountPaise,
      provider: "upi-qr",
      verificationMode: "manual_admin",
      upiUri: qr.upiUri,
    });

    return jsonOk(
      {
        mode: "qr_manual",
        provider: "upi-qr",
        environment: "production",
        order,
        qrImage: qr.qrImage,
        upiUri: qr.upiUri,
        intentLinks: qr.intentLinks,
        payeeVpa: config.payeeVpa,
        payeeName: config.payeeName,
        message:
          "Scan the QR code and pay the exact amount, then submit your 12-digit UPI UTR reference. Premium activates only after payment verification.",
      },
      201
    );
  } catch (err) {
    return handleApiError(err);
  }
}
