"use client";

import { useRef, useState } from "react";
import { motion, useMotionValueEvent, useReducedMotion, useScroll, useTransform, type MotionValue } from "motion/react";
import type { BellGap } from "@/lib/api/bell-gap";
import { formatAgo, formatEt, formatMoney } from "@/lib/format";
import { cn } from "@/lib/utils";

const W = 960;
const H = 420;
const PAD = { l: 8, r: 64, t: 24, b: 40 };

/** Piecewise time scale: each session gets 18% of the width, the closed weekend the rest, so both are readable. */
function scaleX(g: BellGap) {
  const f0 = Date.parse(g.from);
  const f1 = Date.parse(g.closedAt);
  const m0 = Date.parse(g.reopenAt);
  const m1 = Date.parse(g.to);
  const iw = W - PAD.l - PAD.r;
  const a = PAD.l;
  const b = a + iw * 0.18;
  const c = a + iw * 0.82;
  const d = a + iw;
  return (iso: string) => {
    const t = Date.parse(iso);
    if (t <= f1) return a + ((t - f0) / (f1 - f0)) * (b - a);
    if (t <= m0) return b + ((t - f1) / (m0 - f1)) * (c - b);
    return c + ((t - m0) / (m1 - m0)) * (d - c);
  };
}

const path = (pts: [number, number][]) => pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join(" ");

const etDay = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", weekday: "long" });
const etTime = new Intl.DateTimeFormat("en-US", { timeZone: "America/New_York", hour: "numeric", minute: "2-digit" });
const when = (iso: string) => `${etDay.format(new Date(iso))}, ${etTime.format(new Date(iso))} ET`;

/** Captions follow the real closure, whether it was a weekend or a holiday. */
function steps(g: BellGap) {
  const hours = Math.round((Date.parse(g.reopenAt) - Date.parse(g.closedAt)) / 3_600_000);
  return [
    { title: when(g.closedAt), body: "The closing bell rings. The share stops trading, so its last price freezes." },
    { title: `${hours} hours closed`, body: "The tokens keep trading the whole time, with nothing live to check them against." },
    { title: when(g.reopenAt), body: "The market reopens. Now we can see what the closed-market price was really worth." },
  ];
}

function Readout({ progress, g }: { progress: MotionValue<number>; g: BellGap }) {
  const [phase, setPhase] = useState(0);
  useMotionValueEvent(progress, "change", (v) => setPhase(v >= 0.78 ? 2 : v >= 0.32 ? 1 : 0));
  const bps = g.medianPremiumBps;
  return (
    <div className="flex flex-col gap-1" aria-live="polite">
      {phase < 2 ? (
        <>
          <p className="text-sm text-night-muted">{phase === 0 ? "Last close" : "Most apps still show"}</p>
          <p className="font-sans text-3xl font-semibold tabular">{formatMoney(g.lastClose)}</p>
        </>
      ) : (
        <>
          <p className="text-sm text-night-muted">Closed-market {g.token.symbol} vs the reopen</p>
          <p className={cn("font-sans text-3xl font-semibold tabular", Math.abs(bps) > 100 ? "text-brass" : "text-night-text")}>
            {bps > 0 ? "+" : ""}
            {(bps / 100).toFixed(2)}%
          </p>
          <p className="text-sm text-night-muted">The last close missed by {(Math.abs(g.lastCloseErrorBps) / 100).toFixed(2)}%.</p>
        </>
      )}
    </div>
  );
}

/**
 * The signature moment: scroll through one real weekend. The share freezes at
 * Friday's close, the token keeps trading, the reopen grades it. Reduced motion
 * (or no JS) shows the finished chart.
 */
export function BellGapChart({ g }: { g: BellGap }) {
  const ref = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start start", "end end"] });
  const still = useTransform(scrollYProgress, () => 1);
  const p = reduced ? still : scrollYProgress;

  const x = scaleX(g);
  const all = [...g.token_path, ...g.share_path].map((b) => b.close).concat(g.lastClose, g.reopen);
  const lo = Math.min(...all);
  const hi = Math.max(...all);
  const padY = (hi - lo) * 0.12 || 1;
  const y = (v: number) => PAD.t + (1 - (v - (lo - padY)) / (hi - lo + 2 * padY)) * (H - PAD.t - PAD.b);

  const seg = (from: string, to: string) => g.token_path.filter((b) => b.at >= from && b.at <= to).map((b) => [x(b.at), y(b.close)] as [number, number]);
  const tokFri = seg(g.from, g.closedAt);
  const tokWknd = seg(g.closedAt, g.reopenAt);
  const tokMon = seg(g.reopenAt, g.to);
  const shareFri = g.share_path.filter((b) => b.at <= g.closedAt).map((b) => [x(b.at), y(b.close)] as [number, number]);
  const shareMon = g.share_path.filter((b) => b.at >= g.reopenAt).map((b) => [x(b.at), y(b.close)] as [number, number]);
  // Join the weekend to the sessions so the token line reads as continuous.
  if (tokFri.length && tokWknd.length) tokWknd.unshift(tokFri.at(-1)!);
  if (tokWknd.length && tokMon.length) tokMon.unshift(tokWknd.at(-1)!);
  const xClose = x(g.closedAt);
  const xOpen = x(g.reopenAt);
  const yClose = y(g.lastClose);
  const yOpen = y(g.reopen);
  const band = tokWknd.length ? `${path(tokWknd)} L${tokWknd.at(-1)![0]} ${yOpen} L${tokWknd[0][0]} ${yOpen} Z` : "";

  const drawFri = useTransform(p, [0.04, 0.3], [0, 1]);
  const drawWknd = useTransform(p, [0.32, 0.68], [0, 1]);
  const drawMon = useTransform(p, [0.8, 0.98], [0, 1]);
  const frozen = useTransform(p, [0.28, 0.34], [0, 1]);
  const reopenOn = useTransform(p, [0.7, 0.76], [0, 1]);
  const bandOn = useTransform(p, [0.74, 0.86], [0, 0.32]);

  const [step, setStep] = useState(reduced ? 2 : 0);
  useMotionValueEvent(p, "change", (v) => setStep(v >= 0.7 ? 2 : v >= 0.32 ? 1 : 0));

  const short = (iso: string) => etDay.format(new Date(iso)).slice(0, 3);
  const ticks: [string, string][] = [
    [g.from, `${short(g.from)} open`],
    [g.closedAt, `${short(g.closedAt)} close`],
    [g.reopenAt, `${short(g.reopenAt)} open`],
  ];

  return (
    <div ref={ref} className={cn("relative", reduced ? "" : "h-[300vh]")}>
      <div className={cn("flex flex-col justify-center gap-8 py-16", !reduced && "sticky top-0 min-h-screen")}>
        <div className="grid items-end gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.2fr)]">
          <ol className="flex flex-col gap-6">
            {steps(g).map((s, i) => (
              <li key={s.title} className={cn("transition-opacity duration-500", i === step ? "opacity-100" : "opacity-35")} aria-current={i === step ? "step" : undefined}>
                <p className="font-sans text-sm font-semibold text-brass">{s.title}</p>
                <p className="mt-1 max-w-xs text-[15px] leading-relaxed text-night-text">{s.body}</p>
              </li>
            ))}
            <li className="list-none border-night-line pt-5">
              <Readout progress={p} g={g} />
            </li>
          </ol>

          <figure className="min-w-0">
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label={`${g.token.symbol} against the ${g.symbol} share from ${formatEt(g.from)} to ${formatEt(g.to)}`}>
              {/* Closed market: the night inside the night */}
              <rect x={xClose} y={PAD.t - 8} width={xOpen - xClose} height={H - PAD.t - PAD.b + 8} fill="var(--night-raised)" />
              {ticks.map(([t, label]) => (
                <g key={label}>
                  <line x1={x(t)} x2={x(t)} y1={PAD.t - 8} y2={H - PAD.b} stroke="var(--night-line)" strokeDasharray="2 4" />
                  <text x={x(t)} y={H - 14} textAnchor={t === g.from ? "start" : "middle"} className="fill-[var(--night-muted)] text-[13px]">
                    {label}
                  </text>
                </g>
              ))}

              {/* Friday close carried across the weekend: what a stale screen shows */}
              <motion.line x1={xClose} x2={xOpen} y1={yClose} y2={yClose} stroke="var(--night-muted)" strokeDasharray="5 6" strokeWidth={1.5} style={{ opacity: frozen }} />
              <motion.text x={xOpen - 6} y={yClose - 8} textAnchor="end" className="fill-[var(--night-muted)] text-[13px]" style={{ opacity: frozen }}>
                Last close {formatMoney(g.lastClose)}
              </motion.text>

              {/* Gap band between the weekend token and the reopen */}
              {band && <motion.path d={band} fill="#e2b356" style={{ opacity: bandOn }} />}
              <motion.line x1={xClose} x2={W - PAD.r} y1={yOpen} y2={yOpen} stroke="#e2b356" strokeWidth={1.5} style={{ opacity: reopenOn }} />
              <motion.text x={W - PAD.r + 6} y={yOpen + 4} className="fill-[#e2b356] text-[13px] font-medium" style={{ opacity: reopenOn }}>
                {formatMoney(g.reopen)}
              </motion.text>

              {/* The share: two sessions, nothing in between */}
              {shareFri.length > 1 && <motion.path d={path(shareFri)} fill="none" stroke="var(--night-text)" strokeWidth={2.5} style={{ pathLength: drawFri }} />}
              {shareMon.length > 1 && <motion.path d={path(shareMon)} fill="none" stroke="var(--night-text)" strokeWidth={2.5} style={{ pathLength: drawMon }} />}

              {/* The token: never stops */}
              {tokFri.length > 1 && <motion.path d={path(tokFri)} fill="none" stroke="#7aa2ff" strokeWidth={2} style={{ pathLength: drawFri }} />}
              {tokWknd.length > 1 && <motion.path d={path(tokWknd)} fill="none" stroke="#7aa2ff" strokeWidth={2} style={{ pathLength: drawWknd }} />}
              {tokMon.length > 1 && <motion.path d={path(tokMon)} fill="none" stroke="#7aa2ff" strokeWidth={2} style={{ pathLength: drawMon }} />}

              {/* The bell */}
              <motion.circle cx={xClose} cy={yClose} r={5} fill="var(--night-text)" style={{ opacity: frozen }} />
              <motion.circle cx={xOpen} cy={yOpen} r={6} fill="#e2b356" stroke="var(--night)" strokeWidth={2} style={{ opacity: reopenOn }} />
            </svg>
            <figcaption className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-[13px] text-night-muted">
              <span className="flex items-center gap-2">
                <span className="h-0.5 w-5 bg-night-text" aria-hidden />
                {g.symbol} share (listed market, outside CoinGecko)
              </span>
              <span className="flex items-center gap-2">
                <span className="h-0.5 w-5 bg-[#7aa2ff]" aria-hidden />
                {g.token.symbol} by {g.token.issuer ?? "its issuer"} (CoinGecko DEX candles)
              </span>
              <span>
                {formatEt(g.from)} to {formatEt(g.to)}
                {g.builtAt ? `. Updated ${formatAgo(g.builtAt)}` : ""}
              </span>
            </figcaption>
          </figure>
        </div>
      </div>
    </div>
  );
}
