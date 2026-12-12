/** Display formatting. Missing values render as an em dash, never as zero. */

const NA = "—";

export function formatMoney(value: number | null | undefined, currency = "USD"): string {
  if (value == null || !Number.isFinite(value)) return NA;
  const abs = Math.abs(value);
  const digits = abs >= 10 ? 2 : abs >= 0.01 ? 4 : 6;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    minimumFractionDigits: 2,
    maximumFractionDigits: digits,
  }).format(value);
}

export function formatCompactMoney(value: number | null | undefined, currency = "USD"): string {
  if (value == null || !Number.isFinite(value)) return NA;
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: currency.toUpperCase(),
    notation: "compact",
    // Explicit on both ends: Node 22's ICU pads compact values ("$82.10M") unless told otherwise.
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatPercent(value: number | null | undefined, { signed = false } = {}): string {
  if (value == null || !Number.isFinite(value)) return NA;
  const s = `${value.toFixed(2)}%`;
  return signed && value > 0 ? `+${s}` : s;
}

export function formatUtcTime(iso: string | null | undefined): string {
  if (!iso) return NA;
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return NA;
  return `${d.toISOString().slice(0, 10)} ${d.toISOString().slice(11, 19)} UTC`;
}

const etFmt = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "short", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

/** Market-facing time in New York, where the bell rings: "Mon, Nov 30, 9:30 AM ET". */
export function formatEt(iso: string | null | undefined): string {
  if (!iso) return NA;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? NA : `${etFmt.format(d)} ET`;
}

/** "just now", "12 minutes ago", "3 hours ago", "2 days ago". */
export function formatAgo(iso: string | null | undefined, now: Date = new Date()): string {
  if (!iso) return NA;
  const mins = Math.max(0, Math.round((now.getTime() - Date.parse(iso)) / 60_000));
  if (!Number.isFinite(mins)) return NA;
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins} minute${mins === 1 ? "" : "s"} ago`;
  const h = Math.round(mins / 60);
  if (h < 48) return `${h} hour${h === 1 ? "" : "s"} ago`;
  return `${Math.round(h / 24)} days ago`;
}

export const ASSET_TYPE_LABEL: Record<string, string> = {
  stock: "Stock",
  commodity: "Commodity",
  currency: "Currency",
  government_security: "Government security",
  etf: "ETF",
  real_estate: "Real estate",
  unknown: "Real-world asset",
};

export const shortHash = (h: string) => `${h.slice(0, 10)}…${h.slice(-6)}`;

/**
 * CoinGecko `about.description` can be Markdown with "### Question" sections and
 * [text](url) links. Split into titled sections and flatten links to text.
 */
export function parseAbout(raw: string | null): { title: string | null; body: string }[] {
  if (!raw) return [];
  const text = raw.replace(/\[([^\]]+)\]\((?:[^()]|\([^)]*\))*\)/g, "$1").replace(/\*\*|__/g, "");
  const parts = text.split(/\s*#{2,4}\s+/).map((p) => p.trim()).filter(Boolean);
  return parts.map((p) => {
    const q = /^(.+?\?)\s+([\s\S]+)$/.exec(p);
    return q ? { title: q[1].trim(), body: q[2].trim() } : { title: null, body: p };
  });
}
