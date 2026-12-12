import type { Metadata, Viewport } from "next";
import { IBM_Plex_Mono, IBM_Plex_Sans, Newsreader } from "next/font/google";
import { ThemeProvider } from "@/components/providers/theme-provider";
import { MotionProvider } from "@/components/providers/motion-provider";
import { Toaster } from "@/components/ui/sonner";
import { SITE, jsonLd } from "@/lib/site";
import "./globals.css";

// Serif for the voice, Plex for interface and numbers, Plex Mono only for literal code.
const serif = Newsreader({ variable: "--font-instrument", subsets: ["latin"], style: ["normal", "italic"], axes: ["opsz"] });
const sans = IBM_Plex_Sans({ variable: "--font-plex", subsets: ["latin"], weight: ["400", "500", "600"] });
const mono = IBM_Plex_Mono({ variable: "--font-plex-mono", subsets: ["latin"], weight: ["400", "500"] });

const title = "AfterBell: know if a tokenized stock's price is real before you trade";
const description =
  "Free pre-trade check for tokenized stocks on Solana. AfterBell checks a token against its listed share, the US market session, Solana pool depth and the issuer's terms, and checks every tokenized stock in a Solana wallet, with a CoinGecko receipt for every number.";

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: title, template: "%s · AfterBell" },
  description,
  applicationName: SITE.name,
  keywords: ["tokenized stocks", "Solana", "pre-trade check", "xStocks", "Ondo Global Markets", "RWA", "CoinGecko API", "Raydium", "weekend premium", "MCP"],
  alternates: { canonical: "/", types: { "text/markdown": "/llms.txt" } },
  openGraph: { title, description, type: "website", siteName: SITE.name, url: "/" },
  twitter: { card: "summary_large_image", title, description },
};

/** Organization + WebSite + WebApplication: one consistent entity for search and LLMs. */
const ENTITY = {
  "@context": "https://schema.org",
  "@graph": [
    { "@type": "Organization", "@id": `${SITE.url}/#org`, name: SITE.name, url: SITE.url, logo: `${SITE.url}/icon.svg`, sameAs: [SITE.repo] },
    { "@type": "WebSite", "@id": `${SITE.url}/#site`, name: SITE.name, url: SITE.url, publisher: { "@id": `${SITE.url}/#org` } },
    {
      "@type": "WebApplication",
      name: SITE.product,
      url: SITE.url,
      description: SITE.description,
      applicationCategory: "FinanceApplication",
      operatingSystem: "Web",
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      publisher: { "@id": `${SITE.url}/#org` },
    },
  ],
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f5f6f8" },
    { media: "(prefers-color-scheme: dark)", color: "#0c1626" },
  ],
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className={`${serif.variable} ${sans.variable} ${mono.variable} font-sans antialiased`}>
        <script type="application/ld+json" dangerouslySetInnerHTML={jsonLd(ENTITY)} />
        <ThemeProvider attribute="class" defaultTheme="light" enableSystem={false} disableTransitionOnChange>
          <MotionProvider>
            <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-full focus:bg-foreground focus:px-4 focus:py-2 focus:text-background">
              Skip to content
            </a>
            {children}
            <Toaster position="bottom-right" />
          </MotionProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
