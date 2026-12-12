import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { CommandPalette } from "@/components/search/command-palette";
import { HeaderShell } from "@/components/layout/site-nav";

const LINKS = [
  ["/passport", "Assets"],
  ["/ledger", "Reopen Ledger"],
  ["/pulse", "Pulse"],
    ["/developers", "Developer"],
] as const;

/** Landing nav: wordmark + descriptor, four doors into the app, one Launch App. */
export function LandingHeader() {
  return (
    <HeaderShell>
      <div className="mx-auto flex h-20 max-w-7xl items-center gap-6 px-4 sm:px-6 lg:px-10">
        <Logo descriptor />
        <nav className="mx-auto hidden items-center gap-10 lg:flex" aria-label="Main">
          {LINKS.map(([href, label]) => (
            <Link key={href} href={href} className="text-sm text-foreground/80 transition-colors hover:text-foreground">
              {label}
            </Link>
          ))}
        </nav>
        <div className="ml-auto flex items-center gap-4 lg:ml-0">
          <div className="w-9">
            <CommandPalette compact />
          </div>
          <span className="hidden h-6 w-px bg-border sm:block" />
          <Link
            href="/passport"
            className="press inline-flex h-10 items-center rounded-full bg-action px-5 text-sm font-medium text-action-foreground transition-opacity hover:opacity-90"
          >
            Open the app
          </Link>
        </div>
      </div>
    </HeaderShell>
  );
}
