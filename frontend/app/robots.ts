import type { MetadataRoute } from "next";
import { shopSiteOrigin } from "@/api/server";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: ["/admin", "/profile", "/cart", "/favorites", "/api/"] },
    sitemap: `${shopSiteOrigin()}/sitemap.xml`,
  };
}
