"use client";

import { Repeat } from "lucide-react";

import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";

import { neighborCard, neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { SavedListsProps } from "@/features/domicilio/interfaces/neighborComponents";

/** V21: «Lo de siempre». One tap puts the whole list back, with today's prices. */
export function SavedLists({ lists, busy, onRepeat }: SavedListsProps) {
  if (!lists.length) return null;
  return (
    <section className="grid gap-3">
      <h2 className={neighborSectionTitle}>Lo de siempre</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {lists.map((list) => (
          <article key={list.id} className={`${neighborCard} grid gap-3 p-4`}>
            <div className="flex items-center gap-2">
              <div className="flex -space-x-2">
                {list.businesses.slice(0, 3).map((business) => (
                  <BusinessLogo key={business.tenantId} name={business.name} logoUrl={business.logoUrl} color={business.color} className="h-8 w-8 text-[9px] ring-2 ring-surface" />
                ))}
              </div>
              <h3 className="min-w-0 flex-1 truncate font-bold text-foreground">{list.name}</h3>
            </div>
            <p className="line-clamp-2 text-sm text-muted-foreground">{list.summary}</p>
            {list.changes.length ? <p className="text-xs font-semibold text-amber-700">{list.changes[0]}</p> : null}
            {list.available < list.products ? <p className="text-xs text-muted-foreground">Hoy no hay {list.products - list.available} de {list.products}.</p> : null}
            <div className="grid gap-2 sm:flex sm:items-center sm:justify-between">
              <span className="text-2xl font-bold tracking-tight tabular-nums">{formatPesos(list.total)}</span>
              <button type="button" disabled={busy !== null || list.available === 0} onClick={() => onRepeat(list.id)} className={`${adminActionButtonPrimary} w-full sm:w-auto`}>
                <Repeat className="h-4 w-4" aria-hidden />
                Repetir
              </button>
            </div>
          </article>
        ))}
      </div>
    </section>
  );
}
