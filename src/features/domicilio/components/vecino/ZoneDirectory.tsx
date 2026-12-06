import Link from "next/link";
import { ChevronRight, MapPin } from "lucide-react";

import { neighborCard } from "@/features/domicilio/constants/neighborClasses";
import { zonePath } from "@/features/domicilio/constants/routes";

import type { ZoneDirectoryProps } from "@/features/domicilio/interfaces/neighborComponents";

/** Colonias grouped by municipio, each with how many businesses deliver there. */
export function ZoneDirectory({ zones }: ZoneDirectoryProps) {
  const municipios = [...new Set(zones.map((zone) => zone.municipio))];
  return (
    <div className="grid gap-6">
      {municipios.map((municipio) => (
        <section key={municipio} className="grid gap-3" aria-label={municipio}>
          <h2 className="text-lg font-bold tracking-tight text-foreground">{municipio}</h2>
          <ul className={`${neighborCard} grid divide-y divide-border-soft`}>
            {zones
              .filter((zone) => zone.municipio === municipio)
              .map((zone) => (
                <li key={zone.id}>
                  <Link href={zonePath(zone.municipioSlug, zone.slug)} className="flex min-h-16 items-center gap-3 px-4 hover:bg-border-soft/40">
                    <MapPin className="h-5 w-5 shrink-0 text-accent" aria-hidden />
                    <span className="grid min-w-0 flex-1">
                      <span className="truncate text-base font-bold text-foreground">{zone.name}</span>
                      <span className="text-sm text-muted-foreground">
                        {zone.businessCount === 1 ? "1 negocio" : `${zone.businessCount} negocios`}
                        {zone.status === "abierta" ? "" : " · pronto"}
                      </span>
                    </span>
                    <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
                  </Link>
                </li>
              ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
