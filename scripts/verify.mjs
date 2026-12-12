// One command for judges and AI graders: checks the live deployment and the
// saved evidence, and recomputes receipt hashes independently of AfterBell's code.
//   npm run verify                  (defaults to the live site)
//   AFTERBELL_URL=http://localhost:3000 npm run verify
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";

const BASE = (process.env.AFTERBELL_URL || "https://afterbell.zen-web.workers.dev").replace(/\/$/, "");
// Same canonical form as src/lib/receipt.ts, written out again on purpose: an independent check.
const canonical = (v) =>
  v === null || typeof v !== "object"
    ? JSON.stringify(v) ?? "null"
    : Array.isArray(v)
      ? `[${v.map(canonical).join(",")}]`
      : `{${Object.keys(v).filter((k) => v[k] !== undefined).sort().map((k) => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
const sha256 = (v) => createHash("sha256").update(canonical(v)).digest("hex");
const get = async (path) => {
  const r = await fetch(BASE + path, { signal: AbortSignal.timeout(60_000) });
  const text = await r.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* text routes */ }
  return { status: r.status, json, text };
};

const results = [];
const check = async (name, fn) => {
  try { results.push([await fn() ? "PASS" : "FAIL", name, ""]); }
  catch (e) { results.push(["FAIL", name, String(e.message ?? e).slice(0, 120)]); }
};

await check("Health: snapshots meet their freshness target (/api/health)", async () => {
  const h = await get("/api/health");
  return h.status === 200 && h.json.ok === true;
});
await check("AfterBell returns a verdict with receipts (/api/check, Tesla)", async () => {
  const c = await get("/api/check?rwa_id=tesla&side=buy&size=1000");
  return c.status === 200 && typeof c.json.verdict?.code === "string" && c.json.receipts?.tokenPrice?.responseHash?.length === 64;
});
await check("A live receipt's SHA-256 recomputes here (/api/evidence)", async () => {
  const e = await get("/api/evidence?endpoint=/global");
  return e.status === 200 && sha256(e.json.response) === e.json.responseHash;
});
await check("Live depth receipt: response hash reproduces and its value is what its field says", async () => {
  const c = await get("/api/check?rwa_id=tesla&side=buy&size=1000");
  const r = c.json.receipts?.depth;
  if (!r) throw new Error("no depth receipt in this check");
  const q = new URLSearchParams({ endpoint: r.endpoint, params: new URLSearchParams(r.params).toString(), hash: r.responseHash });
  const e = await get(`/api/evidence?${q}`);
  if (!(e.status === 200 && e.json.matches === true && sha256(e.json.response) === r.responseHash)) return false;
  // The receipt's value must be what its field says, read from that response (e.g. "data[0].attributes.reserve_in_usd + …").
  const read = (path) => path.match(/[^.[\]]+/g).reduce((o, k) => o?.[k], e.json.response);
  const sum = r.field.split(" + ").reduce((n, f) => n + Number(read(f)), 0);
  return Math.abs(sum - r.value) < 0.01;
});
await check("Exit depth comes from Solana pools (/api/check → CoinGecko onchain, network solana)", async () => {
  const c = await get("/api/check?rwa_id=tesla&side=sell&size=25000");
  return c.status === 200 && c.json.receipts?.depth?.endpoint?.startsWith("/onchain/networks/solana/tokens/");
});
await check("Pool Guard: every pool counted as exit depth pays USDC/USDT/SOL (read from the hashed response itself)", async () => {
  const c = await get("/api/check?rwa_id=tesla&side=sell&size=25000");
  const r = c.json.receipts?.depth;
  if (!(c.json.pools?.pools > 0) || !r) throw new Error("no Pool Guard summary or depth receipt");
  const q = new URLSearchParams({ endpoint: r.endpoint, params: new URLSearchParams(r.params).toString(), hash: r.responseHash });
  const e = await get(`/api/evidence?${q}`);
  const CASH = ["EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v", "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB", "So11111111111111111111111111111111111111112", "2b1kV6DkPAnxd5ixfnxCpjxmKwqjjaYmCZfHsFu24GXo", "2u1tszSeqZ3qBWF3uNGPFc8TzMk2tdiwknnRMWGWjGWH", "USD1ttGY1N17NEEHLmELoaybftRBUSErhqYiQzvEmuB"];
  const idx = [...r.field.matchAll(/data\[(\d+)\]/g)].map((m) => Number(m[1]));
  return idx.length > 0 && idx.every((i) => {
    const rel = e.json.response.data[i].relationships;
    return [rel.base_token.data.id, rel.quote_token.data.id].some((id) => CASH.includes(id.replace(/^solana_/, "")));
  });
});
await check("Squeeze Watch scans Solana meme/stock pools and flags them (/api/squeeze)", async () => {
  const s = await get("/api/squeeze");
  return s.status === 200 && s.json.scanned > 0 && s.json.pools.every((p) => !p.trap || p.flags.includes("meme_pair"));
});
await check("Liquidation Shield grades a real Kamino loan; its buffer recomputes here (/api/shield)", async () => {
  const s = await get("/api/shield?address=54JMujhRfdfFq7ixFu6S4LTcThihaxoz6yPzWF8MgJ4Y");
  const l = s.json.loans?.[0];
  if (!l) throw new Error("no Kamino loan returned");
  const S = l.stock.reduce((n, p) => n + p.valueUsd, 0), N = l.other.reduce((n, p) => n + p.valueUsd, 0);
  const lStock = (l.liqLimitUsd * S) / (S + N), lOther = l.liqLimitUsd - lStock;
  const buffer = 1 - (l.debtUsd - lOther) / lStock;
  return Math.abs(buffer - l.result.buffer) < 1e-9 && l.result.closures > 0 && l.result.hits.every((h) => h.move <= -buffer);
});
await check("Reopen Ledger exports a CSV dataset (/api/ledger?format=csv)", async () => {
  const c = await get("/api/ledger?format=csv");
  return c.status === 200 && c.text.startsWith("rwa_id,asset,coin_id") && c.text.split("\n").length > 100;
});
await check("Solana wallet check finds tokenized stocks and checks them (/api/wallet)", async () => {
  const w = await get("/api/wallet?address=7ANWqbfHRqRr4Y7KgZguXJXoPk3HFoWLqq6ET8e9HRmb");
  return w.status === 200 && w.json.network === "solana" && w.json.tokenized.holdings > 0 && w.json.checked > 0;
});
await check("Reopen Ledger has graded windows (/api/ledger)", async () => {
  const l = await get("/api/ledger");
  return l.status === 200 && l.json.live && l.json.headline.weekendWindows > 0;
});
await check("Agent docs are served (/llms.txt, /openapi.json)", async () => {
  const [t, o] = await Promise.all([get("/llms.txt"), get("/openapi.json")]);
  return t.status === 200 && /^# .*AfterBell/.test(t.text) && o.status === 200 && o.json.openapi?.startsWith("3.1");
});
for (const f of (await readdir("evidence/live")).filter((f) => f.endsWith(".json"))) {
  const j = JSON.parse(await readFile(`evidence/live/${f}`, "utf8"));
  if (!j.sha256) continue;
  await check(`Saved evidence file's hash recomputes: evidence/live/${f}`, async () => sha256(j.response) === j.sha256);
}

const width = Math.max(...results.map((r) => r[1].length));
console.log(`\nAfterBell verify against ${BASE}\n`);
for (const [s, n, why] of results) console.log(`${s === "PASS" ? "✓" : "✗"} ${s}  ${n.padEnd(width)}  ${why}`);
const failed = results.filter((r) => r[0] === "FAIL").length;
console.log(`\n${results.length - failed}/${results.length} passed\n`);
process.exit(failed ? 1 : 0);
