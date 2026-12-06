import { Phone } from "lucide-react";

import { adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { VEHICLE_LABEL } from "@/features/domicilio/constants/delivery";
import { neighborCard } from "@/features/domicilio/constants/neighborClasses";

import type { CourierCardProps } from "@/features/domicilio/interfaces/trackingComponents";

/** Who brings it: initials, vehicle and plates; «Llamar» only where the phone may be shown. */
export function CourierCard({ courier, detail, phone }: CourierCardProps) {
  return (
    <div className={`${neighborCard} flex items-center gap-3 p-4`}>
      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-accent/10 text-sm font-bold text-accent">{courier.initials}</span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="truncate font-semibold text-foreground">{courier.name}</span>
        <span className="truncate text-sm text-muted-foreground">
          {detail ?? `Va ${VEHICLE_LABEL[courier.vehicle]}`}
          {courier.plates ? ` · ${courier.plates}` : ""}
        </span>
      </span>
      {phone ? (
        <a href={`tel:${phone}`} className={adminActionButtonSecondary}>
          <Phone className="h-4 w-4" aria-hidden />
          Llamar
        </a>
      ) : null}
    </div>
  );
}
