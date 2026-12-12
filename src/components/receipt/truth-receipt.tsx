"use client";

import { useState } from "react";
import Image from "next/image";
import { motion } from "motion/react";
import { Check, Copy } from "lucide-react";
import { Sheet, SheetContent, SheetDescription, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Verified } from "@/components/verified";
import { useIsMobile, useReducedMotion } from "@/hooks/use-media";
import { formatUtcTime } from "@/lib/format";
import { recordVerification } from "@/lib/local";
import type { EvidenceReceipt } from "@/lib/types";
import { sha256Canonical } from "@/lib/canonical";
import { cn } from "@/lib/utils";

const CG_BASE = "https://pro-api.coingecko.com/api/v3";

function CopyButton({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={() =>
        navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1400);
          },
          () => undefined
        )
      }
      className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-xs text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
      aria-label={label}
    >
      {done ? <Check className="size-3" /> : <Copy className="size-3" />}
      {done ? "Copied" : "Copy"}
    </button>
  );
}

/** The receipt: value, source, where, when, cost, fingerprint, verdict — in that order. */
/** Fetch the stored response and recompute its sha256 here, in the viewer's browser. */
function BrowserVerify({ url, expected }: { url: string; expected: string }) {
  const [state, setState] = useState<"idle" | "busy" | "match" | "mismatch" | "error">("idle");
  const [got, setGot] = useState("");
  async function verify() {
    setState("busy");
    try {
      const body = (await (await fetch(url)).json()) as { response?: unknown };
      if (body.response === undefined) throw new Error("no response");
      const h = await sha256Canonical(body.response);
      setGot(h);
      setState(h === expected ? "match" : "mismatch");
    } catch {
      setState("error");
    }
  }
  if (state === "match")
    return (
      <p className="text-xs font-medium text-pulse" role="status">
        <Check className="mr-1 inline size-3.5" aria-hidden />
        Recomputed in your browser: sha256 matches
      </p>
    );
  if (state === "mismatch")
    return (
      <p className="text-xs font-medium text-brass" role="status">
        Hash differs ({got.slice(0, 10)}…): the stored response has rotated out; the receipt still names the call to replay.
      </p>
    );
  return (
    <button type="button" onClick={verify} disabled={state === "busy"} className="press rounded-full bg-action px-3 py-1.5 text-xs font-medium text-action-foreground disabled:opacity-60">
      {state === "busy" ? "Verifying…" : state === "error" ? "Couldn't fetch; retry" : "Verify in your browser"}
    </button>
  );
}

export function ReceiptDocument({ receipt, display, animate = true }: { receipt: EvidenceReceipt; display: string; animate?: boolean }) {
  const reduced = useReducedMotion();
  const query = new URLSearchParams(receipt.params).toString();
  const cg = receipt.source === "CoinGecko";
  const curl = cg
    ? `curl -G '${CG_BASE}${receipt.endpoint}${query ? `?${query}` : ""}' \\\n  -H "x-cg-pro-api-key: $COIN_GECKO_API_KEY"`
    : `curl '${receipt.endpoint}${query ? `?${query}` : ""}'`;
  const serial = receipt.responseHash.slice(0, 6).toUpperCase();
  const evidenceUrl = `/api/evidence?${new URLSearchParams({ endpoint: receipt.endpoint, params: query, hash: receipt.responseHash })}`;
  const play = animate && !reduced;

  const rows: [string, React.ReactNode, boolean?][] = [
    [
      "Source",
      cg ? (
        <span key="s" className="flex items-center gap-2">
          <Image src="/pulse/logos/coingecko-mark.png" alt="" width={16} height={16} className="size-4" />
          CoinGecko Pro API
        </span>
      ) : (
        `${receipt.source} (outside CoinGecko: the listed share's own price)`
      ),
    ],
    ["Endpoint", `GET ${receipt.endpoint}`, true],
    ...(query ? ([["Query", query, true]] as [string, string, boolean][]) : []),
    ...(receipt.field ? ([["Field", receipt.field, true]] as [string, string, boolean][]) : []),
    ...(receipt.rwaId != null ? ([["RWA ID", String(receipt.rwaId), true]] as [string, string, boolean][]) : []),
    ...(receipt.identifier && receipt.identifier.type !== "rwa_id"
      ? ([["Identifier", `${receipt.identifier.type} = ${receipt.identifier.value}`, true]] as [string, string, boolean][])
      : []),
    [cg ? "CoinGecko data timestamp" : "Source timestamp", receipt.sourceTimestamp ? formatUtcTime(receipt.sourceTimestamp) : "Not returned", true],
    ["Retrieved by AfterBell", formatUtcTime(receipt.retrievedAt), true],
    ["Credit count", receipt.creditCount != null ? String(receipt.creditCount) : "Not returned", true],
  ];

  const item = {
    hidden: { opacity: 0, y: 6 },
    show: { opacity: 1, y: 0, transition: { duration: 0.35, ease: [0.2, 0.7, 0.2, 1] as const } },
  };

  return (
    <motion.article
      initial={play ? "hidden" : false}
      animate="show"
      variants={{ show: { transition: { staggerChildren: 0.045, delayChildren: 0.08 } } }}
      className="relative flex flex-col bg-paper px-6 pt-6 sm:px-7"
      aria-label={`Data receipt for ${receipt.label}`}
    >
      <motion.header variants={item} className="flex items-start justify-between gap-4 pb-4">
        <div>
          <p className="text-lg font-semibold tracking-tight">Data receipt</p>
          <p className="mt-0.5 text-sm text-muted-foreground">{receipt.label}</p>
        </div>
        <span className={cn("rounded-full px-2.5 py-1 text-xs font-medium", receipt.mode === "live" ? "bg-pulse-soft text-pulse" : "bg-warn-soft text-warn")}>
          {receipt.mode === "live" ? "Live response" : "Demo data"} · {serial}
        </span>
      </motion.header>

      <motion.div variants={item} className="py-6">
        <p className="text-sm text-muted-foreground">Value</p>
        <p className="mt-1 text-4xl font-semibold tracking-tight tabular">{display}</p>
      </motion.div>

      <dl className="rows -mx-3">
        {rows.map(([label, value, mono]) => (
          <motion.div variants={item} key={label} className="grid grid-cols-[8.5rem_1fr] gap-3 py-2.5 text-sm sm:grid-cols-[10rem_1fr]">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className={cn("min-w-0 break-words", mono && "font-mono text-[12px]")}>{value}</dd>
          </motion.div>
        ))}
        <motion.div variants={item} className="grid grid-cols-[8.5rem_1fr] gap-3 py-2.5 text-sm sm:grid-cols-[10rem_1fr]">
          <dt className="text-muted-foreground">Response hash</dt>
          <dd className="min-w-0">
            <span className="font-mono text-[11.5px] break-all">sha256:{receipt.responseHash}</span>
            <span className="mt-1 flex items-center gap-2">
              <span className="text-[11px] text-muted-foreground">Fingerprint of the exact response AfterBell received</span>
              <CopyButton text={receipt.responseHash} label="Copy response hash" />
            </span>
          </dd>
        </motion.div>
      </dl>

      <motion.div
        variants={{
          hidden: { opacity: 0, y: 6 },
          show: { opacity: 1, y: 0, transition: { duration: 0.35, delay: 0.1 } },
        }}
        className="my-6"
      >
        <Verified status={receipt.verificationStatus} size="lg" />
      </motion.div>

      <motion.div variants={item} className="pb-6">
        <div className="flex items-center justify-between">
          <p className="text-sm font-medium">Reproduce this call</p>
          <CopyButton text={curl} label="Copy curl command" />
        </div>
        <pre className="mt-2 overflow-x-auto rounded-lg border bg-background p-3 font-mono text-[11px] leading-relaxed">{curl}</pre>
        {cg && receipt.mode === "live" && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-2">
            <BrowserVerify url={evidenceUrl} expected={receipt.responseHash} />
            <a href={evidenceUrl} target="_blank" rel="noreferrer" className="text-xs font-medium underline underline-offset-4">
              Open the exact response AfterBell hashed
            </a>
          </div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
          Recompute sha256 over that response&apos;s canonical JSON to check the fingerprint. A fresh curl returns a newer CoinGecko response and therefore a new hash.
          The fingerprint proves which payload a number came from, not that the market value is correct.
        </p>
      </motion.div>

    </motion.article>
  );
}

/**
 * Compact provenance affordance around a value. Opens the receipt as a side
 * sheet on desktop and a bottom sheet on mobile.
 */
export function TruthReceipt({
  receipt,
  display,
  children,
  className,
  hideCue = false,
}: {
  receipt: EvidenceReceipt;
  display: string;
  children?: React.ReactNode;
  className?: string;
  hideCue?: boolean;
}) {
  const mobile = useIsMobile();
  return (
    <Sheet onOpenChange={(open) => open && recordVerification()}>
      <SheetTrigger asChild>
        <button
          type="button"
          className={cn("group/receipt inline-flex flex-col items-start gap-1.5 rounded-md text-left", className)}
          aria-label={`Open data receipt for ${receipt.label}`}
        >
          {children}
          {!hideCue && (
            <span className="inline-flex items-center gap-2">
              <Verified status={receipt.verificationStatus} />
              <span className="text-xs text-muted-foreground opacity-0 transition-opacity duration-200 group-hover/receipt:opacity-100 group-focus-visible/receipt:opacity-100">
                View receipt
              </span>
            </span>
          )}
        </button>
      </SheetTrigger>
      <SheetContent
        side={mobile ? "bottom" : "right"}
        className={cn("gap-0 overflow-y-auto border-0 bg-background p-3 sm:p-5", mobile ? "max-h-[92vh] rounded-t-2xl" : "w-full sm:max-w-lg")}
      >
        <SheetTitle className="sr-only">Data receipt: {receipt.label}</SheetTitle>
        <SheetDescription className="sr-only">Where this number came from and when it was retrieved.</SheetDescription>
        <div className="overflow-hidden rounded-xl border" style={{ boxShadow: "var(--shadow-lift)" }}>
          <ReceiptDocument receipt={receipt} display={display} />
        </div>
      </SheetContent>
    </Sheet>
  );
}
