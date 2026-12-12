import Image from "next/image";
import { cn } from "@/lib/utils";

/** CoinGecko's attribution link, shown wherever its data is. */
export const CG_HREF = "https://www.coingecko.com/en/api?utm_source=afterbell&utm_medium=referral";

export function CoinGeckoAttribution({ className, label = "Data by" }: { className?: string; label?: string }) {
  return (
    <a href={CG_HREF} target="_blank" rel="noopener" className={cn("inline-flex items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground", className)}>
      {label}
      <Image src="/pulse/logos/coingecko-mark.png" alt="" width={14} height={14} className="size-3.5 rounded-full" />
      <span className="font-medium">CoinGecko</span>
    </a>
  );
}
