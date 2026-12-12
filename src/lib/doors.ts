/**
 * The "door": how a holder gets in and out of a tokenized stock with the
 * issuer, what they legally hold, and who may use it. Dated and sourced to the
 * issuer's own documents; anything not found there is null, never guessed.
 *
 * Compiled from issuer docs via edstokenizedsecuritiesrails.com/comparisons/tokenized-stocks-compared
 * (facts checked 10–17 Nov 2026). SEC category per the SEC staff statement of 28 Jan 2026.
 */

export const DOORS_AS_OF = "2026-11-17";

export type SecCategory = "custodial" | "synthetic";
export type Region = "US" | "CA" | "UK" | "EU" | "CH" | "AU" | "SG" | "OTHER";

export const REGION_LABEL: Record<Region, string> = {
  US: "United States",
  CA: "Canada",
  UK: "United Kingdom",
  EU: "EU / EEA",
  CH: "Switzerland",
  AU: "Australia",
  SG: "Singapore",
  OTHER: "Elsewhere",
};

export interface Door {
  issuer: string;
  entity: string;
  /** Matches CoinGecko tokens[].issuer_name. */
  match: RegExp;
  sec: SecCategory;
  holds: string;
  shareholderRights: boolean;
  redeemInto: string;
  /** Minimum for direct issuer redemption, USD. Null when the docs give none. */
  minimumUsd: number | null;
  /** Issuer mint/redeem hours. Null: not stated in the documents reviewed. */
  hours: string | null;
  dividends: string;
  excluded: Region[];
  /** Allowed only for professional / qualified investors. */
  professionalOnly: Region[];
  /** Regions explicitly documented as eligible (empty = everyone not excluded). */
  onlyFor: Region[];
  /** True when the docs reviewed don't say whether regions outside `onlyFor` can use the door. */
  unknownElsewhere?: boolean;
  sources: string[];
}

export const DOORS: Door[] = [
  {
    issuer: "xStocks",
    entity: "Backed Assets (JE) Limited, Jersey",
    match: /backed|xstock/i,
    sec: "synthetic",
    holds: "Tracker certificate (issuer instrument), not the share",
    shareholderRights: false,
    redeemInto: "USDC, USDG or USDT after KYC; or shares in kind into an Alpaca account via xPort",
    minimumUsd: 5000,
    hours: null,
    dividends: "Reinvested through a token multiplier",
    excluded: ["US", "CA", "UK", "AU"],
    professionalOnly: [],
    onlyFor: [],
    sources: [
      "https://docs.xstocks.fi/docs/frequently-asked-questions",
      "https://docs.xstocks.fi/docs/issuance-and-redemption/market-flow",
      "https://docs.xstocks.fi/developers/multipliers",
      "https://support.kraken.com/articles/xstocks-faq",
    ],
  },
  {
    issuer: "Ondo Global Markets",
    entity: "Ondo Global Markets (BVI) Limited",
    match: /ondo/i,
    sec: "synthetic",
    holds: "Structured note, “not direct title” to the shares",
    shareholderRights: false,
    redeemInto: "USDon or USDC after KYC (in kind only for approved institutions)",
    minimumUsd: 1,
    hours: null,
    dividends: "Reinvested, net of withholding tax",
    excluded: ["US"],
    professionalOnly: ["EU", "UK", "SG"],
    onlyFor: [],
    sources: ["https://docs.ondo.finance/ondo-stocks/overview", "https://docs.ondo.finance/ondo-stocks/investing-and-redeeming", "https://docs.ondo.finance/ondo-stocks/legal-and-regulatory"],
  },
  {
    issuer: "Robinhood Stock Tokens",
    entity: "Robinhood Assets (Jersey) Limited",
    match: /robinhood/i,
    sec: "synthetic",
    holds: "Debt security with no rights in the underlying shares",
    shareholderRights: false,
    redeemInto: "Cash only; direct issuer redemption in limited cases. Most holders sell on the secondary market",
    minimumUsd: null,
    hours: null,
    dividends: "Reinvested through a token multiplier",
    excluded: ["US", "CA", "UK", "CH"],
    professionalOnly: [],
    onlyFor: [],
    sources: ["https://cdn.robinhood.com/assets/robinhood/legal/rhj_base_prospectus.pdf", "https://docs.robinhood.com/chain/stock-tokens/"],
  },
  {
    issuer: "Dinari dShares",
    entity: "Dinari Inc. / Dinari Securities LLC, US",
    match: /dinari/i,
    sec: "custodial",
    holds: "Token backed 1:1 by a share held by Dinari's broker-dealer",
    shareholderRights: true,
    redeemInto: "Sell or burn for stablecoin; no in-kind delivery found. US dShares are non-transferable",
    minimumUsd: null,
    hours: null,
    dividends: "Cash (USDC supported); proxy voting via Broadridge",
    excluded: [],
    professionalOnly: [],
    onlyFor: ["US"],
    unknownElsewhere: true,
    sources: ["https://docs.dinari.com/docs/us", "https://docs.dinari.com/docs/placing-orders"],
  },
  {
    issuer: "Securitize Stocks",
    entity: "Securitize broker-dealer",
    match: /securitize/i,
    sec: "custodial",
    holds: "UCC Article 8 security entitlement, backed 1:1",
    shareholderRights: true,
    redeemInto: "Convert to direct registration where available",
    minimumUsd: null,
    hours: null,
    dividends: "Not stated in the documents reviewed",
    excluded: [],
    professionalOnly: [],
    onlyFor: ["US", "EU"],
    unknownElsewhere: true, // "and other permitted jurisdictions"
    sources: ["https://investors.securitize.io/news/news-details/2026/Securitize-Expands-Onchain-U-S--Stock-Offering-to-25-Equities/default.aspx"],
  },
];

export const doorFor = (issuerName: string | null | undefined): Door | null =>
  (issuerName && DOORS.find((d) => d.match.test(issuerName))) || null;

export type Access = "open" | "professional" | "excluded" | "unknown";

/** Can a holder in `region` use this issuer's door? */
export function access(door: Door, region: Region): Access {
  if (door.excluded.includes(region)) return "excluded";
  if (door.onlyFor.length && !door.onlyFor.includes(region)) return door.unknownElsewhere ? "unknown" : "excluded";
  if (door.professionalOnly.includes(region)) return "professional";
  return "open";
}
