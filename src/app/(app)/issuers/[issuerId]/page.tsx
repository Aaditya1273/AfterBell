import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronRight } from "lucide-react";
import { CgError, describeCgError } from "@/lib/api/coingecko";
import { getIssuer } from "@/lib/api/rwa";
import { formatUtcTime, shortHash } from "@/lib/format";
import { DataModeBadge } from "@/components/data-mode-badge";
import { ErrorState } from "@/components/state/error-state";

export const metadata: Metadata = { title: "Issuer" };

type Props = { params: Promise<{ issuerId: string }> };

export default async function IssuerPage({ params }: Props) {
  const { issuerId } = await params;
  const result = await getIssuer(issuerId).catch((e: unknown) => e as Error);
  if (result instanceof CgError && (result.kind === "not_found" || result.kind === "bad_request")) notFound();

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8 px-4 py-12 sm:px-6">
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <Link href="/issuers" className="hover:text-foreground">Issuers</Link>
        <ChevronRight className="size-3.5" />
        <span className="font-mono text-xs">{issuerId}</span>
      </div>
      {result instanceof Error ? (
        <ErrorState {...describeCgError(result)} />
      ) : (
        <>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <p className="eyebrow">Issuer</p>
              <h1 className="mt-2 display text-4xl sm:text-5xl">{result.data.name}</h1>
              <p className="mt-2 text-muted-foreground">{result.data.tokens?.length ?? 0} token(s) returned by CoinGecko <span className="font-mono text-xs">/rwas/issuers/{issuerId}</span></p>
            </div>
            <DataModeBadge mode={result.mode} />
          </div>
          <div className="rows rounded-[var(--radius-panel)] border bg-paper p-2">
            {(result.data.tokens ?? []).map((t) => (
              <div key={t.id} className="flex items-center gap-4 px-5 py-3.5">
                <div className="min-w-0 flex-1">
                  <p className="font-mono text-sm font-medium">{t.symbol?.toUpperCase() ?? "—"}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {t.name ?? "Unnamed token"} · {Object.keys(t.platforms ?? {}).length} chain(s){t.platforms?.solana ? " · on Solana" : ""}
                  </p>
                </div>
                <span className="font-mono text-[11px] text-muted-foreground">{t.id}</span>
              </div>
            ))}
            {!result.data.tokens?.length && <p className="p-5 text-sm text-muted-foreground">No linked tokens returned.</p>}
          </div>
          <p className="font-mono text-[11px] text-muted-foreground">
            Retrieved {formatUtcTime(result.meta.retrievedAt)} · data by CoinGecko · sha256 {shortHash(result.meta.responseHash)}
          </p>
        </>
      )}
    </div>
  );
}
