import Image from "next/image";
import Link from "next/link";
import { TruthReceipt } from "@/components/receipt/truth-receipt";
import { doorFor } from "@/lib/doors";
import { formatCompactMoney, formatMoney } from "@/lib/format";
import type { TokenRepresentation } from "@/lib/types";
import { detectUnit } from "@/lib/verdict";
import { cn } from "@/lib/utils";

/** Premium of a token over the share, with a glyph and sign so colour is never the only signal. */
function Premium({ price, refPrice }: { price: number | null; refPrice: number | null }) {
  if (price == null || refPrice == null) return <span className="text-muted-foreground">—</span>;
  const unit = detectUnit(price / refPrice);
  if (unit !== 1) return <span className="text-warn">{unit}× unit</span>;
  const p = (price / refPrice - 1) * 100;
  const flat = Math.abs(p) < 0.05;
  return (
    <span className={cn("tabular", flat ? "text-muted-foreground" : Math.abs(p) > 2 && "font-medium text-down")}>
      {flat ? "≈" : p > 0 ? "▲ +" : "▼ "}
      {p.toFixed(2)}%
    </span>
  );
}

/**
 * Every token that tracks this asset, as one scannable table: who issued it,
 * what it legally is, where it lives, and how far it sits from the share.
 */
export function TokenTable({ tokens, refPrice, rwaId, checkable }: { tokens: TokenRepresentation[]; refPrice: number | null; rwaId: string; checkable: boolean }) {
  const rows = [...tokens].sort((a, b) => (b.marketCap ?? -1) - (a.marketCap ?? -1));
  return (
    <div className="relative overflow-x-auto rounded-[var(--radius-panel)] border bg-paper p-2">
      <table className="rows-table w-full min-w-[760px] border-separate border-spacing-0 text-sm">
        <thead>
          <tr className="text-left text-[13px] text-muted-foreground">
            <th scope="col" className="sticky left-0 bg-paper px-4 py-3 font-medium">Token</th>
            <th scope="col" className="px-4 py-3 font-medium">Issuer</th>
            <th scope="col" className="px-4 py-3 font-medium">You hold</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Price</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">vs share</th>
            <th scope="col" className="px-4 py-3 text-right font-medium">Market cap</th>
            <th scope="col" className="px-4 py-3 font-medium">Chains</th>
            {checkable && <th scope="col" className="px-4 py-3"><span className="sr-only">Check</span></th>}
          </tr>
        </thead>
        <tbody>
          {rows.map((t) => {
            const door = doorFor(t.issuer?.name);
            return (
              <tr key={t.coinId} className="hover:bg-muted/40">
                <th scope="row" className="sticky left-0 bg-paper px-4 py-3 text-left font-normal">
                  <span className="flex items-center gap-2.5">
                    {t.logo ? (
                      <Image src={t.logo} alt="" width={24} height={24} className="size-6 rounded-full border" unoptimized />
                    ) : (
                      <span className="size-6 rounded-full border bg-muted" aria-hidden />
                    )}
                    <span>
                      <span className="block font-medium">{t.symbol ?? `#${t.coinId}`}</span>
                      <span className="block max-w-[11rem] truncate text-xs text-muted-foreground">{t.name ?? "Unnamed token"}</span>
                    </span>
                  </span>
                </th>
                <td className="px-4 py-3">
                  {t.issuer ? (
                    <Link href={`/issuers/${t.issuer.id}`} className="hover:underline">
                      {t.issuer.name}
                    </Link>
                  ) : (
                    <span className="text-muted-foreground">Not reported</span>
                  )}
                </td>
                <td className="px-4 py-3 text-[13px]">
                  {door ? (
                    <span title={door.holds}>
                      {door.sec === "custodial" ? "Custodied share" : "Issuer note"}
                      <span className="text-muted-foreground">{door.shareholderRights ? ", with rights" : ", no rights"}</span>
                    </span>
                  ) : (
                    <span className="text-muted-foreground">Not in registry</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right tabular">
                  {t.priceReceipt && t.price != null ? (
                    <TruthReceipt receipt={t.priceReceipt} display={formatMoney(t.price, t.currency)} hideCue className="items-end">
                      <span className="font-medium">{formatMoney(t.price, t.currency)}</span>
                    </TruthReceipt>
                  ) : (
                    <span className="text-muted-foreground">No price</span>
                  )}
                </td>
                <td className="px-4 py-3 text-right">
                  <Premium price={t.price} refPrice={refPrice} />
                </td>
                <td className="px-4 py-3 text-right tabular">{t.marketCap ? formatCompactMoney(t.marketCap, t.currency) : <span className="text-muted-foreground">Not reported</span>}</td>
                <td className="max-w-[14rem] px-4 py-3 text-[13px] text-muted-foreground">
                  <span className="line-clamp-2">{t.chains.length ? t.chains.join(", ") : "Not reported"}</span>
                </td>
                {checkable && (
                  <td className="px-4 py-3 text-right">
                    {t.price != null && (
                      <Link href={`/passport/${rwaId}?token=${t.coinId}#afterbell`} scroll={false} className="rounded-full border px-3 py-1 text-[13px] font-medium hover:bg-foreground hover:text-background">
                        Check
                      </Link>
                    )}
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
