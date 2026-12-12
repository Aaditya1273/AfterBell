// Custom Workers entry: OpenNext's generated handler for requests, plus the
// scheduled refresh that rebuilds the ledger and bell-gap snapshots after each
// US open. Built by Wrangler from .open-next/ (run `opennextjs-cloudflare build` first).
import { default as handler } from "./.open-next/worker.js";

interface Env {
  WORKER_SELF_REFERENCE: { fetch(req: Request): Promise<Response> };
  CRON_SECRET?: string;
}

const JOBS = ["ledger", "bell-gap"];

export default {
  fetch: handler.fetch,
  async scheduled(_controller: unknown, env: Env, ctx: { waitUntil(p: Promise<unknown>): void }) {
    // One self-call per job: each runs as its own invocation with its own subrequest budget.
    for (const job of JOBS) {
      const req = new Request(`https://pulse.internal/api/cron/refresh?job=${job}`, { headers: { "x-cron-secret": env.CRON_SECRET ?? "" } });
      ctx.waitUntil(env.WORKER_SELF_REFERENCE.fetch(req).then(async (r) => console.log(`[cron] ${job} ${r.status} ${await r.text()}`)));
    }
  },
};
