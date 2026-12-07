import { neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { StickyFooterProps } from "@/features/domicilio/interfaces/commonComponents";

/** The bottom bar of a step: the amount above, the actions below, never the amount inside a button. */
export function StickyFooter({ summary, children }: StickyFooterProps) {
  return (
    <div className="sticky bottom-0 z-30 border-t border-border-soft bg-surface/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
      <div className={`${neighborPage} grid max-w-2xl gap-2`}>
        {summary ? (
          <p className="flex items-baseline justify-between gap-3">
            <span className="text-sm text-muted-foreground">{summary.label}</span>
            <span className="text-2xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(summary.amount)}</span>
          </p>
        ) : null}
        {children}
      </div>
    </div>
  );
}
