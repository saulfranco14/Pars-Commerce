"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";

import { adminActionButtonIcon, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { buildDirectionsLink, buildMapsSearchLink } from "@/features/growth/helpers/buildWaLink";
import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { distanceLabel, highlight, searchAction, searchState } from "@/features/growth/helpers/leadSearch";
import { leadPath } from "@/features/growth/constants/routes";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";

import type { LeadSearchRowProps } from "@/features/growth/interfaces/leadSearch";

function Marked({ text, words }: { text: string; words: string[] }) {
  return highlight(text, words).map((part, index) => (part.match ? <mark key={index} className="rounded-sm bg-amber-200 text-inherit dark:bg-amber-400/40">{part.text}</mark> : <span key={index}>{part.text}</span>));
}

/** One match: who, where, how far and where it stands, with the route and its next move. */
export function LeadSearchRow({ hit, words, position, active, onActive, onOpen, onMap }: LeadSearchRowProps) {
  const name = formatBusinessName(hit.business_name);
  const zone = zoneByMunicipio(hit.municipio)?.label ?? hit.municipio;
  const address = [hit.address ? formatBusinessName(hit.address) : null, hit.colonia ? formatBusinessName(hit.colonia) : null, zone].filter(Boolean).join(", ");
  const distance = distanceLabel(hit.distance_m);
  const action = searchAction(hit);
  const route = hit.lat != null && hit.lng != null ? buildDirectionsLink(hit.lat, hit.lng) : buildMapsSearchLink(hit);

  return (
    <li onMouseEnter={onActive} className={`grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-t border-border-soft px-4 py-3.5 md:grid-cols-[2.25rem_minmax(0,1fr)_auto] md:px-5 ${active ? "md:bg-accent/8" : ""}`}>
      <span aria-hidden className={`hidden h-8.5 w-8.5 items-center justify-center rounded-full text-[15px] font-extrabold md:flex ${active ? "bg-accent text-accent-foreground" : "bg-foreground text-background"}`}>{position}</span>
      <Link href={leadPath(hit.id)} onClick={onOpen} onFocus={onActive} className="min-w-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
        <span className="block text-[17px] font-bold leading-snug text-foreground wrap-break-word"><Marked text={name} words={words} /></span>
        <span className="block text-[15px] leading-snug text-muted-foreground"><Marked text={address} words={words} /></span>
        {hit.reference ? <span className="block text-sm leading-snug text-muted-foreground">{hit.reference}</span> : null}
        <span className={`block pt-0.5 text-sm ${action.main ? "font-semibold text-accent" : "text-muted-foreground"}`}>
          {distance ? <b className="font-bold text-foreground">A {distance}. </b> : null}{searchState(hit)}
        </span>
      </Link>
      <div className="flex gap-2">
        {onMap && hit.lat != null ? (
          <button type="button" onClick={onMap} aria-label={`Ver ${name} en el mapa`} className={`${adminActionButtonIcon} md:hidden`}><MapPin className="h-4.5 w-4.5" aria-hidden /></button>
        ) : null}
        <a href={route} target="_blank" rel="noopener noreferrer" className={`${adminActionButtonSecondary} hidden! md:inline-flex!`}>Llegar</a>
        {action.kind === "call" ? (
          <a href={`tel:${hit.phone_e164}`} className={`${adminActionButtonSecondary} hidden! md:inline-flex!`}>{action.label}</a>
        ) : (
          <Link href={leadPath(hit.id)} onClick={onOpen} className={`${action.main ? adminActionButtonPrimary : adminActionButtonSecondary} hidden! md:inline-flex!`}>{action.label}</Link>
        )}
      </div>
    </li>
  );
}
