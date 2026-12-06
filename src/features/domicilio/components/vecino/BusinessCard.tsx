import Link from "next/link";
import { Bike, Clock, Store } from "lucide-react";

import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";
import { StatusBadge } from "@/components/admin/StatusBadge";

import { neighborCard } from "@/features/domicilio/constants/neighborClasses";
import { storePath } from "@/features/domicilio/constants/routes";
import { arrivalRange } from "@/features/domicilio/helpers/openStatus";

import type { BusinessCardProps } from "@/features/domicilio/interfaces/neighborComponents";

/** «Cerca de ti»: cover, logo, whether it is open and how long it takes. */
export function BusinessCard({ business }: BusinessCardProps) {
  const { status } = business;
  return (
    <Link href={storePath(business.siteSlug)} className={`${neighborCard} group block overflow-hidden transition-shadow hover:shadow-md`}>
      <div className="relative aspect-video bg-border-soft">
        {business.coverUrl ? (
          <NeighborPhoto src={business.coverUrl} alt="" sizes="(max-width: 640px) 100vw, 380px" className={status.open ? "" : "grayscale"} />
        ) : (
          <Store className="absolute inset-0 m-auto h-10 w-10 text-muted-foreground" aria-hidden />
        )}
        {!status.open && status.detail ? (
          <span className="absolute inset-0 flex items-center justify-center bg-black/45 text-sm font-bold text-white">{status.detail}</span>
        ) : null}
        <BusinessLogo name={business.name} logoUrl={business.logoUrl} color={business.color} className="absolute -bottom-5 left-3 h-12 w-12 text-xs" />
      </div>
      <div className="grid gap-1 px-3 pb-3 pt-7">
        <div className="flex items-center justify-between gap-2">
          <h3 className="truncate text-base font-bold text-foreground">{business.name}</h3>
          <StatusBadge tone={status.open ? "success" : "neutral"} label={status.label} dot={false} compact />
        </div>
        <p className="text-sm text-muted-foreground">{business.giroLabel}</p>
        <p className="flex items-center gap-3 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" aria-hidden />
            {arrivalRange(business.prepMinutes)}
          </span>
          <span className="inline-flex items-center gap-1">
            <Bike className="h-3.5 w-3.5" aria-hidden />
            Envío $0
          </span>
        </p>
      </div>
    </Link>
  );
}
