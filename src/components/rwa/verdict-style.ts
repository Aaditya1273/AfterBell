import { ArrowLeftRight, Ban, Check, CircleHelp, Contrast, Pause, TriangleAlert, type LucideIcon } from "lucide-react";
import type { VerdictCode } from "@/lib/verdict";

/** Severity is carried by icon shape and word first, colour second. Shared by the panel and the hero ticket. */
export const SEVERITY: Record<VerdictCode, { icon: LucideIcon; tone: string; ring: string }> = {
  FAIR_NOW: { icon: Check, tone: "text-pulse", ring: "border-pulse/35 bg-pulse-soft" },
  WAIT_FOR_THE_BELL: { icon: Pause, tone: "text-brass", ring: "border-brass/35 bg-brass-soft" },
  OFF_FAIR_NOW: { icon: Contrast, tone: "text-brass", ring: "border-brass/35 bg-brass-soft" },
  SWITCH_WRAPPER: { icon: ArrowLeftRight, tone: "text-switch", ring: "border-switch/35 bg-switch-soft" },
  CANT_EXIT_AT_SIZE: { icon: Ban, tone: "text-risk", ring: "border-risk/35 bg-risk-soft" },
  NOT_WHAT_THE_NAME_SAYS: { icon: TriangleAlert, tone: "text-risk", ring: "border-risk/35 bg-risk-soft" },
  NO_PRICE: { icon: CircleHelp, tone: "text-muted-foreground", ring: "bg-muted" },
};
