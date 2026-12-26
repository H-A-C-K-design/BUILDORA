let warnedMissingSecret = false;

export interface RecaptchaVerifyResult {
  ok: boolean;
  skipped: boolean;
  reason?: string;
}

/**
 * Verifies a Google reCAPTCHA v2 checkbox token server-side via siteverify.
 * Fails closed whenever RECAPTCHA_SECRET_KEY is configured.
 */
export async function verifyRecaptchaToken(
  token: string | null | undefined,
  remoteIp?: string
): Promise<RecaptchaVerifyResult> {
  const secret = process.env.RECAPTCHA_SECRET_KEY?.trim();
  if (!secret) {
    if (!warnedMissingSecret) {
      warnedMissingSecret = true;
      console.warn(
        "[buildora:security] RECAPTCHA_SECRET_KEY is not set; skipping server-side reCAPTCHA siteverify check."
      );
    }
    return { ok: true, skipped: true };
  }

  const trimmed = token?.trim();
  if (!trimmed) {
    return {
      ok: false,
      skipped: false,
      reason: "Please complete the reCAPTCHA verification checkbox.",
    };
  }

  const params = new URLSearchParams();
  params.set("secret", secret);
  params.set("response", trimmed);
  if (remoteIp) params.set("remoteip", remoteIp);

  try {
    const res = await fetch("https://www.google.com/recaptcha/api/siteverify", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: params.toString(),
    });
    if (!res.ok) {
      return {
        ok: false,
        skipped: false,
        reason: "Unable to verify reCAPTCHA right now. Please try again.",
      };
    }
    const data = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!data.success) {
      console.warn(
        "[buildora:security] reCAPTCHA verification rejected:",
        (data["error-codes"] || []).join(",") || "unknown"
      );
      return {
        ok: false,
        skipped: false,
        reason: "reCAPTCHA verification failed. Please check the box and try again.",
      };
    }
    return { ok: true, skipped: false };
  } catch {
    return {
      ok: false,
      skipped: false,
      reason: "Unable to verify reCAPTCHA right now. Please try again.",
    };
  }
}
