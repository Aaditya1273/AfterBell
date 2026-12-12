import type { MetadataRoute } from "next";
import { SITE } from "@/lib/site";

/** Open to search engines and AI assistants alike: AfterBell wants to be read and cited. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/cron/"] }],
    sitemap: `${SITE.url}/sitemap.xml`,
    host: SITE.url,
  };
}
