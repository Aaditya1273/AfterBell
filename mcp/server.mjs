#!/usr/bin/env node
// AfterBell MCP server (stdio). Thin client over an AfterBell deployment's
// HTTP API, so the CoinGecko key stays on that server and never reaches the agent.
//
//   AFTERBELL_URL=https://afterbell.zen-web.workers.dev node mcp/server.mjs
//
// Claude Code: claude mcp add afterbell -- node /path/to/AfterBell/mcp/server.mjs
import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const BASE = (process.env.AFTERBELL_URL || "https://afterbell.zen-web.workers.dev").replace(/\/$/, "");

async function get(path, params = {}) {
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== "").map(([k, v]) => [k, String(v)]));
  const res = await fetch(`${BASE}${path}${q.size ? `?${q}` : ""}`, { signal: AbortSignal.timeout(30_000) });
  const body = await res.json().catch(() => ({ error: { title: `HTTP ${res.status}` } }));
  if (!res.ok) throw new Error(body?.error?.title ? `${body.error.title}${body.error.detail ? `: ${body.error.detail}` : ""}` : `HTTP ${res.status}`);
  return body;
}

const text = (obj) => ({ content: [{ type: "text", text: JSON.stringify(obj, null, 2) }] });
const fail = (e) => ({ isError: true, content: [{ type: "text", text: String(e?.message ?? e) }] });

async function resolveRwa({ rwa_id, symbol }) {
  if (rwa_id) return rwa_id;
  if (!symbol) throw new Error("Pass rwa_id or symbol");
  const { results } = await get("/api/rwa/map", { q: symbol });
  const hit = results.find((r) => r.symbol.toUpperCase() === symbol.toUpperCase()) ?? results[0];
  if (!hit) throw new Error(`No RWA found for ${symbol}`);
  return hit.rwaId;
}

const server = new McpServer({ name: "afterbell", version: "2.0.0" });
const asset = { rwa_id: z.string().regex(/^[a-z0-9-]{1,100}$/).optional().describe("CoinGecko RWA ID, e.g. tesla"), symbol: z.string().max(15).optional().describe("Ticker, e.g. TSLA") };

server.registerTool(
  "pre_trade_check",
  {
    title: "AfterBell pre-trade check",
    description:
      "Before buying or selling a tokenized stock: is this token's price real right now (US market session, listed-share reference), can the order fill at this size (depth of the deepest Solana pools that pay cash; Pool Guard flags meme-paired and off-price pools), is a sibling wrapper better, and what does the token legally represent. Returns a verdict (FAIR_NOW, WAIT_FOR_THE_BELL, SWITCH_WRAPPER, CANT_EXIT_AT_SIZE, NOT_WHAT_THE_NAME_SAYS, OFF_FAIR_NOW, NO_PRICE) with evidence rows and data receipts. A price check, not advice.",
    inputSchema: {
      ...asset,
      side: z.enum(["buy", "sell"]).default("buy"),
      size_usd: z.number().positive().max(10_000_000).default(1000),
      coin_id: z.string().regex(/^[a-z0-9-]{1,100}$/).optional().describe("Specific token by CoinGecko coin ID, e.g. tesla-xstock; default is the largest priced one"),
      region: z.enum(["US", "CA", "UK", "EU", "CH", "AU", "SG", "OTHER"]).optional().describe("Holder's region, for the issuer door check"),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (a) => {
    try {
      const rwa_id = await resolveRwa(a);
      return text(await get("/api/check", { rwa_id, side: a.side, size: a.size_usd, coin_id: a.coin_id, region: a.region }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  "wallet_check",
  {
    title: "Check a Solana wallet's tokenized stocks",
    description:
      "Every tokenized stock, ETF or metal a Solana wallet holds (CoinGecko onchain wallet balances), matched to the asset it tracks, with the AfterBell sell check on the largest positions at their full size: can this position be sold right now, and at what premium to the share. Read-only; nothing is signed.",
    inputSchema: { address: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).describe("Solana wallet address (base58)") },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (a) => {
    try {
      return text(await get("/api/wallet", { address: a.address }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  "liquidation_shield",
  {
    title: "Liquidation Shield",
    description:
      "Would a loan backed by tokenized stocks survive the next US market closure? Pass a Solana address to read its Kamino xStocks loans, or coin_id + collateral_usd + debt_usd (+ liq_ltv) for a what-if. Returns per loan: buffer (how far the stock collateral can fall before liquidation), liquidation price per position, the past closures (90 days) that would have liquidated it, and the repayment that survives the worst one with a 1.5× margin. Read-only.",
    inputSchema: {
      address: z.string().regex(/^[1-9A-HJ-NP-Za-km-z]{32,44}$/).optional().describe("Solana wallet address (base58)"),
      coin_id: z.string().regex(/^[a-z0-9-]{1,100}$/).optional().describe("What-if collateral token, e.g. tesla-xstock"),
      collateral_usd: z.number().positive().max(1e9).optional(),
      debt_usd: z.number().min(0).max(1e9).optional(),
      liq_ltv: z.number().gt(0).lt(1).optional().describe("Liquidation LTV as a fraction, default 0.75"),
    },
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (a) => {
    try {
      if (a.address) return text(await get("/api/shield", { address: a.address }));
      if (!a.coin_id || a.collateral_usd == null || a.debt_usd == null) throw new Error("Pass address, or coin_id with collateral_usd and debt_usd");
      return text(await get("/api/shield", { coin_id: a.coin_id, collateral: a.collateral_usd, debt: a.debt_usd, liq_ltv: a.liq_ltv }));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  "squeeze_watch",
  {
    title: "Squeeze Watch",
    description:
      "Solana pools that pair a meme coin with a tokenized stock, each held to CoinGecko's price for that stock token and flagged: meme_pair, lookalike, fresh, thin, off_price, churn, pumped. Use before routing a tokenized-stock trade through anything but a USDC/SOL pool, or to spot a weekend squeeze.",
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async () => {
    try {
      return text(await get("/api/squeeze"));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  "market_session",
  {
    title: "Is the door open?",
    description: "US cash-market session right now (regular, pre, after, overnight, weekend, holiday), with the next open and last close. Tokenized stock prices are only validated while the regular session is open.",
    annotations: { readOnlyHint: true },
  },
  async () => {
    try {
      return text(await get("/api/session"));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  "door_status",
  {
    title: "Issuer door",
    description: "How a tokenized stock issuer lets holders mint/redeem, what the token legally is (SEC custodial vs synthetic), shareholder rights, minimums and who is excluded. Sourced to issuer documents and dated. Omit issuer to list all.",
    inputSchema: { issuer: z.string().max(60).optional().describe("e.g. Ondo, xStocks, Backed, Robinhood, Dinari"), region: z.enum(["US", "CA", "UK", "EU", "CH", "AU", "SG", "OTHER"]).optional() },
    annotations: { readOnlyHint: true },
  },
  async (a) => {
    try {
      return text(await get("/api/doors", a));
    } catch (e) {
      return fail(e);
    }
  }
);

server.registerTool(
  "reopen_grade",
  {
    title: "Reopen Ledger",
    description:
      "How well each token of an asset predicted the US reopen over the last 90 days: every closed-market window graded against the next session open (median premium in bps, miss, and how often the token beat the last close). Omit the asset for the headline basket across top stock RWAs.",
    inputSchema: asset,
    annotations: { readOnlyHint: true, openWorldHint: true },
  },
  async (a) => {
    try {
      return text(a.rwa_id || a.symbol ? await get("/api/ledger", { rwa_id: await resolveRwa(a) }) : await get("/api/ledger"));
    } catch (e) {
      return fail(e);
    }
  }
);

await server.connect(new StdioServerTransport());
