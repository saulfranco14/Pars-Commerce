import { formatCurrency } from "@/features/qr/helpers/format";

import type { ParaStoreCardProps } from "@/features/growth/interfaces/paraAds";

/** How the store opens after signup: its link and the first products of its giro, prices editable later. */
export function ParaStoreCard({ name, store }: ParaStoreCardProps) {
  return (
    <section data-para-section="tienda" aria-label="Vista de su tienda" className="overflow-hidden rounded-2xl border border-border bg-surface">
      <div className="grid gap-0.5 bg-accent px-4 py-3 text-accent-foreground">
        <p className="truncate text-base font-bold">{name}</p>
        <p className="truncate text-xs opacity-90">tlaco.app/sitio/{store.slug}</p>
      </div>
      <ul className="divide-y divide-border-soft px-4">
        {store.items.map((item) => (
          <li key={item.name} className="flex min-h-11 items-center justify-between gap-3 text-sm">
            <span className="min-w-0 truncate">{item.name}</span>
            <span className="shrink-0 font-bold tabular-nums">{formatCurrency(item.price)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
