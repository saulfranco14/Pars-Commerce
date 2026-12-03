"use client";

import dynamic from "next/dynamic";

import { useMyPoint } from "@/features/growth/hooks/useMyPoint";
import { adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { buildDirectionsLink, buildMapsNearbyLink, buildMapsSearchLink, buildStreetViewLink } from "@/features/growth/helpers/buildWaLink";
import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { distanceLabel, metersBetween } from "@/features/growth/helpers/leadSearch";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";

import type { LeadPlaceCardProps } from "@/features/growth/interfaces/leadPlace";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-border-soft/60" /> });
const textButton = "inline-flex min-h-11 cursor-pointer items-center text-sm font-semibold text-accent hover:underline focus-visible:outline-2 focus-visible:outline-accent";
const NO_NUMBER = /\bning[uú]n[oa]?\b|\bsin\s+n[uú]mero\b|\bs\/n\b/i;

/** Where it is and how to get there: route, street photo and a name search around the point, plus what to look for. */
export function LeadPlaceCard({ lead, canEdit, onNotFound, onReference }: LeadPlaceCardProps) {
  const me = useMyPoint();
  const point = lead.lat != null && lead.lng != null ? { lat: lead.lat, lng: lead.lng } : null;
  const street = lead.address ? formatBusinessName(lead.address) : "Sin calle registrada";
  const area = [lead.colonia ? formatBusinessName(lead.colonia) : null, zoneByMunicipio(lead.municipio)?.label ?? lead.municipio].filter(Boolean).join(", ");
  const distance = point && me.point ? distanceLabel(metersBetween(me.point, point)) : null;
  const vague = !lead.address || !/\d/.test(lead.address) || NO_NUMBER.test(lead.address);
  const name = formatBusinessName(lead.business_name);

  return (
    <section aria-label="Dónde está" className="grid min-w-0 overflow-hidden rounded-2xl border border-border bg-surface md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)] md:rounded-none md:border-0 md:border-l">
      <div className="h-36 md:h-full md:min-h-60">
        {point ? <PlaceMap pins={[{ id: lead.id, ...point }]} me={me.point} ariaLabel="Mapa con el negocio y dónde estás" className="h-full w-full" /> : <p className="flex h-full items-center justify-center bg-border-soft/50 px-4 text-center text-sm text-muted-foreground">Todavía no tiene punto en el mapa</p>}
      </div>
      <div className="flex flex-col justify-between gap-3 px-4 pb-2 pt-3.5 md:px-5.5 md:py-5">
        <div className="grid gap-1">
          <p className="text-[17px] font-bold leading-snug text-foreground wrap-break-word">{street}</p>
          <p className="text-sm text-muted-foreground">{area}.{distance ? ` A ${distance} de ti.` : ""}</p>
          {lead.reference ? <p className="text-sm text-foreground">{lead.reference}</p> : null}
          {lead.contact_name ? <p className="text-sm text-foreground">Pregunta por {lead.contact_name}.</p> : null}
          {vague && !lead.reference && canEdit ? (
            <p className="mt-1 rounded-xl bg-amber-50 px-2.5 py-1 text-[13px] leading-snug text-amber-800 dark:bg-amber-950/30 dark:text-amber-200">
              Su dirección no trae número.{" "}
              <button type="button" onClick={onReference} className="inline-flex min-h-8 cursor-pointer items-center font-bold underline underline-offset-2">Agrega una referencia</button>
            </p>
          ) : null}
        </div>
        <div>
          <div className="grid grid-cols-3 gap-2">
            <a href={point ? buildDirectionsLink(point.lat, point.lng) : buildMapsSearchLink(lead)} target="_blank" rel="noopener noreferrer" className={`${adminActionButtonPrimary} px-2!`}>Llegar</a>
            {point ? <a href={buildStreetViewLink(point.lat, point.lng)} target="_blank" rel="noopener noreferrer" className={`${adminActionButtonSecondary} px-2!`}>Fachada</a> : null}
            <a href={point ? buildMapsNearbyLink(name, point.lat, point.lng) : buildMapsSearchLink(lead)} target="_blank" rel="noopener noreferrer" className={`${adminActionButtonSecondary} px-2!`}>Buscar</a>
          </div>
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            {canEdit ? <button type="button" onClick={onNotFound} className={textButton}>No lo encontré</button> : null}
            {canEdit && (lead.reference || !vague) ? <button type="button" onClick={onReference} className={textButton}>{lead.reference ? "Cambiar referencia" : "Poner referencia"}</button> : null}
            {point && !me.point ? <button type="button" disabled={me.status === "locating"} onClick={() => void me.locate()} className={textButton}>{me.status === "locating" ? "Buscando…" : "¿Qué tan lejos estoy?"}</button> : null}
          </div>
        </div>
      </div>
    </section>
  );
}
