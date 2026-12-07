import Link from "next/link";
import { Store } from "lucide-react";

import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";

import { giroPath, zonePath } from "@/features/domicilio/constants/routes";

import type { GiroCirclesProps } from "@/features/domicilio/interfaces/neighborComponents";

/** One round photo per giro the zone has; the active one goes back to the whole zone. */
export function GiroCircles({ zone, giros, activeSlug }: GiroCirclesProps) {
  if (giros.length === 0) return null;
  return (
    <nav aria-label="Qué buscas" className="grid grid-cols-4 gap-x-2 gap-y-4 sm:grid-cols-8">
      {giros.map((giro) => {
        const active = giro.slug === activeSlug;
        return (
          <Link
            key={giro.key}
            href={active ? zonePath(zone.municipioSlug, zone.slug) : giroPath(zone.municipioSlug, zone.slug, giro.slug)}
            aria-current={active ? "page" : undefined}
            className="group grid justify-items-center gap-1.5 text-center"
          >
            <span className={`relative flex h-16 w-16 items-center justify-center overflow-hidden rounded-full bg-border-soft ring-offset-2 transition-shadow sm:h-20 sm:w-20 ${active ? "ring-2 ring-accent" : "group-hover:ring-2 group-hover:ring-border"}`}>
              {giro.imageUrl ? <NeighborPhoto src={giro.imageUrl} alt="" sizes="80px" /> : <Store className="h-6 w-6 text-muted-foreground" aria-hidden />}
            </span>
            <span className={`text-xs font-semibold ${active ? "text-accent" : "text-foreground"}`}>{giro.label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
