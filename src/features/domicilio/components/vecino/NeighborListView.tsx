"use client";

import Link from "next/link";
import { Minus, Plus, ShoppingBasket, Trash2 } from "lucide-react";

import { useListView } from "@/features/domicilio/hooks/useListView";
import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { EmptyState } from "@/components/admin/EmptyState";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { adminActionButtonIcon, pageSecondaryAction } from "@/components/admin/actionButtonClasses";

import { MAX_PIECES, lineDetail } from "@/features/domicilio/helpers/listLine";
import { bigPrimary, neighborCard, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { CHECKOUT_PATH, DOMICILIO_PATH, storePath } from "@/features/domicilio/constants/routes";
import { formatPesos } from "@/features/qr/helpers/format";

const stepper = `${adminActionButtonIcon} rounded-full`;

/** Mi lista: every business with what the neighbor asked of it, and the total. */
export function NeighborListView() {
  const view = useListView();
  const { list } = view;

  return (
    <>
      <NeighborHeader backHref={DOMICILIO_PATH} title="Mi lista" />
      <main className={`${neighborPage} grid max-w-2xl gap-5 pb-8 pt-4`}>
        <h1 className="sr-only">Mi lista</h1>
        {view.error ? <Notification tone="error" message={view.error} /> : null}
        {view.actionError ? <Notification tone="error" message={view.actionError} /> : null}
        {!view.ready || view.isLoading ? <LoadingBlock variant="skeleton" /> : null}

        {view.ready && !view.isLoading && list.count === 0 ? (
          <EmptyState
            icon={ShoppingBasket}
            title="Tu lista está vacía"
            description="Agrega lo que necesitas de los negocios de tu colonia."
            action={
              <Link href={DOMICILIO_PATH} className={pageSecondaryAction}>
                Buscar
              </Link>
            }
          />
        ) : null}

        {list.count > 0 ? (
          <>
            <div className="text-center">
              <p className="text-5xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(list.total)}</p>
              <p className="mt-1 text-sm text-muted-foreground">Al precio de cada mostrador · Envío $0 por lanzamiento</p>
            </div>

            {list.businesses.map((business) => (
              <section key={business.tenantId} className={`${neighborCard} grid gap-1 p-4`} aria-label={business.name}>
                <header className="flex items-center gap-3 pb-2">
                  <BusinessLogo name={business.name} logoUrl={business.logoUrl} color={business.color} className="h-9 w-9 text-[10px]" />
                  <Link href={business.siteSlug ? storePath(business.siteSlug) : DOMICILIO_PATH} className="min-w-0 flex-1 truncate text-base font-bold text-foreground hover:underline">
                    {business.name}
                  </Link>
                  <span className="text-base font-bold tabular-nums text-foreground">{formatPesos(business.subtotal)}</span>
                </header>
                <ul className="grid divide-y divide-border-soft">
                  {business.lines.map((line) => {
                    const busy = view.busy === line.id;
                    const detail = lineDetail(line);
                    return (
                      <li key={line.id} className={`flex items-center gap-3 py-3 ${busy ? "opacity-60" : ""}`} aria-busy={busy}>
                        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-border-soft">
                          {line.imageUrl ? <NeighborPhoto src={line.imageUrl} alt="" sizes="48px" /> : null}
                        </span>
                        <span className="grid min-w-0 flex-1 gap-0.5">
                          <span className="truncate text-sm font-semibold text-foreground">{line.name}</span>
                          {detail ? <span className="truncate text-xs text-muted-foreground">{detail}</span> : null}
                          {line.note ? <span className="truncate text-xs italic text-muted-foreground">«{line.note}»</span> : null}
                          <span className="flex items-center gap-2 pt-1">
                            <button type="button" disabled={busy} onClick={() => void (line.quantity <= 1 ? view.remove(line.id) : view.setQuantity(line.id, line.quantity - 1))} aria-label={line.quantity <= 1 ? `Quitar ${line.name}` : "Uno menos"} className={stepper}>
                              {line.quantity <= 1 ? <Trash2 className="h-4 w-4" aria-hidden /> : <Minus className="h-4 w-4" aria-hidden />}
                            </button>
                            <span className="min-w-6 text-center text-sm font-bold tabular-nums">{line.quantity}</span>
                            <button type="button" disabled={busy || line.quantity >= MAX_PIECES} onClick={() => void view.setQuantity(line.id, line.quantity + 1)} aria-label="Uno más" className={stepper}>
                              <Plus className="h-4 w-4" aria-hidden />
                            </button>
                          </span>
                        </span>
                        <span className="self-start text-sm font-bold tabular-nums text-foreground">{formatPesos(line.total)}</span>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </>
        ) : null}
      </main>
      {list.count > 0 ? (
        <StickyFooter>
          <Link href={CHECKOUT_PATH} className={bigPrimary}>
            Continuar
          </Link>
        </StickyFooter>
      ) : null}
    </>
  );
}
