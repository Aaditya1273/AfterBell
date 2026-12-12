// Captures real CoinGecko responses for the endpoints AfterBell uses into evidence/live/.
// Usage: node --env-file=.env.local scripts/capture-evidence.mjs   (the key is sent only as a header, never written to disk)
import { mkdir, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const key = (process.env.COIN_GECKO_API_KEY || process.env.COINGECKO_API_KEY || "").trim();
if (!key) {
  console.error("Set COIN_GECKO_API_KEY first.");
  process.exit(1);
}
const BASE = process.env.COINGECKO_API_BASE_URL?.trim() || "https://pro-api.coingecko.com/api/v3";
const TSLAX_SOLANA = "XsDoVfqeBukxuZHWhdvWHBhgEHjGNst4MLodqsJHzoB";

const CALLS = [
  ["rwas-list", "/rwas/list", { asset_type: "etf" }],
  ["rwas-markets", "/rwas/markets", { asset_type: "stock", order: "market_cap_desc", per_page: "10", page: "1" }],
  ["rwa-tesla", "/rwas/tesla", { tokens: "true", tokenized_market_data: "true" }],
  ["rwas-issuers-list", "/rwas/issuers/list", {}],
  ["rwa-issuer-xstocks", "/rwas/issuers/xstocks-ecosystem", {}],
  ["coins-markets-tesla-tokens", "/coins/markets", { vs_currency: "usd", ids: "tesla-ondo-tokenized-stock,tesla-xstock", per_page: "250" }],
  ["coin-market-chart-tslax", "/coins/tesla-xstock/market_chart", { vs_currency: "usd", days: "14" }],
  ["solana-pools-tslax", `/onchain/networks/solana/tokens/${TSLAX_SOLANA}/pools`, { page: "1" }],
  ["global", "/global", {}],
];

const canonical = (v) =>
  v === null || typeof v !== "object"
    ? JSON.stringify(v)
    : Array.isArray(v)
      ? `[${v.map(canonical).join(",")}]`
      : `{${Object.keys(v).sort().filter((k) => v[k] !== undefined).map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;

await mkdir("evidence/live", { recursive: true });
for (const [name, path, params] of CALLS) {
  const qs = Object.keys(params).length ? `?${new URLSearchParams(params)}` : "";
  const res = await fetch(`${BASE}${path}${qs}`, { headers: { Accept: "application/json", "x-cg-pro-api-key": key } });
  const body = await res.json().catch(() => null);
  const out = {
    _note: "LIVE CoinGecko Pro API response captured by scripts/capture-evidence.mjs. API key omitted.",
    request: `GET ${path}${qs}`,
    httpStatus: res.status,
    capturedAt: new Date().toISOString(),
    sha256: body ? createHash("sha256").update(canonical(body)).digest("hex") : null,
    response: body,
  };
  await writeFile(`evidence/live/${name}.json`, JSON.stringify(out, null, 2));
  console.log(`${res.status} ${path} → evidence/live/${name}.json`);
  if (res.status !== 200) process.exitCode = 1;
}
