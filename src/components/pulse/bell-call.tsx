"use client";

import { useEffect, useState } from "react";
import { saveBellCalls, useBellCalls } from "@/lib/local";
import { formatMoney } from "@/lib/format";
import { marketSession } from "@/lib/session";
import { gradeCall, weekKey, weekStreak, type BellPick } from "@/lib/weekly";

const SYMBOLS = ["TSLA", "NVDA", "AAPL", "MSTR", "COIN"];
type Ref = { last: number | null; opens: Record<string, number> };

/**
 * Sunday Bell Call: forecast where five tokenized-stock underlyings open on
 * Monday. Graded at 9:30 ET against the real open and against Friday's close.
 * The streak counts consecutive weeks called. Nothing here touches a trade.
 */
export function BellCall() {
  const calls = useBellCalls();
  const [now, setNow] = useState<Date | null>(null);
  const [refs, setRefs] = useState<Record<string, Ref>>({});
  const [draft, setDraft] = useState<Record<string, string>>({});

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const t = setInterval(tick, 60_000);
    Promise.all(
      SYMBOLS.map((s) =>
        fetch(`/api/reference?symbol=${s}`)
          .then((r) => (r.ok ? r.json() : null))
          .then((b): [string, Ref] => [
            s,
            { last: b?.reference?.regular ?? null, opens: Object.fromEntries((b?.bars ?? []).map((x: { at: string; open: number }) => [x.at.slice(0, 10), x.open])) },
          ])
          .catch((): [string, Ref] => [s, { last: null, opens: {} }])
      )
    ).then((rows) => setRefs(Object.fromEntries(rows)));
    return () => clearInterval(t);
  }, []);

  if (!now) return null;
  const s = marketSession(now);
  const week = weekKey(s.nextOpen);
  const open = s.state === "weekend" || s.state === "holiday";
  const mine = calls[week];
  const keys = Object.keys(calls);
  const streak = weekStreak(keys, week in calls ? week : (keys.sort().at(-1) ?? week));

  // A week is gradable once its open bar exists.
  const graded = Object.entries(calls).flatMap(([k, picks]) => picks.flatMap((p) => (refs[p.symbol]?.opens[k] ? [{ week: k, ...gradeCall(p, refs[p.symbol].opens[k]) }] : [])));
  const beat = graded.filter((g) => g.beatClose).length;
  const avgErr = graded.length ? Math.round(graded.reduce((n, g) => n + g.errBps, 0) / graded.length) : null;

  const submit = () => {
    const picks: BellPick[] = SYMBOLS.flatMap((sym) => {
      const call = Number(draft[sym]);
      const last = refs[sym]?.last;
      return call > 0 && last ? [{ symbol: sym, call, lastClose: last }] : [];
    });
    if (picks.length) saveBellCalls(week, picks);
  };

  return (
    <div className="surface flex flex-col gap-5 p-6 sm:p-8">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-lg font-semibold">Bell Call · open {week}</p>
        <p className="text-sm text-muted-foreground">
          {streak} week streak{avgErr != null && ` · avg miss ${avgErr} bps · beat Friday's close ${beat}/${graded.length}`}
        </p>
      </div>
      {mine ? (
        <ul className="grid gap-2 font-mono text-sm sm:grid-cols-5">
          {mine.map((p) => (
            <li key={p.symbol} className="rounded-lg border px-3 py-2">
              {p.symbol} <span className="text-muted-foreground">→</span> {formatMoney(p.call)}
            </li>
          ))}
        </ul>
      ) : open ? (
        <div className="flex flex-col gap-3">
          <div className="grid gap-2 sm:grid-cols-5">
            {SYMBOLS.map((sym) => (
              <label key={sym} className="flex flex-col gap-1 text-sm">
                <span className="font-mono">
                  {sym} <span className="text-xs text-muted-foreground">last {formatMoney(refs[sym]?.last)}</span>
                </span>
                <input
                  inputMode="decimal"
                  placeholder="Monday open"
                  value={draft[sym] ?? ""}
                  onChange={(e) => setDraft({ ...draft, [sym]: e.target.value.replace(/[^\d.]/g, "") })}
                  className="h-9 rounded-lg border bg-background px-2 font-mono"
                />
              </label>
            ))}
          </div>
          <button type="button" onClick={submit} className="self-start rounded-full bg-foreground px-4 py-2 text-sm font-medium text-background">
            Lock my calls
          </button>
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">Calls open after Friday&apos;s close, for Monday&apos;s open.</p>
      )}
      <p className="text-xs text-muted-foreground">Graded at the 9:30 ET open against the listed share (outside CoinGecko). Scored on accuracy only: no points for trading.</p>
    </div>
  );
}
