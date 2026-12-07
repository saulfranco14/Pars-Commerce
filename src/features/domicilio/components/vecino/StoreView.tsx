"use client";

import Link from "next/link";
import { ChevronLeft, ChevronRight, Info, PackageSearch, Store } from "lucide-react";

import { useStoreView } from "@/features/domicilio/hooks/useStoreView";
import { FavoriteChip } from "@/features/domicilio/components/vecino/FavoriteChip";
import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { ListBar } from "@/features/domicilio/components/vecino/ListBar";
import { ListButton } from "@/features/domicilio/components/vecino/ListButton";
import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";
import { ProductRow } from "@/features/domicilio/components/vecino/ProductRow";
import { ProductSheet } from "@/features/domicilio/components/vecino/ProductSheet";
import { SearchBox } from "@/features/domicilio/components/vecino/SearchBox";
import { EmptyState } from "@/components/admin/EmptyState";
import { Notification } from "@/components/ui/Notification";

import { neighborCard, neighborChip, neighborPage, roundOnPhoto } from "@/features/domicilio/constants/neighborClasses";
import { storeInfoPath, zonePath } from "@/features/domicilio/constants/routes";
import { arrivalRange } from "@/features/domicilio/helpers/openStatus";

import type { StoreViewProps } from "@/features/domicilio/interfaces/neighborComponents";

/** V31/D11: one business, its products and what it takes to get them. */
export function StoreView({ page }: StoreViewProps) {
  const { business, zone } = page;
  const view = useStoreView(page);
  const back = zonePath(zone.municipioSlug, zone.slug);
  const facts = [
    { title: business.status.label, detail: business.status.detail ?? "hoy" },
    { title: arrivalRange(business.prepMinutes), detail: "llega" },
    { title: "Envío $0", detail: "por lanzamiento" },
  ];

  return (
    <>
      <div className="sticky top-0 z-30 hidden lg:block">
        <NeighborHeader zone={zone} />
      </div>

      <main className="pb-28 lg:pt-4">
        <div className={`${neighborPage} px-0 lg:px-6`}>
          <div className="relative aspect-video bg-border-soft lg:aspect-auto lg:h-56 lg:overflow-hidden lg:rounded-2xl">
            {business.coverUrl ? (
              <NeighborPhoto src={business.coverUrl} alt="" sizes="(max-width: 1024px) 100vw, 1100px" priority />
            ) : (
              <Store className="absolute inset-0 m-auto h-12 w-12 text-muted-foreground" aria-hidden />
            )}
            <div className="absolute inset-0 hidden bg-linear-to-t from-black/70 to-transparent lg:block" aria-hidden />
            <div className="absolute inset-x-3 top-3 flex justify-between lg:hidden">
              <Link href={back} aria-label="Atrás" className={roundOnPhoto}>
                <ChevronLeft className="h-5 w-5" aria-hidden />
              </Link>
              <ListButton />
            </div>
            <div className="absolute -bottom-7 left-4 flex items-end gap-3 lg:bottom-5 lg:left-6">
              <BusinessLogo name={business.name} logoUrl={business.logoUrl} color={business.color} className="h-16 w-16 text-sm" />
              <div className="hidden pb-1 text-white lg:block" aria-hidden>
                <p className="text-2xl font-bold tracking-tight">{business.name}</p>
                <p className="text-sm text-white/85">
                  {business.giroLabel} · {business.addressText}
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className={`${neighborPage} grid gap-5 pt-10 lg:grid-cols-[280px_1fr] lg:items-start lg:pt-5`}>
          <aside className="grid gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-foreground lg:sr-only">{business.name}</h1>
              <p className="text-sm text-muted-foreground lg:hidden">
                {business.giroLabel} · {business.addressText}
              </p>
            </div>
            <FavoriteChip tenantId={business.tenantId} />
            <dl className="grid grid-cols-3 gap-2 lg:grid-cols-1">
              {facts.map((fact) => (
                <div key={fact.detail} className={`${neighborCard} grid content-center gap-0.5 p-3 text-center lg:flex lg:items-baseline lg:justify-between lg:text-left`}>
                  <dt className="text-sm font-bold text-foreground">{fact.title}</dt>
                  <dd className="text-xs text-muted-foreground">{fact.detail}</dd>
                </div>
              ))}
            </dl>
            <Link href={storeInfoPath(business.siteSlug)} className="flex min-h-12 items-center gap-3 rounded-xl px-1 text-sm font-semibold text-foreground hover:bg-border-soft/60">
              <Info className="h-5 w-5 text-muted-foreground" aria-hidden />
              <span className="flex-1">Horario, dirección y fotos</span>
              <ChevronRight className="h-5 w-5 text-muted-foreground" aria-hidden />
            </Link>
            {!business.status.open ? <Notification tone="info" message={`${business.status.detail ?? "Ahora está cerrado"}. Ya puedes armar tu lista.`} /> : null}
          </aside>

          <section className="grid gap-4" aria-label="Productos">
            <SearchBox value={view.query} onChange={view.setQuery} placeholder={`Buscar en ${business.name}`} />
            {page.subcatalogs.length > 1 ? (
              <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:flex-wrap lg:px-0">
                {page.subcatalogs.map((item) => (
                  <button key={item.id} type="button" aria-pressed={view.section === item.id} onClick={() => view.toggleSection(item.id)} className={`${neighborChip(view.section === item.id)} shrink-0`}>
                    {item.name}
                  </button>
                ))}
              </div>
            ) : null}
            {view.products.length ? (
              <div className="grid divide-y divide-border-soft lg:grid-cols-2 lg:gap-x-6 lg:divide-y-0">
                {view.products.map((product) => (
                  <ProductRow key={product.id} product={product} onPick={view.pick} />
                ))}
              </div>
            ) : (
              <EmptyState icon={PackageSearch} title="No encontramos ese producto" description="Prueba con otra palabra." />
            )}
          </section>
        </div>
      </main>

      <ListBar />
      <ProductSheet picked={view.picked} onClose={view.closeSheet} />
    </>
  );
}
