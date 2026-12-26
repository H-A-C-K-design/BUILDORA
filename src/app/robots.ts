import type { MetadataRoute } from "next";
import { headers } from "next/headers";

export const dynamic = "force-dynamic";

export default async function robots(): Promise<MetadataRoute.Robots> {
  const hdrs = await headers();
  const host =
    hdrs.get("x-forwarded-host")?.split(",")[0]?.trim() ||
    hdrs.get("host")?.trim() ||
    "";
  const proto = hdrs.get("x-forwarded-proto")?.split(",")[0]?.trim() || "https";
  const siteUrl = host
    ? `${proto}://${host}`
    : (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://buildora-vbtg.onrender.com").replace(
        /\/+$/,
        ""
      );

  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/api/", "/dashboard/", "/register", "/recover", "/preview/"],
      },
    ],
    sitemap: `${siteUrl}/sitemap.xml`,
  };
}
