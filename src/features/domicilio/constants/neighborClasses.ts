import { adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

/** Shared looks of the neighbor pages (V30–V34). */
export const neighborPage = "mx-auto w-full max-w-6xl px-4 lg:px-6";
export const neighborCard = "rounded-2xl border border-border-soft bg-surface";
export const neighborSectionTitle = "text-lg font-bold tracking-tight text-foreground";
export const neighborChip = (on: boolean) =>
  `inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 ${
    on ? "border-accent bg-accent/10 text-accent" : "border-border bg-surface text-foreground hover:bg-border-soft/60"
  }`;
/** The round «+» on a product photo. */
export const plusOnPhoto =
  "absolute bottom-2 right-2 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-surface text-accent shadow-md ring-1 ring-black/5 transition-transform active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";
export const roundOnPhoto =
  "flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-surface/95 text-foreground shadow-sm ring-1 ring-black/5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

/** The big actions at the bottom of a neighbor, business or courier screen. */
export const bigPrimary = `${adminActionButtonPrimary} min-h-12 w-full rounded-2xl text-base`;
export const bigSecondary = `${adminActionButtonSecondary} min-h-12 w-full rounded-2xl text-base font-semibold`;
export const neighborLabel = "text-xs font-bold uppercase tracking-wider text-muted-foreground";
