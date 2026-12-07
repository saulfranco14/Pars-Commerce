import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";
import { StoreMap } from "@/features/domicilio/components/vecino/StoreMap";
import { StatusBadge } from "@/components/admin/StatusBadge";

import { neighborCard, neighborPage, neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";
import { storePath } from "@/features/domicilio/constants/routes";

import type { StoreInfoProps } from "@/features/domicilio/interfaces/neighborComponents";

const HOW_IT_WORKS = [
  { label: "Precio", value: "El mismo de su mostrador" },
  { label: "Envío", value: "$0 por lanzamiento" },
  { label: "Si pesa un poco más", value: "Hasta 10%; si no, te preguntamos" },
];

/** V32: hours, address, how ordering works with it, and its photos. */
export function StoreInfo({ page }: StoreInfoProps) {
  const { business, zone } = page;
  const since = new Date(business.since).toLocaleDateString("es-MX", { month: "long", year: "numeric", timeZone: "America/Mexico_City" });
  return (
    <>
      <NeighborHeader backHref={storePath(business.siteSlug)} title={business.name} />
      <main className={`${neighborPage} grid max-w-2xl gap-5 pb-10 pt-4`}>
        <h1 className="sr-only">Horario y dirección de {business.name}</h1>
        <StoreMap lat={business.lat} lng={business.lng} label={`Ubicación de ${business.name}`} />
        <div>
          <p className="text-base font-bold text-foreground">
            {business.addressText}, {zone.name}
          </p>
          {business.reference ? <p className="text-sm text-muted-foreground">{business.reference}</p> : null}
        </div>

        {page.week.length ? (
          <section className={`${neighborCard} grid gap-1 p-4`} aria-label="Horario">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h2 className="text-base font-bold text-foreground">Horario</h2>
              <StatusBadge tone={business.status.open ? "success" : "neutral"} label={business.status.open ? "Abierto ahora" : "Cerrado ahora"} dot={false} compact />
            </div>
            <dl className="grid">
              {page.week.map((row) => (
                <div key={row.label} className={`flex min-h-9 items-center justify-between gap-3 text-sm ${row.today ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                  <dt>{row.today ? `${row.label} · hoy` : row.label}</dt>
                  <dd className="tabular-nums text-foreground">{row.text}</dd>
                </div>
              ))}
            </dl>
          </section>
        ) : null}

        <section className={`${neighborCard} grid gap-2 p-4`} aria-label="Cómo funciona">
          <h2 className="text-base font-bold text-foreground">Cómo funciona con este negocio</h2>
          <dl className="grid gap-2">
            {HOW_IT_WORKS.map((row) => (
              <div key={row.label} className="flex items-start justify-between gap-4 text-sm">
                <dt className="text-muted-foreground">{row.label}</dt>
                <dd className="text-right font-semibold text-foreground">{row.value}</dd>
              </div>
            ))}
          </dl>
        </section>

        {page.photos.length ? (
          <section className="grid gap-3" aria-label="Fotos">
            <h2 className={neighborSectionTitle}>Fotos</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {page.photos.map((photo) => (
                <div key={photo} className="relative aspect-square overflow-hidden rounded-2xl bg-border-soft">
                  <NeighborPhoto src={photo} alt={`Foto de ${business.name}`} sizes="(max-width: 640px) 50vw, 220px" />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        <p className="text-xs text-muted-foreground">En Tlaco desde {since}.</p>
      </main>
    </>
  );
}
