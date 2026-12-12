import type { MetadataRoute } from "next";
import { listIssuers, listRwas } from "@/lib/api/rwa";
import { SITE } from "@/lib/site";

// Rendered per request: a build-time render here would bake in the static-only fallback.
export const dynamic = "force-dynamic";

/** Static pages, plus a Passport per top stock RWA and a page per issuer. Static-only if CoinGecko is unreachable. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const pages: MetadataRoute.Sitemap = [
    { url: `${SITE.url}/`, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE.url}/ledger`, lastModified: now, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE.url}/wallet`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE.url}/shield`, lastModified: now, changeFrequency: "weekly", priority: 0.9 },
    { url: `${SITE.url}/squeeze`, lastModified: now, changeFrequency: "hourly", priority: 0.9 },
    { url: `${SITE.url}/passport`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/developers`, lastModified: now, changeFrequency: "weekly", priority: 0.8 },
    { url: `${SITE.url}/pulse`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE.url}/assets`, lastModified: now, changeFrequency: "daily", priority: 0.6 },
    { url: `${SITE.url}/issuers`, lastModified: now, changeFrequency: "weekly", priority: 0.5 },
  ];
  const [rwas, issuers] = await Promise.all([
    listRwas({ currency: "usd", assetType: "stock", limit: 50 }).catch(() => null),
    listIssuers().catch(() => null),
  ]);
  for (const r of rwas?.rows ?? []) pages.push({ url: `${SITE.url}/passport/${r.rwaId}`, lastModified: now, changeFrequency: "hourly", priority: 0.7 });
  for (const i of issuers?.issuers ?? []) pages.push({ url: `${SITE.url}/issuers/${i.id}`, lastModified: now, changeFrequency: "weekly", priority: 0.4 });
  return pages;
}
