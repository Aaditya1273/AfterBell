// Builds src/data/coverage.json: every tokenized RWA on CoinGecko with its tokens, issuers and Solana mints.
// The wallet check uses it to map a held token (coingecko_coin_id) to its asset; the home page shows it.
// Usage: node --env-file=.env.local scripts/build-coverage.mjs   (needs COIN_GECKO_API_KEY; never printed)
import fs from "node:fs";

const KEY = (process.env.COIN_GECKO_API_KEY || process.env.COINGECKO_API_KEY || "").trim();
if (!KEY) throw new Error("Set COIN_GECKO_API_KEY");
const BASE = "https://pro-api.coingecko.com/api/v3";
const get = async (path) => {
  for (let i = 0; i < 4; i++) {
    const r = await fetch(BASE + path, { headers: { "x-cg-pro-api-key": KEY, accept: "application/json" } });
    if (r.ok) return r.json();
    if (r.status !== 429 && r.status < 500) throw new Error(`${r.status} ${path}`);
    await new Promise((s) => setTimeout(s, 1500 * (i + 1)));
  }
  throw new Error(`gave up ${path}`);
};

const markets = [];
for (let page = 1; page < 20; page++) {
  const rows = await get(`/rwas/markets?order=market_cap_desc&per_page=250&page=${page}`);
  markets.push(...rows.filter((r) => r.tokenized_market_data?.market_cap > 0));
  if (rows.length < 250) break;
}
console.log("tokenized RWAs:", markets.length);

const assets = [];
for (let i = 0; i < markets.length; i += 8) {
  const batch = await Promise.all(
    markets.slice(i, i + 8).map(async (m) => {
      const d = await get(`/rwas/${m.id}?tokens=true`).catch(() => null);
      return {
        rwaId: m.id,
        symbol: m.symbol.toUpperCase(),
        name: m.name,
        assetType: m.asset_type,
        marketCap: Math.round(m.tokenized_market_data.market_cap),
        tokens: (d?.tokens ?? []).map((t) => ({
          id: t.id,
          symbol: (t.symbol ?? "").toUpperCase(),
          issuer: t.issuer_details?.name ?? null,
          ...(t.platforms?.solana ? { solana: t.platforms.solana } : {}),
        })),
      };
    })
  );
  assets.push(...batch);
}

const tokens = assets.flatMap((a) => a.tokens);
const out = {
  asOf: new Date().toISOString().slice(0, 10),
  source: "CoinGecko /rwas/markets (tokenized market cap > 0) and /rwas/{id}?tokens=true",
  totals: {
    assets: assets.length,
    tokens: tokens.length,
    solanaTokens: tokens.filter((t) => t.solana).length,
    issuers: new Set(tokens.map((t) => t.issuer).filter(Boolean)).size,
  },
  assets,
};
fs.writeFileSync(new URL("../src/data/coverage.json", import.meta.url), JSON.stringify(out));
console.log(out.totals);
