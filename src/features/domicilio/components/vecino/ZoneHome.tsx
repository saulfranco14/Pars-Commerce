"use client";

import Link from "next/link";
import { Clock, Heart, Store } from "lucide-react";

import { useZoneHome } from "@/features/domicilio/hooks/useZoneHome";
import { BusinessCard } from "@/features/domicilio/components/vecino/BusinessCard";
import { GiroCircles } from "@/features/domicilio/components/vecino/GiroCircles";
import { LaunchBanner } from "@/features/domicilio/components/vecino/LaunchBanner";
import { ListBar } from "@/features/domicilio/components/vecino/ListBar";
import { MissingBusinessCard } from "@/features/domicilio/components/vecino/MissingBusinessCard";
import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { ProductSheet } from "@/features/domicilio/components/vecino/ProductSheet";
import { ProductTile } from "@/features/domicilio/components/vecino/ProductTile";
import { SavedLists } from "@/features/domicilio/components/vecino/SavedLists";
import { SearchBox } from "@/features/domicilio/components/vecino/SearchBox";
import { ZoneSearchResults } from "@/features/domicilio/components/vecino/ZoneSearchResults";
import { EmptyState } from "@/components/admin/EmptyState";
import { Notification } from "@/components/ui/Notification";

import { neighborCard, neighborChip, neighborPage, neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";
import { requestPath, zonePath } from "@/features/domicilio/constants/routes";

import type { ZoneHomeProps } from "@/features/domicilio/interfaces/neighborComponents";

/** V30/D10: a zone's home, or one giro of it. */
export function ZoneHome({ page, giro }: ZoneHomeProps) {
  const { zone } = page;
  const home = useZoneHome(page, giro?.key ?? null);
  const cover = page.businesses.find((business) => business.coverUrl)?.coverUrl ?? null;
  const closed = zone.status === "armando" ? `Estamos sumando negocios en ${zone.name}. Ya puedes armar tu lista.` : zone.status === "pausada" ? (zone.pauseMessage ?? "Hoy no estamos entregando en esta colonia.") : null;

  return (
    <>
      <NeighborHeader zone={giro ? undefined : zone} backHref={giro ? zonePath(zone.municipioSlug, zone.slug) : undefined} title={giro?.plural}>
        <SearchBox value={home.search.query} onChange={home.search.setQuery} placeholder="Busca pollo, tortillas, tu tienda…" />
      </NeighborHeader>

      <main className={`${neighborPage} grid gap-8 pb-28 pt-4`}>
        <h1 className="sr-only">{giro ? `${giro.plural} a domicilio en ${zone.name}, ${zone.municipio}` : `Tu mandado a domicilio en ${zone.name}, ${zone.municipio}`}</h1>
        {closed ? <Notification tone="info" message={closed} /> : null}
        {home.extras.activeToken ? (
          <Notification tone="info" title="Tienes un pedido en curso" message={<Link href={requestPath(home.extras.activeToken)} className="font-semibold underline">Ver mi pedido</Link>} />
        ) : null}
        {home.extras.error ? <Notification tone="error" message={home.extras.error} /> : null}

        {home.search.searching ? (
          <ZoneSearchResults
            results={home.search.results}
            isLoading={home.search.isLoading}
            error={home.search.error}
            query={home.search.query.trim()}
            zoneId={zone.id}
            onPick={home.pick}
          />
        ) : (
          <>
            {giro ? null : (
              <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
                <LaunchBanner imageUrl={cover} maxStops={zone.maxListStops} />
                <div className="hidden gap-4 lg:grid">
                  {zone.deliveryHours ? (
                    <div className={`${neighborCard} grid content-center gap-1 p-5`}>
                      <Clock className="h-5 w-5 text-accent" aria-hidden />
                      <p className="text-base font-bold text-foreground">{zone.deliveryHours}</p>
                      <p className="text-sm text-muted-foreground">Desde temprano y hasta la cena.</p>
                    </div>
                  ) : null}
                  <MissingBusinessCard zoneId={zone.id} />
                </div>
              </div>
            )}

            <GiroCircles zone={zone} giros={page.giros} activeSlug={giro?.slug} />

            {giro ? null : <SavedLists lists={home.extras.lists} busy={home.extras.busy} onRepeat={(listId) => void home.extras.repeat(listId)} />}

            <div className="flex flex-wrap gap-2">
              {home.hasFavorites ? (
                <button type="button" aria-pressed={home.mineOnly} onClick={home.toggleMineOnly} className={neighborChip(home.mineOnly)}>
                  <Heart className={`h-4 w-4 ${home.mineOnly ? "fill-current" : ""}`} aria-hidden />
                  Mis negocios
                </button>
              ) : null}
              <button type="button" aria-pressed={home.openOnly} onClick={home.toggleOpenOnly} className={neighborChip(home.openOnly)}>
                <Clock className="h-4 w-4" aria-hidden />
                Abierto ahora
              </button>
            </div>

            {home.popular.length ? (
              <section className="grid gap-3">
                <h2 className={neighborSectionTitle}>Lo más pedido{giro ? "" : ` en ${zone.name}`}</h2>
                <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
                  {home.popular.map((product) => (
                    <ProductTile key={product.id} product={product} onPick={home.pick} />
                  ))}
                </div>
              </section>
            ) : null}

            <section className="grid gap-3">
              <h2 className={neighborSectionTitle}>{giro ? giro.plural : "Cerca de ti"}</h2>
              {home.businesses.length ? (
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {home.businesses.map((business) => (
                    <BusinessCard key={business.tenantId} business={business} />
                  ))}
                </div>
              ) : (
                <EmptyState icon={Store} title={home.openOnly ? "Ahora no hay negocios abiertos" : "Todavía no hay negocios aquí"} description="Dinos cuál te falta y lo vamos a visitar." />
              )}
            </section>

            <div className={giro ? "" : "lg:hidden"}>
              <MissingBusinessCard zoneId={zone.id} />
            </div>
          </>
        )}
      </main>

      <ListBar />
      <ProductSheet picked={home.picked} onClose={home.closeSheet} />
    </>
  );
}
