> **Archive.** This is the Round 1 README (PULSE as submitted in October 2026). The current project, AfterBell, is described in the [main README](../README.md).

<div align="center">

<img src="../public/brand/pulse-banner.png" alt="PULSE — What exactly are you buying?" width="100%" />

# PULSE

### The verification layer for tokenized markets.

**Every asset explained. Every number comes with a receipt.**

[![Built on CoinMarketCap API](https://img.shields.io/badge/Built%20on-CoinMarketCap%20API-2e7d55?style=for-the-badge)](https://coinmarketcap.com/api/real-world-assets-api/)
[![Track](https://img.shields.io/badge/Track-Real%20World%20Assets-1b211d?style=for-the-badge)](#)
[![#BuildwithCMC](https://img.shields.io/badge/%23-BuildwithCMC-1b211d?style=for-the-badge)](#)

![Next.js](https://img.shields.io/badge/Next.js-16-000?logo=nextdotjs)
![React](https://img.shields.io/badge/React-19-149eca?logo=react)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Tests](https://img.shields.io/badge/tests-64%20passing-2e7d55)
![CMC endpoints](https://img.shields.io/badge/CMC%20endpoints-12-2e7d55)
![License](https://img.shields.io/badge/license-MIT-lightgrey)

[**Problem**](#-the-problem) · [**Solution**](#-the-solution) · [**Why it's different**](#-why-pulse-is-different) · [**Impact**](#-impact) · [**Architecture**](#-architecture) · [**Workflows**](#-workflows) · [**Proof**](#-proof-its-all-real) · [**Run it**](#-run-it-locally) · [**Whitepaper**](whitepaper/pulse-whitepaper.pdf)

</div>

---

## 🔔 New in Round 2: AfterBell

PULSE entered Round 1 ([build #49280](https://dorahacks.io/build/49280)) as an identity-and-receipts layer. For Round 2 it answers the question that actually costs people money: **"I want to buy or sell $X of this tokenized stock *now*. Is the price real, and can I get out?"** Everything below was built after Round 1, on new CMC integrations.

| New | What it does | CMC data |
|---|---|---|
| **Session clock** | Knows whether the US cash market (the "door") is open: regular, pre, after-hours, overnight, weekend, holiday | — |
| **AfterBell pre-trade check** | One verdict for this token, this size, right now: `FAIR_NOW`, `WAIT_FOR_THE_BELL`, `SWITCH_WRAPPER`, `CANT_EXIT_AT_SIZE`, `NOT_WHAT_THE_NAME_SAYS`, `OFF_FAIR_NOW`, `NO_PRICE`, each with evidence rows and receipts | RWA quotes, `/v2/cryptocurrency/info` contracts, **new:** `/v1/dex/token/pools` (keyless) |
| **Reopen Ledger** (`/ledger`) | Grades every closed-market token price of the last 90 days against where the share actually reopened, per token and per issuer, and headlines the median weekend premium | **New:** `/v2/cryptocurrency/ohlcv/historical` |
| **Issuer door registry** | What you legally hold (SEC custodial vs synthetic), how you mint/redeem, minimums, who is excluded, for your region. Dated and sourced to issuer documents; unknowns stay "not stated" | — |
| **Verifiable receipts** | `/api/evidence` serves the exact CMC response a receipt hashed, so anyone can recompute the SHA-256; receipt times now come from the response `Date` header, not the cache read | All |
| **Weekly rhythm** (`/pulse`) | Weekend Tax board, Sunday Bell Call graded at Monday's open (streak = weeks called), and a net "patience saved" counter. No trade button, no points for trading | OHLCV history |
| **MCP server** | `pre_trade_check`, `market_session`, `door_status`, `reopen_grade` for agents (`npm run mcp`) | via the API |
| **CI** | Lint, 64 tests and build on every push; a weekly live check of every CMC endpoint when a `CMC_API_KEY` secret is set | All |

<table>
<tr>
<td width="50%"><img src="screenshots/landing.jpg" alt="Landing: a live AfterBell verdict for TSLAx as the hero" /><br/><sub><b>Landing.</b> The hero is a live check, rendered from real data on every visit.</sub></td>
<td width="50%"><img src="screenshots/bell-gap.jpg" alt="The bell gap: the share freezes at the close, the token keeps trading, the reopen grades it" /><br/><sub><b>The bell gap.</b> Scroll through the latest US market closure, hour by hour, graded at the reopen.</sub></td>
</tr>
<tr>
<td width="50%"><img src="screenshots/afterbell.jpg" alt="AfterBell pre-trade check on the Tesla Passport" /><br/><sub><b>AfterBell.</b> One verdict, the evidence rows, numbered receipts and the issuer's door.</sub></td>
<td width="50%"><img src="screenshots/ledger.jpg" alt="Reopen Ledger headline and issuer ranking" /><br/><sub><b>Reopen Ledger.</b> 160 closed-market windows on 12 tokens, graded against the next open.</sub></td>
</tr>
</table>

**Outside CMC, said plainly:** CMC has no quote for the listed share, so the reference price and the reopen open come from Yahoo Finance's public chart API. They are labelled *Outside CMC* and never marked verified. See [COMPARISON.md](../COMPARISON.md) for how this differs from other RWA entries, and [FEEDBACK.md §9](../FEEDBACK.md#9-round-2-afterbell-29-nov-2026) for what the API made hard.

---

## 👋 Introduction

Tokenized stocks, gold, treasuries and funds are moving on-chain fast. But a ticker is not an instrument. When you search **TSLA** today, you aren't looking at one thing. You're looking at a dozen look-alike tokens, minted by different companies, living on different chains, priced by sources nobody shows you.

**PULSE answers one question before you act: _what exactly are you buying?_**

It resolves any ticker or name to a stable CoinMarketCap identity (`rwa_id`), shows every token, issuer and chain behind that asset on one page (the **RWA Passport**), and attaches a **data receipt** to every important number: the exact CMC endpoint and field it came from, when CMC updated it, when PULSE fetched it, what it cost, and a SHA-256 fingerprint of the response.

> **No number without a source. No missing number dressed up as a real one.**

<div align="center">
<img src="screenshots/landing.jpg" alt="PULSE landing page with a live Tesla Passport preview" width="92%" />
<br/><sub>The landing page answers the question immediately: one asset, its RWA ID, its verified price and every token behind it, all from live CoinMarketCap data.</sub>
</div>

---

## 🔥 The problem

**One ticker. Nine different tokens.** These are real CoinMarketCap figures, not an illustration:

| | |
|---|---|
| Tokenized real-world assets tracked by CoinMarketCap | **7,942** |
| Issuers minting them | **25** |
| Distinct tokens that trade as **Tesla** | **9**, from **8** issuers on **13** chains |
| Tesla tokens CoinMarketCap returns with **no price at all** | **1** (`TSLA.D` → `price: null`) |

```mermaid
flowchart LR
    T(["TSLA ?"]):::q
    T --> A[TSLAX] & B[TSLA.D]:::bad & C[TSLAon] & D[rTSLA] & E[TSLAB] & F[WTSLAX] & G[TSLA ×3]
    A --> I1[Backed Assets] & K1[Solana +6 chains]
    B --> I2[Dinari Assets] & X["price: null"]:::bad
    C --> I3[Ondo Assets] & K3[Ethereum +3]
    D --> I4[Reality] & K4[Arbitrum]
    E --> I5[bStocks] & K5[BNB +1]
    F --> I1
    G --> I6[Robinhood · Hyperliquid · NA]
    classDef q fill:#c2412d,color:#fff,stroke:#c2412d;
    classDef bad fill:#fde8e4,color:#c2412d,stroke:#c2412d;
```

Three failures follow, and they hit everyone, not just crypto natives:

1. **No identity.** Nothing tells you which company, issuer or chain a token really points to. Look-alike names make the wrong pick easy.
2. **No issuer clarity.** The same asset is minted by many companies with different structures. The ticker hides who you are trusting.
3. **No proof behind the numbers.** Prices show up with no source and no timestamp. Some tokens have no price at all, and interfaces that show `$0.00` or quietly drop them are telling you something false.

**The result:** people buy the wrong instrument, or trust a number nobody can verify.

---

## 💊 The solution

**PULSE is the painkiller:** an identity and verification layer built on CoinMarketCap's RWA API.

```mermaid
flowchart LR
    S["🔎 Search<br/><sub>any ticker or name</sub>"] --> I["🪪 Identify<br/><sub>one stable rwa_id</sub>"] --> E["🧭 Explain<br/><sub>issuers · tokens · chains</sub>"] --> V["🧾 Verify<br/><sub>a receipt for every number</sub>"]
    style V fill:#2e7d55,color:#fff,stroke:#2e7d55
```

| Feature | What it gives you |
|---|---|
| **RWA Passport** | The underlying asset, its stable RWA ID, rank, company facts, the tokenized aggregate price, and every token mapped to its issuer and chains. |
| **Truth Receipt** | Tap any number to see its endpoint, JSON field path, CMC timestamp vs retrieval time, credit cost, SHA-256 response fingerprint and a reproducible `curl`. |
| **⌘K resolve** | A command palette that resolves any ticker or name through CMC's RWA ID Map (0 credits) and opens its Passport. |
| **Explain this asset** | A plain-English summary built only from the fields CMC returned. No LLM guessing, no buy/sell language. |
| **Daily Pulse** | A 60-second briefing: Fear & Greed, Altcoin Season, global market, and the RWAs you saved, each number with its receipt. |
| **Evidence API** | The same receipts as JSON at `/api/verify`, so scripts and AI agents can verify an answer instead of just repeating it. |

<table>
<tr>
<td width="50%"><img src="screenshots/search.jpg" alt="Command palette resolving TSLA to RWA #14" /><br/><sub><b>Search.</b> ⌘K → "TSLA" → resolved by <code>/v5/real-world-assets/map</code> to RWA #14.</sub></td>
<td width="50%"><img src="screenshots/passport.jpg" alt="Tesla RWA Passport" /><br/><sub><b>RWA Passport.</b> Stable identity, verified aggregate price, company facts from CMC.</sub></td>
</tr>
<tr>
<td width="50%"><img src="screenshots/identity.jpg" alt="Identity map of issuers, tokens and chains" /><br/><sub><b>Identity map.</b> Underlying asset → RWA ID → each issuer and its tokens → chains.</sub></td>
<td width="50%"><img src="screenshots/receipt.jpg" alt="Truth Receipt drawer" /><br/><sub><b>Truth Receipt.</b> Endpoint, field, timestamps, credits, SHA-256, "Verified from CMC response".</sub></td>
</tr>
<tr>
<td width="50%"><img src="screenshots/pulse.jpg" alt="Daily Pulse briefing" /><br/><sub><b>Daily Pulse.</b> Market sentiment and regime with receipts, plus your saved RWAs.</sub></td>
<td width="50%"><img src="screenshots/evidence-api.jpg" alt="Evidence API live response" /><br/><sub><b>Evidence API.</b> <code>/api/verify</code> run live: answer + full receipt as JSON.</sub></td>
</tr>
</table>

---

## ✨ Why PULSE is different

**Not another price tracker.**

| Capability | Typical tracker | **PULSE** |
|---|:---:|:---:|
| Shows a price | ✅ | ✅ |
| Resolves a ticker to one stable RWA identity | — | ✅ |
| Maps every token → issuer → chain on one page | — | ✅ |
| Tells you where **each** number came from (endpoint + field) | — | ✅ |
| Separates CMC's timestamp from retrieval time | — | ✅ |
| Response fingerprint + reproducible call | — | ✅ |
| Never fabricates a missing value; demo data can never show as verified | — | ✅ |
| Same evidence as JSON for AI agents | — | ✅ |

**Design rules PULSE never breaks:**

- **Identity before price.** Every page and URL is keyed by `rwa_id` (`/passport/14`), never by an ambiguous ticker.
- **Provenance on every key value.** Receipts are derived from response metadata, not written by hand, so a number cannot carry a receipt for a response it didn't come from.
- **Absent stays absent.** A field CMC omits renders as "not in CMC data". Nothing is interpolated or defaulted to zero.
- **Honest modes.** Without an API key, pages show clearly labelled **DEMO DATA**, and receipts read `demo`, never `verified`.
- **Grounded language.** No buy/sell signals, no risk scores, no "cheapest venue" claims. PULSE explains and verifies; it does not advise.

---

## 🌍 Impact

> **Not another dashboard. A painkiller for the biggest confusion in tokenized assets.**

| Who | Before PULSE | With PULSE |
|---|---|---|
| **Everyday investors** | Pick between look-alike tickers and hope. | See the real asset, the issuer and the chain *before* clicking buy. |
| **Builders & AI agents** | Scrape prices with no provenance; agents restate numbers they can't check. | One API call returns the answer plus endpoint, timestamps and a response hash. |
| **Analysts & researchers** | Manually cross-reference explorers, issuer sites and price feeds. | One Passport per asset, every value traceable to a CMC response. |
| **Tokenized markets** | Trust erodes when nobody can say what a token represents. | A transparent identity layer on top of CoinMarketCap's RWA data, open to everyone. |

### How it fits into daily life

- **Before you buy:** search the ticker your app showed you. Confirm it's the asset you think it is, see who issued that specific token, and check which chain it lives on.
- **When a price looks off:** open its receipt and see exactly when CMC last updated it, and whether it's an aggregate across tokens or a single token's price.
- **Your morning check:** Daily Pulse gives market sentiment, the market regime and your saved RWAs in about a minute.
- **In your tools:** point a script, a bot or an AI agent at `/api/verify` and get verifiable answers instead of guesses.

---

## 🏗 Architecture

```mermaid
flowchart TB
    subgraph Client["🖥 Browser (untrusted for secrets)"]
        U[User] --> UI["Landing · ⌘K · Passport · Daily Pulse"]
        AG["🤖 Scripts & AI agents"]
    end

    subgraph Server["🔒 PULSE server (Next.js 16) — the API key never leaves this box"]
        R["API routes<br/>/api/rwa/* · /api/pulse · /api/receipt · /api/verify"]
        L["RWA identity layer<br/>search → passport composition"]
        N["Normalizers<br/>raw CMC → stable types · absent ⇒ null"]
        RC["Receipts<br/>canonical JSON → SHA-256 · timestamps · credits"]
        C["CMC client (server-only)<br/>7s timeout · 2 attempts · backoff · 429 · error_code"]
        R --> L --> C
        C --> N --> RC --> R
    end

    subgraph CMC["☁ CoinMarketCap Pro API"]
        M["/v5/real-world-assets/map"]
        IN["/v5/real-world-assets/info"]
        Q["/v5/real-world-assets/quotes/latest"]
        LS["/v5/real-world-assets/assets/list"]
        IL["/v5/real-world-assets/issuers/list"]
        IS["/v5/real-world-assets/issuers"]
        CI["/v2/cryptocurrency/info"]
        GM["/v1/global-metrics/quotes/latest"]
        FG["/v3/fear-and-greed/latest"]
        AS["/v1/altcoin-season-index/latest"]
    end

    UI -->|HTTPS| R
    AG -->|GET /api/verify| R
    C -->|X-CMC_PRO_API_KEY| CMC

    style Server fill:#eef6f1,stroke:#2e7d55
    style CMC fill:#f7f7f5,stroke:#1b211d
```

**Key properties**

- **Bounded cost:** a Passport costs **at most 4 CMC calls**, however many tokens the asset has. Issuers come straight from `tokens[].issuer_id`, so there's no per-issuer fan-out. Identity resolution through the RWA ID Map costs **0 credits**.
- **Cache aligned to CMC's update frequency:** quotes 60s · metadata and issuers 15 min · crypto metadata 24h · map 5 min (exact) / 1h (name index).
- **Fails independently:** each data source degrades on its own into a clear "unavailable" state; Daily Pulse streams its first byte in ~0.1s even when CMC is unreachable.

---

## 🔁 Workflows

### 1 · Search → RWA Passport

```mermaid
sequenceDiagram
    autonumber
    actor U as User
    participant UI as PULSE UI
    participant API as /api/rwa/map
    participant L as Identity layer
    participant CMC as CoinMarketCap

    U->>UI: ⌘K "TSLA"
    UI->>API: GET ?q=TSLA
    API->>CMC: /v5/real-world-assets/map?symbol=TSLA (0 credits)
    CMC-->>API: rwa_id 14 · Tesla, Inc. · stock · rank 12
    API-->>UI: ranked results (exact › prefix › name)
    U->>UI: open RWA #14
    UI->>L: getPassport(14)
    par in parallel
        L->>CMC: /v5/real-world-assets/info?rwa_id=14
    and
        L->>CMC: /v5/real-world-assets/quotes/latest?rwa_id=14
    end
    CMC-->>L: metadata · aggregate · 9 tokens with issuer_id
    par in parallel
        L->>CMC: /v2/cryptocurrency/info?id=… (one batched call)
    and
        L->>CMC: /v5/real-world-assets/issuers/list (cached 15 min)
    end
    L-->>UI: Passport: identity · aggregate · tokens → issuers → chains · receipts
```

### 2 · Every number → its receipt

```mermaid
flowchart LR
    R["CMC response"] --> H["canonical JSON<br/>(keys sorted)"] --> S["SHA-256<br/>fingerprint"]
    R --> F["field path<br/>data.rwa_assets[0].quotes[0]…"]
    R --> T["status.timestamp /<br/>last_updated"]
    R --> K["status.credit_count"]
    S & F & T & K --> RC{{"🧾 Receipt"}}
    RC --> V{"value?"}
    V -->|null| UA["unavailable"]
    V -->|demo mode| DM["demo"]
    V -->|live value| OK["✅ verified"]
    style OK fill:#2e7d55,color:#fff
    style UA fill:#f3f3f0
    style DM fill:#fff4dc
```

### 3 · AI agent verification (Evidence API)

```mermaid
sequenceDiagram
    autonumber
    participant A as AI agent / script
    participant V as /api/verify
    participant P as PULSE evidence layer
    participant CMC as CoinMarketCap

    A->>V: GET ?q=rwa-quote&symbol=GOLD
    V->>P: resolve symbol → rwa_id → passport
    P->>CMC: map · quotes (cached per CMC frequency)
    CMC-->>P: live response
    P-->>V: value + receipt
    V-->>A: { answer, value, endpoint, field, cmcTimestamp,<br/>retrievedAt, responseHash, creditCount, verificationStatus }
    Note over A: The agent can now cite and check the answer,<br/>not just restate it.
```

### 4 · Daily Pulse: independent, never blank

```mermaid
flowchart LR
    P["Daily Pulse"] --> FG["Fear & Greed<br/>/v3 · keyless fallback"]
    P --> AS["Altcoin Season<br/>/v1 · keyless fallback"]
    P --> GM["Global metrics<br/>/v1 · key required"]
    P --> SV["Saved RWAs<br/>one batched quotes call"]
    FG & AS & GM & SV --> OUT{"each resolves<br/>independently"}
    OUT -->|ok| RCPT["number + receipt"]
    OUT -->|fails| NA["explicit 'unavailable'"]
```

---

## 🧪 Proof: it's all real

Every endpoint PULSE depends on was called live against the CoinMarketCap Pro API. Raw responses, each with its SHA-256, are in [`evidence/live/`](../evidence/live/). No API key appears in any file.

| Endpoint | HTTP | Credits | CMC `elapsed` |
|---|:---:|:---:|:---:|
| `/v5/real-world-assets/map` | ✅ 200 | 0 | 1 ms |
| `/v5/real-world-assets/info` | ✅ 200 | 1 | 3 ms |
| `/v5/real-world-assets/quotes/latest` | ✅ 200 | 1 | 5 ms |
| `/v5/real-world-assets/assets/list` | ✅ 200 | 1 | 10 ms |
| `/v5/real-world-assets/issuers/list` | ✅ 200 | 1 | 3 ms |
| `/v5/real-world-assets/issuers` | ✅ 200 | 1 | 4 ms |
| `/v2/cryptocurrency/info` | ✅ 200 | 1 | 11 ms |
| `/v1/global-metrics/quotes/latest` | ✅ 200 | 1 | 11 ms |
| `/v3/fear-and-greed/latest` | ✅ 200 | 1 | 2 ms |
| `/v1/altcoin-season-index/latest` | ✅ 200 | 1 | 4 ms |
| **Total** | **10 / 10** | **9** | |

<sub>Captured September 30, 2026 with <code>npm run evidence</code>. <code>elapsed</code> is CMC-reported server time. <code>/v5/real-world-assets/market-pairs/list</code> is intentionally not used (Growth plan and above), and the core flow doesn't need it.</sub>

**Quality gates:** 31 unit tests (normalization of documented *and* live response shapes, `rwa_id` ranking, receipts, deterministic hashing, formatting, null handling) · ESLint + `tsc --noEmit` clean · production build passing.

**What testing against the live API taught us** (full write-up in [FEEDBACK.md](../FEEDBACK.md) and the [whitepaper](whitepaper/pulse-whitepaper.pdf)):

- Converted aggregates arrive in a `quotes[]` array; flat fields stay USD, and token prices are always USD. PULSE labels the currency it actually received.
- Live tokens carry `issuer_id`/`issuer_name`. That let us delete a per-issuer fan-out and bound a Passport at 4 calls.
- `tradfi_markets[]` items have venue + link but no price, so PULSE never invents one.
- `status.error_code` is `"0"` (string) on some endpoints and `0` (number) on others; an unknown `rwa_id` returns HTTP 400, not 404.

---

## 🚀 Run it locally

```bash
git clone https://github.com/notwen123/PULSE.git
cd PULSE
npm install
cp .env.example .env.local     # add your CMC_API_KEY
npm run dev                    # http://localhost:3000
```

| Command | What it does |
|---|---|
| `npm run dev` | Development server |
| `npm test` | 31 unit tests (Vitest) |
| `npm run lint` | ESLint + TypeScript |
| `npm run build` | Production build |
| `npm run evidence` | Capture live CMC responses into `evidence/live/` (needs `CMC_API_KEY`) |

### Environment variables

| Variable | Required | Notes |
|---|---|---|
| `CMC_API_KEY` | For live data | CoinMarketCap Pro API key. **Server-side only**, sent as `X-CMC_PRO_API_KEY`. Never prefix with `NEXT_PUBLIC_`. |
| `CMC_API_BASE_URL` | No | Defaults to `https://pro-api.coinmarketcap.com`. |

Without a key, PULSE still runs: RWA pages show labelled demo data, and Fear & Greed / Altcoin Season load live through CMC's keyless public API.

### Deploy to Cloudflare Workers

Live at **https://pulse.zen-web.workers.dev**. PULSE runs on Workers through the [OpenNext Cloudflare adapter](https://opennext.js.org/cloudflare); Next's fetch cache lives in Workers KV behind the regional Cache API, so CMC credits are spent per revalidate window, not per request.

1. `npx wrangler login`
2. `npx wrangler kv namespace create NEXT_INC_CACHE_KV` and put the id in `wrangler.jsonc` (already set for the live deployment).
3. `npx wrangler secret put CMC_API_KEY`
4. `npm run deploy` (`npm run preview` runs the same worker locally in workerd).

---

## 🩺 Operations: how the data stays fresh

PULSE follows a precompute-and-serve pattern, so no visitor ever waits on a cold rebuild or sees an unlabelled stale number.

| Data | How it's produced | Freshness target |
|---|---|---|
| AfterBell check, Passport, token prices | Live per request, CMC responses cached for their documented update windows (60 s quotes, 15 min metadata) | Minutes; every receipt shows CMC's timestamp and when PULSE fetched it |
| Reopen Ledger, bell-gap chart | Snapshots in Workers KV, rebuilt by a Cloudflare Cron Trigger at 14:45 UTC each weekday, right after the US open makes the last closure gradable (`worker.ts`, `/api/cron/refresh`) | Built after the most recent scheduled run (`src/lib/freshness.ts`) |

- **Last known good:** readers always get the latest snapshot with its build time ("Updated 3 hours ago"). If a scheduled run fails, the next reader triggers a background rebuild; an upstream outage means older, labelled data, never an error page.
- **Health:** `GET /api/health` returns 200 only when every snapshot meets its target (503 otherwise).
- **Monitoring:** `.github/workflows/health.yml` checks it 45 minutes after each refresh and every 6 hours; a failure emails the repo owner.
- **Budget:** one cron (of 5 on the Workers free plan); each job runs in its own invocation (own 50-subrequest budget). About 80 CMC credits per weekday.

---

## 🎬 Demo flow (90 seconds)

1. Open **`/`** and see the live Tesla Passport preview: RWA #14, the verified price, all 9 tokens.
2. Press **⌘K**, type **TSLA**, and watch it resolve via the RWA ID Map to **RWA #14**.
3. On the **Passport**, scroll to **Identity**: Tesla → RWA #14 → 8 issuers → 9 tokens → 13 chains.
4. Click the **average tokenized price** to open the **Truth Receipt**: endpoint, field, timestamps, credits, SHA-256.
5. Open **Daily Pulse** for live sentiment and regime, each with a receipt.
6. Open **Developer** and run `rwa-quote` for GOLD against the live **Evidence API**.

---

## 🧭 Evidence API

```bash
curl 'http://localhost:3000/api/verify?q=rwa-quote&symbol=GOLD'
```

```json
{
  "query": "rwa-quote",
  "answer": "Average tokenized price of GOLD: $4,156.57 (aggregate across tracked tokens).",
  "value": 4156.572288375992,
  "source": "CoinMarketCap",
  "endpoint": "/v5/real-world-assets/quotes/latest",
  "params": { "rwa_id": "1" },
  "field": "data.rwa_assets[0].quotes[0].average_tokenized_price",
  "identifier": { "type": "rwa_id", "value": "1" },
  "retrievedAt": "2026-09-30T19:14:35.720Z",
  "cmcTimestamp": "2026-09-30T19:12:59.000Z",
  "responseHash": "<SHA-256 of the canonical CMC response>",
  "creditCount": 1,
  "verificationStatus": "verified",
  "mode": "live"
}
```

<sub>Values from the live capture in <code>evidence/live/rwa-quotes-latest.json</code>.</sub>

Queries: `rwa-identity` · `rwa-quote` (by `symbol` or `rwa_id`, optional `convert`) · `fear-and-greed` · `altcoin-season` · `btc-dominance`. PULSE doesn't proxy or replace CMC's MCP server; it adds a provenance layer any agent can call as a plain HTTP tool.

---

## 🧱 Tech stack & structure

**Next.js 16 · React 19 · TypeScript (strict) · Tailwind CSS v4 · Radix primitives · Motion · Vitest**. 4,903 lines of TypeScript.

```text
src/
├─ app/
│  ├─ (marketing)/         landing page
│  ├─ (app)/               Explore · Passport · All RWAs · Issuers · Daily Pulse · Saved · Developer
│  └─ api/                 rwa/{map,info,quotes,list,issuers,issuer,passport} · pulse · receipt · verify
├─ lib/
│  ├─ api/cmc.ts           the only CMC client (server-only, retries, error taxonomy)
│  ├─ api/rwa.ts           identity layer: search + passport composition
│  ├─ api/normalizers.ts   raw CMC → stable types (pure, unit-tested)
│  ├─ receipt.ts           canonical JSON → SHA-256 receipts
│  └─ api/verify.ts        Evidence API
├─ components/             passport, receipt, search palette, landing
tests/                     normalizers · receipts/hashing · formatting/explain
evidence/live/             real CMC responses with SHA-256
docs/whitepaper/           PULSE whitepaper (LaTeX + PDF)
```

---

## 📚 Documentation

| Document | What's inside |
|---|---|
| [**Whitepaper (PDF)**](whitepaper/pulse-whitepaper.pdf) | Design goals, resolution & evidence calculus, architecture, live evaluation, limitations |
| [ENDPOINTS_USED.md](../ENDPOINTS_USED.md) | Every CMC endpoint: purpose, where it's used, plan/credits, fields read, caching |
| [FEEDBACK.md](../FEEDBACK.md) | Honest API feedback: what was easy, what diverged from the docs, what would help developers |
| [evidence/live/](../evidence/live/) | Raw live CMC responses with capture time and SHA-256 |

---

## 🔐 Security

- The CMC key lives only in `src/lib/api/cmc.ts`, which imports `server-only`; the build fails if client code imports it.
- The key is never logged, never returned by any route, never written into receipts or evidence files.
- `.env*.local` is git-ignored; `.env.example` holds no values.
- Route handlers validate `rwa_id`, `issuer_id`, query length, `asset_type` and `convert` before calling CMC.

## ⚖️ Responsible use

PULSE explains CMC-sourced data. It gives no investment advice, no buy/sell signals and no risk scores. A response fingerprint proves which payload a number came from; it does not prove the market value is correct, and the interface says so.

## 📄 License & attribution

MIT, see [LICENSE](../LICENSE). This repository began as an open-source MIT-licensed Next.js dashboard scaffold; its CoinGecko data layer and pages were replaced by the CMC RWA product described here. Market data © CoinMarketCap.

<div align="center">
<br/>
<img src="../public/brand/pulse-logo-light.png" alt="PULSE" width="360" />
<br/>
<b>Every asset explained. Every number comes with a receipt.</b>
<br/><sub>Built for the <b>Build with CMC: API Hackathon</b> · #BuildwithCMC</sub>
</div>
