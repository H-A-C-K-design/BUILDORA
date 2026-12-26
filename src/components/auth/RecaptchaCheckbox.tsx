"use client";

import React, { useEffect, useRef, useState } from "react";

export const DEFAULT_RECAPTCHA_SITE_KEY = "6LeqxFEuAAAAADLak_D26723YtxZ0omDnY72AFU-";

interface GrecaptchaInstance {
  render: (
    container: HTMLElement,
    params: {
      sitekey: string;
      theme?: "light" | "dark";
      callback: (token: string) => void;
      "expired-callback": () => void;
      "error-callback": () => void;
    }
  ) => number;
  reset: (widgetId?: number) => void;
}

declare global {
  interface Window {
    grecaptcha?: GrecaptchaInstance & {
      ready?: (cb: () => void) => void;
    };
  }
}

let recaptchaScriptPromise: Promise<void> | null = null;

function loadRecaptchaScript(): Promise<void> {
  if (typeof window === "undefined") return Promise.resolve();
  if (window.grecaptcha?.render) return Promise.resolve();
  if (recaptchaScriptPromise) return recaptchaScriptPromise;

  recaptchaScriptPromise = new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src^="https://www.google.com/recaptcha/api.js"]'
    );
    if (existing) {
      const check = () => {
        if (window.grecaptcha?.render) resolve();
        else window.setTimeout(check, 60);
      };
      check();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://www.google.com/recaptcha/api.js?render=explicit";
    script.async = true;
    script.defer = true;
    script.onload = () => {
      if (window.grecaptcha?.ready) {
        window.grecaptcha.ready(() => resolve());
      } else {
        resolve();
      }
    };
    script.onerror = () => {
      recaptchaScriptPromise = null;
      reject(new Error("Failed to load Google reCAPTCHA."));
    };
    document.head.appendChild(script);
  });

  return recaptchaScriptPromise;
}

interface RecaptchaCheckboxProps {
  onVerify: (token: string | null) => void;
  resetSignal?: number;
  theme?: "light" | "dark";
}

export default function RecaptchaCheckbox({
  onVerify,
  resetSignal = 0,
  theme = "light",
}: RecaptchaCheckboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const widgetIdRef = useRef<number | null>(null);
  const onVerifyRef = useRef(onVerify);
  const [loadError, setLoadError] = useState<string | null>(null);

  const siteKey =
    process.env.NEXT_PUBLIC_RECAPTCHA_SITE_KEY?.trim() || DEFAULT_RECAPTCHA_SITE_KEY;

  useEffect(() => {
    onVerifyRef.current = onVerify;
  }, [onVerify]);

  useEffect(() => {
    let active = true;
    if (!siteKey) return;

    loadRecaptchaScript()
      .then(() => {
        if (!active || !containerRef.current || widgetIdRef.current !== null) return;
        if (!window.grecaptcha?.render) {
          setLoadError("reCAPTCHA widget failed to initialize.");
          return;
        }
        widgetIdRef.current = window.grecaptcha.render(containerRef.current, {
          sitekey: siteKey,
          theme,
          callback: (token: string) => onVerifyRef.current(token),
          "expired-callback": () => onVerifyRef.current(null),
          "error-callback": () => onVerifyRef.current(null),
        });
      })
      .catch(() => {
        if (active) {
          setLoadError("Unable to load Google reCAPTCHA. Disable blockers and refresh.");
        }
      });

    return () => {
      active = false;
    };
  }, [siteKey, theme]);

  useEffect(() => {
    if (resetSignal > 0 && widgetIdRef.current !== null && window.grecaptcha?.reset) {
      window.grecaptcha.reset(widgetIdRef.current);
      onVerifyRef.current(null);
    }
  }, [resetSignal]);

  if (!siteKey) return null;

  return (
    <div className="space-y-1.5">
      <div className="min-h-[78px] overflow-x-auto py-0.5">
        <div ref={containerRef} />
      </div>
      {loadError && <p className="text-[11px] text-[#6F0D10]">{loadError}</p>}
    </div>
  );
}
