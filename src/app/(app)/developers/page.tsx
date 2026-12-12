import type { Metadata } from "next";
import { ENDPOINTS_USED } from "@/lib/endpoints";
import { TryVerify } from "@/components/developers/try-verify";

export const metadata: Metadata = {
  title: "API and MCP for agents",
  description: "JSON API, OpenAPI 3.1, llms.txt and an MCP server for the AfterBell pre-trade check on tokenized stocks. Every answer carries its CoinMarketCap receipt.",
  alternates: { canonical: "/developers" },
};

const RESPONSE = `{
  "query": "rwa-quote",
  "answer": "Average tokenized price of GOLD: $4,018.18 (aggregate across tracked tokens).",
  "value": 4018.181479970762,
  "source": "CoinMarketCap",
  "endpoint": "/v5/real-world-assets/quotes/latest",
  "params": { "rwa_id": "1", "convert": "USD", "skip_invalid": "true" },
  "field": "data.rwa_assets[0].average_tokenized_price",
  "identifier": { "type": "rwa_id", "value": "1" },
  "retrievedAt": "2026-09-29T18:02:41.000Z",
  "cmcTimestamp": "2026-09-29T18:02:39.000Z",
  "responseHash": "3f9a1c…",
  "creditCount": 1,
  "verificationStatus": "verified",
  "mode": "live"
}`;

const ROUTES = [
  ["GET /api/check?rwa_id=&side=&size=&region=", "AfterBell pre-trade check: verdict, evidence rows, receipts, issuer door"],
  ["GET /api/ledger[?rwa_id=]", "Reopen Ledger: closed-market token prices graded against the reopen"],
  ["GET /api/session", "US cash-session state and next open"],
  ["GET /api/doors[?issuer=&region=]", "Sourced issuer door registry (mint/redeem, legal form, eligibility)"],
  ["GET /api/evidence?endpoint=&params=&hash=", "The exact CMC response behind a receipt, to recompute its SHA-256"],
  ["GET /api/reference?symbol=", "Listed-share reference price and session opens (outside CMC)"],
  ["GET /api/verify?q=…", "Structured verification: rwa-identity, rwa-quote, fear-and-greed, altcoin-season, btc-dominance"],
  ["GET /api/receipt?rwa_id=&field=", "Receipt for one Passport value (or &crypto_id= for a token price)"],
  ["GET /api/rwa/map?q=", "Search: ticker or name → RWA identities"],
  ["GET /api/rwa/info?rwa_id=", "Normalized metadata"],
  ["GET /api/rwa/quotes?rwa_id=1,2&convert=", "Batched tokenized quotes"],
  ["GET /api/rwa/list?asset_type=", "Tracked RWAs by rank"],
  ["GET /api/rwa/issuers", "Issuers"],
  ["GET /api/rwa/issuer?issuer_id=", "One issuer with linked tokens"],
  ["GET /api/pulse?convert=", "Market context with receipts"],
];

export default function DevelopersPage() {
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-14 px-4 py-12 sm:px-6">
      <header>
        <p className="eyebrow">Developer</p>
        <h1 className="mt-2 display text-4xl sm:text-5xl">Evidence API</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">
          The receipts behind every PULSE number, as JSON. Agents and scripts can ask a narrow, structured question and get the
          value together with its source endpoint, timestamps, identifier, credit count and response hash. The API key stays on the server.
        </p>
      </header>

      <section className="flex flex-col gap-3">
        <p className="eyebrow">MCP server · for agents trading at 3 AM</p>
        <p className="text-sm text-muted-foreground">
          Tools: <code className="font-mono">pre_trade_check</code>, <code className="font-mono">market_session</code>, <code className="font-mono">door_status</code>,{" "}
          <code className="font-mono">reopen_grade</code>. A thin stdio client over this API, so the CMC key never reaches the agent.
        </p>
        <pre className="overflow-x-auto rounded-lg border bg-muted/40 p-3 font-mono text-[12px]">claude mcp add pulse -e PULSE_URL=https://pulse.zen-web.workers.dev -- node mcp/server.mjs</pre>
        <p className="text-sm text-muted-foreground">
          Machine-readable docs:{" "}
          <a href="/llms.txt" className="font-medium text-action hover:underline">llms.txt</a>,{" "}
          <a href="/llms-full.txt" className="font-medium text-action hover:underline">llms-full.txt</a> and{" "}
          <a href="/openapi.json" className="font-medium text-action hover:underline">OpenAPI 3.1</a>. All three are generated from one catalog, so they always agree.
        </p>
      </section>

      <section className="flex flex-col gap-4">
        <p className="eyebrow">Try it · live against this deployment</p>
        <TryVerify />
      </section>

      <section className="grid gap-8 lg:grid-cols-2 [&>*]:min-w-0">
        <div className="flex flex-col gap-3">
          <p className="eyebrow">Response shape</p>
          <pre className="overflow-x-auto rounded-2xl border bg-paper p-4 font-mono text-[11.5px] leading-relaxed">{RESPONSE}</pre>
          <p className="text-xs text-muted-foreground">Example shape. verificationStatus is &quot;demo&quot; when no CMC key is configured, and &quot;unavailable&quot; when CMC omits the field.</p>
        </div>
        <div className="flex flex-col gap-3">
          <p className="eyebrow">Routes</p>
          <div className="rows rounded-[var(--radius-panel)] border bg-paper p-2">
            {ROUTES.map(([r, d]) => (
              <div key={r} className="px-4 py-3">
                <code className="font-mono text-[12px]">{r}</code>
                <p className="mt-0.5 text-xs text-muted-foreground">{d}</p>
              </div>
            ))}
          </div>
          <p className="text-sm text-muted-foreground">
            Agent-ready: register <code className="font-mono text-xs">/api/verify</code> as an HTTP tool. PULSE does not proxy or replace
            CMC&apos;s own MCP server; it adds the provenance layer on top.
          </p>
        </div>
      </section>

      <section className="flex flex-col gap-3">
        <p className="eyebrow">CMC endpoints used</p>
        <div className="rows rounded-[var(--radius-panel)] border bg-paper p-2">
          {ENDPOINTS_USED.map((e) => (
            <div key={e.path} className="grid gap-1 px-4 py-3 sm:grid-cols-[18rem_10rem_1fr] [&>*]:min-w-0 [&>*]:break-words sm:items-center sm:gap-4">
              <code className="font-mono text-[12px]">{e.path}</code>
              <span className="text-sm font-medium">{e.name}</span>
              <span className="text-sm text-muted-foreground">{e.use}</span>
            </div>
          ))}
        </div>
        <p className="text-xs text-muted-foreground">
          /v5/real-world-assets/market-pairs/list is not used: it is Growth plan and above, and the core flow does not need it.
        </p>
      </section>
    </div>
  );
}
