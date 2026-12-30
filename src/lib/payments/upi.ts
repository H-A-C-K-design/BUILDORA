import crypto from "node:crypto";
import {
  UPIPay,
  buildIntentLinks,
  generateUPIQR,
  rupeesToPaise,
  type Environment,
  type Provider,
  type UPIIntentLink,
} from "upipay";
import { getCreditPlan, type PlanId } from "../credits.ts";

export type PaymentGatewayMode = "psp_auto" | "qr_manual" | "unconfigured";

export interface UpiGatewayConfig {
  mode: PaymentGatewayMode;
  provider: Provider | "upi-qr" | null;
  environment: Environment;
  pspConfigured: boolean;
  qrConfigured: boolean;
  webhookConfigured: boolean;
  payeeVpa: string | null;
  payeeName: string | null;
  mcc: string | null;
  credentials: Record<string, string>;
}

const VALID_UTR_RE = /^[A-Z0-9]{12,22}$/;
const VALID_MCC_RE = /^\d{4}$/;

export function normalizeUtr(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

export function isValidUtr(raw: string): boolean {
  return VALID_UTR_RE.test(normalizeUtr(raw));
}

export function hashTransactionKey(provider: string, refId: string): string {
  const normalized = `${provider.trim().toLowerCase()}:${normalizeUtr(refId)}`;
  return crypto.createHash("sha256").update(normalized).digest("hex");
}

export function generateUpiOrderId(planId: Exclude<PlanId, "free">): string {
  const shortId = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
  return `bld_${planId}_${shortId}`;
}

export function getPlanAmountInPaise(planId: Exclude<PlanId, "free">): {
  amountInr: number;
  amountPaise: number;
} {
  const plan = getCreditPlan(planId);
  return {
    amountInr: plan.priceInr,
    amountPaise: rupeesToPaise(plan.priceInr),
  };
}

export function getUpiGatewayConfig(
  env: Record<string, string | undefined> = process.env
): UpiGatewayConfig {
  const environment: Environment =
    env.UPI_ENV?.trim().toLowerCase() === "production" ? "production" : "sandbox";
  const explicitProvider = env.UPI_PROVIDER?.trim().toLowerCase();

  const phonePeV2ClientId = env.PHONEPE_CLIENT_ID?.trim();
  const phonePeV2ClientSecret = env.PHONEPE_CLIENT_SECRET?.trim();
  const phonePeV2Version = env.PHONEPE_CLIENT_VERSION?.trim() || "1";
  const phonePeV2WebhookUser = env.PHONEPE_WEBHOOK_USERNAME?.trim();
  const phonePeV2WebhookPass = env.PHONEPE_WEBHOOK_PASSWORD?.trim();
  const hasPhonePeV2 = Boolean(phonePeV2ClientId && phonePeV2ClientSecret);

  const phonePeMerchantId = env.PHONEPE_MERCHANT_ID?.trim();
  const phonePeSaltKey = env.PHONEPE_SALT_KEY?.trim();
  const phonePeSaltIndex = env.PHONEPE_SALT_INDEX?.trim() || "1";
  const hasPhonePeV1 = Boolean(phonePeMerchantId && phonePeSaltKey);

  const paytmMerchantId = env.PAYTM_MERCHANT_ID?.trim();
  const paytmMerchantKey = env.PAYTM_MERCHANT_KEY?.trim();
  const paytmWebsite = env.PAYTM_WEBSITE?.trim();
  const hasPaytm = Boolean(paytmMerchantId && paytmMerchantKey);

  const payeeVpa = env.UPI_PAYEE_VPA?.trim() || null;
  const payeeName = env.UPI_PAYEE_NAME?.trim() || null;
  const rawMcc = env.UPI_MERCHANT_MCC?.trim() || null;
  const mcc = rawMcc && VALID_MCC_RE.test(rawMcc) ? rawMcc : null;
  const qrConfigured = Boolean(payeeVpa && payeeName);

  const buildPhonePeV2 = (): UpiGatewayConfig => ({
    mode: "psp_auto",
    provider: "phonepe-v2",
    environment,
    pspConfigured: true,
    qrConfigured,
    webhookConfigured: Boolean(phonePeV2WebhookUser && phonePeV2WebhookPass),
    payeeVpa,
    payeeName,
    mcc,
    credentials: {
      clientId: phonePeV2ClientId!,
      clientSecret: phonePeV2ClientSecret!,
      clientVersion: phonePeV2Version,
      ...(phonePeV2WebhookUser ? { webhookUsername: phonePeV2WebhookUser } : {}),
      ...(phonePeV2WebhookPass ? { webhookPassword: phonePeV2WebhookPass } : {}),
    },
  });

  const buildPhonePeV1 = (): UpiGatewayConfig => ({
    mode: "psp_auto",
    provider: "phonepe",
    environment,
    pspConfigured: true,
    qrConfigured,
    webhookConfigured: true,
    payeeVpa,
    payeeName,
    mcc,
    credentials: {
      merchantId: phonePeMerchantId!,
      saltKey: phonePeSaltKey!,
      saltIndex: phonePeSaltIndex,
    },
  });

  const buildPaytm = (): UpiGatewayConfig => ({
    mode: "psp_auto",
    provider: "paytm",
    environment,
    pspConfigured: true,
    qrConfigured,
    webhookConfigured: true,
    payeeVpa,
    payeeName,
    mcc,
    credentials: {
      merchantId: paytmMerchantId!,
      merchantKey: paytmMerchantKey!,
      ...(paytmWebsite ? { website: paytmWebsite } : {}),
    },
  });

  if (explicitProvider === "phonepe-v2" && hasPhonePeV2) return buildPhonePeV2();
  if (explicitProvider === "phonepe" && hasPhonePeV1) return buildPhonePeV1();
  if (explicitProvider === "paytm" && hasPaytm) return buildPaytm();

  if (!explicitProvider) {
    if (hasPhonePeV2) return buildPhonePeV2();
    if (hasPhonePeV1) return buildPhonePeV1();
    if (hasPaytm) return buildPaytm();
  }

  if (qrConfigured) {
    return {
      mode: "qr_manual",
      provider: "upi-qr",
      environment: "production",
      pspConfigured: false,
      qrConfigured: true,
      webhookConfigured: false,
      payeeVpa,
      payeeName,
      mcc,
      credentials: {},
    };
  }

  return {
    mode: "unconfigured",
    provider: null,
    environment,
    pspConfigured: false,
    qrConfigured: false,
    webhookConfigured: false,
    payeeVpa: null,
    payeeName: null,
    mcc: null,
    credentials: {},
  };
}

export function getPublicUpiGatewaySummary(config = getUpiGatewayConfig()) {
  return {
    mode: config.mode,
    provider: config.provider,
    environment: config.environment,
    pspConfigured: config.pspConfigured,
    qrConfigured: config.qrConfigured,
    webhookConfigured: config.webhookConfigured,
    payeeVpa: config.payeeVpa,
    payeeName: config.payeeName,
    hasMerchantMcc: Boolean(config.mcc),
  };
}

export function createUpiPayClient(config = getUpiGatewayConfig()): UPIPay {
  if (!config.pspConfigured || !config.provider || config.provider === "upi-qr") {
    throw new Error(
      "UPI PSP merchant credentials are not configured. Set PhonePe PG v2 or Paytm Business credentials."
    );
  }
  return new UPIPay({
    provider: config.provider,
    environment: config.environment,
    credentials: config.credentials,
    options: {
      timeout: 25_000,
      debug: false,
    },
  });
}

export async function buildPlanUpiQr(opts: {
  planId: Exclude<PlanId, "free">;
  orderId: string;
  vpa: string;
  name: string;
  mcc?: string | null;
}): Promise<{
  qrImage: string;
  upiUri: string;
  intentLinks: UPIIntentLink;
  amountInr: number;
  amountPaise: number;
}> {
  const plan = getCreditPlan(opts.planId);
  const { amountInr, amountPaise } = getPlanAmountInPaise(opts.planId);
  const qr = await generateUPIQR({
    vpa: opts.vpa,
    name: opts.name,
    amount: amountInr,
    orderId: opts.orderId,
    note: `Buildora ${plan.name} ${opts.orderId}`,
    // Use NPCI fixed mode=04 when a verified 4-digit MCC is configured; otherwise keep
    // personal VPA links open so GPay/PhonePe do not block scans with P2P risk warnings.
    mode: opts.mcc ? "fixed" : "open",
    ...(opts.mcc ? { mc: opts.mcc } : {}),
  });
  const intentLinks = buildIntentLinks(qr.upiUri);
  return {
    qrImage: qr.qrImage,
    upiUri: qr.upiUri,
    intentLinks,
    amountInr,
    amountPaise,
  };
}

export function resolvePublicAppOrigin(req: Request): string {
  const configured = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (configured && /^https?:\/\//i.test(configured)) {
    return configured.replace(/\/+$/, "");
  }
  const url = new URL(req.url);
  return `${url.protocol}//${url.host}`.replace(/\/+$/, "");
}
