import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";

const chip =
  "inline-flex min-h-11 cursor-pointer items-center justify-center gap-1.5 rounded-xl border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";

export const visitChip = (on: boolean) => `${chip} ${on ? "border-accent bg-accent/10 text-accent" : "border-border bg-surface text-foreground hover:bg-border-soft/60"}`;

export const visitCard = "rounded-2xl border border-border bg-surface p-4";

export const visitLabel = "mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground";

/** Fixed to the bottom on phones, where the thumb is; inline from `sm`. */
export const visitFooter =
  "sticky bottom-0 z-10 -mx-4 mt-6 border-t border-border-soft bg-background/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:flex sm:justify-end sm:border-0 sm:bg-transparent sm:px-0 sm:backdrop-blur-none";

export const visitNext = `${adminActionButtonPrimary} w-full sm:w-auto`;
