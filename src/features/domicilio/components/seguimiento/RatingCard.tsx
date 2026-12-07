"use client";

import { Star, ThumbsDown, ThumbsUp } from "lucide-react";

import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { adminActionButtonIcon } from "@/components/admin/actionButtonClasses";

import { neighborCard, neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";

import type { RatingCardProps } from "@/features/domicilio/interfaces/trackingComponents";

const thumb = (on: boolean) => `${adminActionButtonIcon} rounded-full ${on ? "border-accent bg-accent/10 text-accent" : ""}`;

/** V20: stars for the delivery, a thumb for each business. Sent with «Listo». */
export function RatingCard({ request, rating, onChange }: RatingCardProps) {
  const courierName = request.courier?.name.split(" ")[0];
  return (
    <section className={`${neighborCard} grid gap-3 p-4`} aria-label="¿Cómo te fue?">
      <h2 className={neighborSectionTitle}>¿Cómo te fue?</h2>
      {courierName ? (
        <div className="flex items-center gap-2">
          <span className="flex-1 text-sm text-foreground">Entrega de {courierName}</span>
          <div className="flex" role="radiogroup" aria-label={`Entrega de ${courierName}`}>
            {[1, 2, 3, 4, 5].map((score) => (
              <button key={score} type="button" role="radio" aria-checked={rating.courier === score} aria-label={`${score} de 5`} onClick={() => onChange({ ...rating, courier: score })} className="flex h-11 w-9 cursor-pointer items-center justify-center">
                <Star className={`h-6 w-6 ${rating.courier && score <= rating.courier ? "fill-amber-400 text-amber-400" : "text-border"}`} aria-hidden />
              </button>
            ))}
          </div>
        </div>
      ) : null}
      {request.stops.map((stop) => {
        const value = rating.businesses[stop.tenantId];
        const pick = (score: 0 | 1) => onChange({ ...rating, businesses: { ...rating.businesses, [stop.tenantId]: score } });
        return (
          <div key={stop.id} className="flex items-center gap-2">
            <BusinessLogo name={stop.name} logoUrl={stop.logoUrl} color={stop.color} className="h-8 w-8 text-[9px]" />
            <span className="flex-1 truncate text-sm text-foreground">{stop.name}</span>
            <button type="button" aria-pressed={value === 0} aria-label={`No me gustó ${stop.name}`} onClick={() => pick(0)} className={thumb(value === 0)}>
              <ThumbsDown className="h-4 w-4" aria-hidden />
            </button>
            <button type="button" aria-pressed={value === 1} aria-label={`Me gustó ${stop.name}`} onClick={() => pick(1)} className={thumb(value === 1)}>
              <ThumbsUp className="h-4 w-4" aria-hidden />
            </button>
          </div>
        );
      })}
    </section>
  );
}
