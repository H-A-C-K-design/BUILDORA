import { NextResponse, type NextRequest } from "next/server";

const PREVIEW_API_RE = /^\/api\/projects\/[^/]+\/preview$/;

function createCspNonce(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function getExpectedHost(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-host");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  return (req.headers.get("host") || req.nextUrl.host || "").trim();
}

function buildContentSecurityPolicy(nonce: string, includeUpgradeInsecure: boolean): string {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' https://apis.google.com https://www.google.com https://www.gstatic.com https://cdn.jsdelivr.net https://www.googletagmanager.com`,
    "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net https://fonts.googleapis.com",
    "font-src 'self' data: https://cdn.jsdelivr.net https://fonts.gstatic.com",
    "img-src 'self' data: blob: https://firebasestorage.googleapis.com https://lh3.googleusercontent.com https://avatars.githubusercontent.com https:",
    "connect-src 'self' https://identitytoolkit.googleapis.com https://securetoken.googleapis.com https://*.googleapis.com https://*.google.com https://*.google-analytics.com https://*.analytics.google.com https://api.github.com https://cdn.jsdelivr.net",
    "worker-src 'self' blob: https://cdn.jsdelivr.net",
    "media-src 'self' blob: data:",
    "frame-src 'self' https://www.google.com https://recaptcha.google.com https://*.firebaseapp.com https://accounts.google.com https://github.com http://localhost:* http://127.0.0.1:*",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
  ];
  if (includeUpgradeInsecure) {
    directives.push("upgrade-insecure-requests");
  }
  return `${directives.join("; ")};`;
}

export function proxy(req: NextRequest) {
  const pathname = req.nextUrl.pathname;
  const expectedHost = getExpectedHost(req);

  // Enforce CSRF protection on state-changing API routes (except bearer/API-key /api/v1/*)
  if (pathname.startsWith("/api/") && !pathname.startsWith("/api/v1/")) {
    const method = req.method.toUpperCase();
    if (method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE") {
      const secFetchSite = req.headers.get("sec-fetch-site")?.toLowerCase();
      if (secFetchSite === "cross-site") {
        return NextResponse.json(
          { error: "Cross-site state-changing request rejected." },
          { status: 403 }
        );
      }

      const origin = req.headers.get("origin");
      const referer = req.headers.get("referer");
      let verifiedSameOrigin = false;

      if (origin && expectedHost) {
        try {
          const parsedOrigin = new URL(origin);
          if (parsedOrigin.host !== expectedHost) {
            return NextResponse.json(
              { error: "Cross-origin state-changing request rejected." },
              { status: 403 }
            );
          }
          verifiedSameOrigin = true;
        } catch {
          return NextResponse.json({ error: "Invalid Origin header." }, { status: 403 });
        }
      } else if (referer && expectedHost) {
        try {
          const parsedReferer = new URL(referer);
          if (parsedReferer.host !== expectedHost) {
            return NextResponse.json(
              { error: "Cross-origin state-changing request rejected." },
              { status: 403 }
            );
          }
          verifiedSameOrigin = true;
        } catch {
          return NextResponse.json({ error: "Invalid Referer header." }, { status: 403 });
        }
      } else if (secFetchSite === "same-origin") {
        verifiedSameOrigin = true;
      }

      const hasSessionCookie = Boolean(req.cookies.get("buildora_session")?.value);
      if (hasSessionCookie && !verifiedSameOrigin) {
        return NextResponse.json(
          { error: "CSRF protection: missing same-origin verification header." },
          { status: 403 }
        );
      }
    }

    const res = NextResponse.next();
    if (!PREVIEW_API_RE.test(pathname)) {
      res.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none';");
      res.headers.set("X-Frame-Options", "DENY");
    }
    return res;
  }

  // External partner API gateway (/api/v1/*) uses Bearer/X-API-Key auth, not cookies
  if (pathname.startsWith("/api/v1/")) {
    const res = NextResponse.next();
    res.headers.set("Content-Security-Policy", "default-src 'none'; frame-ancestors 'none';");
    res.headers.set("X-Frame-Options", "DENY");
    return res;
  }

  // Page responses: attach per-request cryptographic nonce CSP
  const nonce = createCspNonce();
  const isLoopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(expectedHost);
  const forwardedProto = req.headers.get("x-forwarded-proto")?.split(",")[0]?.trim();
  const isHttps = forwardedProto === "https" || req.nextUrl.protocol === "https:";
  const csp = buildContentSecurityPolicy(nonce, isHttps || !isLoopback);

  const requestHeaders = new Headers(req.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);

  const response = NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
  response.headers.set("Content-Security-Policy", csp);
  response.headers.set("X-Frame-Options", "DENY");
  return response;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon\\.ico|images/|videos/|\\.well-known/|robots\\.txt|sitemap\\.xml).*)",
  ],
};
