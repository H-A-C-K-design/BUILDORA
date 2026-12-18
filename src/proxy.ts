import { NextResponse, type NextRequest } from "next/server";

export function proxy(req: NextRequest) {
  const method = req.method.toUpperCase();
  if (method === "POST" || method === "PUT" || method === "PATCH" || method === "DELETE") {
    const origin = req.headers.get("origin");
    const expectedHost = req.headers.get("x-forwarded-host") || req.headers.get("host");
    if (origin && expectedHost) {
      try {
        const parsedOrigin = new URL(origin);
        if (parsedOrigin.host !== expectedHost) {
          return NextResponse.json(
            { error: "Cross-origin state-changing request rejected." },
            { status: 403 }
          );
        }
      } catch {
        return NextResponse.json({ error: "Invalid Origin header." }, { status: 403 });
      }
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*"],
};
