import { NextResponse } from "next/server";
import {
  activatePlanFromVerifiedOrder,
  getPaymentOrder,
  markPaymentOrderFailed,
} from "@/lib/db/firestore-store";
import {
  createUpiPayClient,
  getUpiGatewayConfig,
  resolvePublicAppOrigin,
} from "@/lib/payments/upi";
import { checkRateLimit } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

function extractClientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0]?.trim() || "unknown";
  return req.headers.get("x-real-ip")?.trim() || "unknown";
}

export async function POST(req: Request) {
  const ip = extractClientIp(req);
  const rl = checkRateLimit({ key: `upi_webhook:${ip}`, limit: 30, windowMs: 60_000 });
  if (!rl.allowed) {
    return new NextResponse("Too Many Requests", { status: 429 });
  }

  const config = getUpiGatewayConfig();
  if (!config.pspConfigured || !config.provider || config.provider === "upi-qr") {
    return new NextResponse("PSP webhook not configured", { status: 503 });
  }

  const origin = resolvePublicAppOrigin(req);
  const isPaytm = config.provider === "paytm";

  const redirectPaytm = (result: "success" | "failed" | "pending", orderId?: string) => {
    const query = new URLSearchParams({ payment: result });
    if (orderId) query.set("orderId", orderId);
    return NextResponse.redirect(`${origin}/dashboard/plans?${query.toString()}`, 303);
  };

  try {
    const rawBody = await req.text();
    let signature = "";

    if (config.provider === "phonepe-v2") {
      signature = req.headers.get("authorization") ?? "";
    } else if (config.provider === "phonepe") {
      signature = req.headers.get("x-verify") ?? "";
    } else {
      // Paytm sends CHECKSUMHASH inside the form-encoded body
      const parsed = new URLSearchParams(rawBody);
      signature = parsed.get("CHECKSUMHASH") ?? "";
    }

    const client = createUpiPayClient(config);

    // 1. Cryptographically verify webhook signature FIRST (before touching DB state)
    const event = client.verifyWebhook(rawBody, signature);
    if (!event.verified || !event.orderId) {
      if (isPaytm) return redirectPaytm("failed");
      return new NextResponse("Unauthorized", { status: 401 });
    }

    // 2. Load server-authoritative order amount from Firestore
    const order = await getPaymentOrder(event.orderId);
    if (!order || order.provider !== config.provider) {
      if (isPaytm) return redirectPaytm("failed", event.orderId);
      return new NextResponse("Order not found", { status: 404 });
    }

    if (order.status === "verified") {
      if (isPaytm) return redirectPaytm("success", order.order_id);
      return new NextResponse("OK", { status: 200 });
    }

    // 3. Enforce exact amount match on the webhook payload
    if (event.amount !== undefined && event.amount !== order.amount_paise) {
      if (isPaytm) return redirectPaytm("failed", order.order_id);
      return new NextResponse("Amount mismatch", { status: 400 });
    }

    // 4. Confirm final state server-to-server via PSP Status API before activating premium
    const statusRes = await client.checkStatus(order.order_id, {
      expectedAmount: order.amount_paise,
      maxRetries: 2,
    });

    if (statusRes.status === "SUCCESS") {
      if (statusRes.amount !== order.amount_paise || !statusRes.transactionId) {
        if (isPaytm) return redirectPaytm("failed", order.order_id);
        return new NextResponse("Unverifiable payment status", { status: 400 });
      }

      const activated = await activatePlanFromVerifiedOrder({
        orderId: order.order_id,
        provider: config.provider,
        transactionRef: statusRes.transactionId,
        amountPaise: statusRes.amount,
        verifiedBy: `${config.provider}:webhook+status_api`,
      });

      if (!activated.ok) {
        if (isPaytm) return redirectPaytm("failed", order.order_id);
        return new NextResponse(activated.error, { status: activated.status });
      }

      if (isPaytm) return redirectPaytm("success", order.order_id);
      return new NextResponse("OK", { status: 200 });
    }

    if (statusRes.status === "FAILED") {
      await markPaymentOrderFailed({
        orderId: order.order_id,
        reason: "Payment failed at UPI provider webhook check.",
      });
      if (isPaytm) return redirectPaytm("failed", order.order_id);
      return new NextResponse("OK", { status: 200 });
    }

    if (isPaytm) return redirectPaytm("pending", order.order_id);
    return new NextResponse("OK", { status: 200 });
  } catch {
    if (isPaytm) return redirectPaytm("failed");
    return new NextResponse("Webhook processing error", { status: 500 });
  }
}
