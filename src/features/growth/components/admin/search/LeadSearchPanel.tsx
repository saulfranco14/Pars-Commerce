"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { createPortal } from "react-dom";
import { LocateFixed, Search } from "lucide-react";

import { useLeadSearch } from "@/features/growth/hooks/useLeadSearch";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { adminActionButtonSecondary, adminActionButtonText } from "@/components/admin/actionButtonClasses";
import { LeadSearchRow } from "@/features/growth/components/admin/search/LeadSearchRow";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { dayWord, distanceLabel, searchState } from "@/features/growth/helpers/leadSearch";
import { PROSPECTING_PATH, leadPath } from "@/features/growth/constants/routes";

import type { LeadSearchFilter, LeadSearchPanelProps } from "@/features/growth/interfaces/leadSearch";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-border-soft/60" /> });
const number = new Intl.NumberFormat("es-MX");
const row = "grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b border-border-soft text-foreground focus-visible:outline-2 focus-visible:outline-accent";

/** The search itself: full screen on a phone, a panel with the map next to the list on a computer. */
export function LeadSearchPanel({ onClose, onAdd }: LeadSearchPanelProps) {
  const router = useRouter();
  const search = useLeadSearch();
  const { me, hits, typed } = search;
  const input = useRef<HTMLInputElement>(null);
  const [mapOpen, setMapOpen] = useState(false);
  useBodyScrollLock(true);

  useEffect(() => {
    const opener = document.activeElement as HTMLElement | null;
    input.current?.focus();
    return () => opener?.focus?.();
  }, []);

  function onKeyDown(event: React.KeyboardEvent) {
    if (event.key === "Escape") onClose();
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      search.move(event.key === "ArrowDown" ? 1 : -1);
    }
    if (event.key === "Enter" && event.target === input.current && typed && search.active) {
      onClose();
      router.push(leadPath(search.active.id));
    }
  }

  const pins = hits.flatMap((hit, index) => (hit.lat != null && hit.lng != null ? [{ id: hit.id, lat: hit.lat, lng: hit.lng, label: String(index + 1), active: hit.id === search.active?.id }] : []));
  const filters: Array<{ value: LeadSearchFilter; label: string; count: number }> = [
    { value: "todos", label: "Todos", count: search.total },
    { value: "contactados", label: "Ya les escribí", count: search.contacted },
    { value: "nuevos", label: "Sin contactar", count: search.total - search.contacted },
  ];
  const map = <PlaceMap pins={pins} me={me.point} onPick={search.setActive} ariaLabel="Mapa con los resultados numerados" className="h-full w-full" />;

  return createPortal(
    <div role="dialog" aria-modal="true" aria-label="Buscar negocio" onKeyDown={onKeyDown} onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }} className="press-feedback fixed inset-0 z-50 flex flex-col bg-surface md:items-center md:bg-foreground/30 md:px-6 md:pb-6 md:pt-5">
      <div className="flex min-h-0 w-full flex-1 flex-col md:max-h-[min(46rem,100%)] md:max-w-6xl md:flex-none md:overflow-hidden md:rounded-3xl md:bg-surface md:shadow-2xl">
        <div className="flex items-center gap-2 border-b border-border px-4 py-3 pt-[max(0.75rem,env(safe-area-inset-top))]">
          <label className="relative block min-w-0 flex-1">
            <span className="sr-only">Buscar negocio</span>
            <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <input
              ref={input}
              type="search"
              value={search.text}
              onChange={(event) => search.setText(event.target.value)}
              placeholder="Nombre, calle, colonia o teléfono"
              autoComplete="off"
              enterKeyHint="search"
              className="input-form min-h-13 w-full rounded-2xl border-2 border-accent bg-surface pl-11 pr-3 text-[17px] font-medium text-foreground outline-none"
            />
          </label>
          <button type="button" onClick={onClose} className={`${adminActionButtonText} px-2 text-[15px]`}>Cerrar</button>
        </div>

        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain md:flex md:overflow-hidden">
          {!typed ? (
            <div className="min-w-0 md:flex-1 md:overflow-y-auto">
              <section aria-label="Cerca de ti" className="bg-accent/8 px-4 pb-2 pt-4 md:px-5">
                <h2 className="pb-1 text-lg font-extrabold text-foreground">Cerca de ti ahora</h2>
                {me.point ? (
                  hits.length ? hits.map((hit) => (
                    <Link key={hit.id} href={leadPath(hit.id)} onClick={onClose} className={row}>
                      <span className="min-w-0">
                        <span className="block truncate text-base font-bold">{formatBusinessName(hit.business_name)}</span>
                        <span className="block truncate text-sm text-muted-foreground">{searchState(hit)}</span>
                      </span>
                      <b className="text-base tabular-nums">{distanceLabel(hit.distance_m)}</b>
                    </Link>
                  )) : <p className="py-3 text-sm text-muted-foreground">{search.searching ? "Buscando…" : "No hay negocios de tu lista a 600 m de aquí."}</p>
                ) : (
                  <div className="grid justify-items-start gap-2 py-2">
                    <p className="text-sm text-muted-foreground">{me.status === "denied" ? "No pudimos leer tu ubicación. Revisa el permiso del navegador." : "Comparte tu ubicación para ver qué negocios tienes a unos pasos."}</p>
                    <button type="button" disabled={me.status === "locating"} onClick={() => void me.locate()} className={`${adminActionButtonSecondary} w-full sm:w-auto`}>
                      <LocateFixed className="h-4 w-4" aria-hidden />{me.status === "locating" ? "Buscando…" : "Ubicarme"}
                    </button>
                  </div>
                )}
                <Link href={`${PROSPECTING_PATH}?vista=mapa`} onClick={onClose} className="inline-flex min-h-12 items-center text-[15px] font-bold text-accent">Ver mapa</Link>
              </section>
              {search.recent.length ? (
                <section aria-label="Últimos que abriste" className="px-4 py-4 md:px-5">
                  <h2 className="pb-1 text-lg font-extrabold text-foreground">Últimos que abriste</h2>
                  {search.recent.map((lead) => (
                    <Link key={lead.id} href={leadPath(lead.id)} onClick={onClose} className={row}>
                      <span className="min-w-0">
                        <span className="block truncate text-base font-bold">{lead.name}</span>
                        <span className="block truncate text-sm text-muted-foreground">{lead.place}</span>
                      </span>
                      <span className="text-sm text-muted-foreground first-letter:uppercase">{dayWord(lead.at)}</span>
                    </Link>
                  ))}
                </section>
              ) : null}
            </div>
          ) : (
            <div className="min-w-0 md:flex-1 md:overflow-y-auto">
              <div role="group" aria-label="Cuáles ver" className="flex flex-wrap gap-2 px-4 py-3 md:px-5">
                {filters.map((item) => (
                  <button key={item.value} type="button" aria-pressed={search.filter === item.value} onClick={() => search.setFilter(item.value)} className={`min-h-10 cursor-pointer rounded-full border px-3.5 text-sm font-semibold ${search.filter === item.value ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-foreground hover:border-foreground/40"}`}>
                    {item.label}{search.loaded ? <span className="tabular-nums"> {number.format(item.count)}</span> : null}
                  </button>
                ))}
              </div>
              {mapOpen && pins.length ? <div className="h-64 md:hidden">{map}</div> : null}
              <p aria-live="polite" className="px-4 pb-2 text-sm text-muted-foreground md:px-5">
                {search.error ? "No pudimos buscar. Revisa tu conexión."
                  : search.searching && !hits.length ? "Buscando…"
                  : !hits.length ? "Nada con esas palabras. Prueba solo con la calle o con el nombre."
                  : search.total > hits.length ? `Los ${hits.length} ${me.point ? "más cercanos" : "primeros"} de ${number.format(search.total)}. Escribe otra palabra para acercarte.`
                  : `${hits.length === 1 ? "1 negocio" : `${hits.length} negocios`}${me.point && hits.length > 1 ? ", primero los más cercanos" : ""}`}
                {!me.point && hits.length > 1 ? <button type="button" disabled={me.status === "locating"} onClick={() => void me.locate()} className="ml-1.5 inline-flex min-h-8 cursor-pointer items-center font-semibold text-accent">{me.status === "locating" ? "Buscando…" : "Ordenar por cercanía"}</button> : null}
              </p>
              <ul>
                {hits.map((hit, index) => (
                  <LeadSearchRow
                    key={hit.id}
                    hit={hit}
                    words={search.words}
                    position={index + 1}
                    active={hit.id === search.active?.id}
                    onActive={() => search.setActive(hit.id)}
                    onOpen={onClose}
                    onMap={() => { search.setActive(hit.id); setMapOpen(true); }}
                  />
                ))}
              </ul>
              <div className="grid gap-2.5 border-t border-border-soft px-4 py-4 sm:flex sm:items-center sm:justify-between md:px-5">
                <p className="text-[15px] text-foreground">¿No está en la lista?</p>
                <button type="button" onClick={() => onAdd(search.text.trim())} className={`${adminActionButtonSecondary} w-full sm:w-auto`}>Agregar</button>
              </div>
            </div>
          )}
          {pins.length ? <div className="hidden w-2/5 shrink-0 border-l border-border-soft md:block">{map}</div> : null}
        </div>
      </div>
    </div>,
    document.body,
  );
}
