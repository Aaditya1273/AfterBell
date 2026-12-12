/**
 * Local fallback marks for a few underlying assets, used only when CoinGecko's
 * Fallback when CoinGecko returns no image. Keyed by RWA symbol.
 */
const LOCAL: Record<string, string> = {
  TSLA: "/pulse/logos/tesla.png",
  NVDA: "/pulse/logos/nvidia.png",
  SPCX: "/pulse/logos/spacex.png",
};

export const assetLogo = (symbol: string, cgLogo: string | null): string | null => cgLogo ?? LOCAL[symbol.toUpperCase()] ?? null;
