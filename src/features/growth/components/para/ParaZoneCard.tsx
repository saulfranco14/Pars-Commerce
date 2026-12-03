"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";

import { adminActionButtonIcon, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import type { ParaZoneCardProps } from "@/features/growth/interfaces/paraAds";

/** How many of its giro are around: the hook to save the ads and see the zone report. */
export function ParaZoneCard({ zone, href, onOpen }: ParaZoneCardProps) {
  return (
    <section data-para-section="zona" className="flex items-center gap-4 rounded-2xl border border-border bg-surface p-3.5 lg:p-5">
      <span className="text-4xl font-bold tracking-tight text-accent tabular-nums lg:text-5xl">{zone.within500}</span>
      <div className="grid min-w-0 flex-1 gap-2">
        <p className="text-sm text-foreground">
          {zone.plural} a 500 m de usted. <span className="font-semibold">Vea su reporte de zona gratis.</span>
        </p>
        <div className="hidden lg:block">
          <Link href={href} data-para-action="claim:intro" onClick={onOpen} className={adminActionButtonSecondary}>
            <MapPin className="h-4 w-4" aria-hidden />
            Ver reporte
          </Link>
        </div>
      </div>
      <Link href={href} data-para-action="claim:intro" onClick={onOpen} aria-label="Ver reporte de zona" className={`${adminActionButtonIcon} lg:hidden`}>
        <MapPin className="h-4.5 w-4.5" aria-hidden />
      </Link>
    </section>
  );
}
