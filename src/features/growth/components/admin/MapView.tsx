"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useState } from "react";
import useSWR from "swr";
import { Footprints, LocateFixed, MapPin, Search } from "lucide-react";

import { useGrowthMe } from "@/features/growth/hooks/useGrowthMe";
import { useProspectMap } from "@/features/growth/hooks/useProspectMap";
import { useTodayRoute } from "@/features/growth/hooks/useTodayRoute";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { MAP_NEUTRAL, MAP_SERIES, STAGE_MAP_GROUP } from "@/features/growth/constants/mapColors";
import { leadPath, visitPath } from "@/features/growth/constants/routes";
import { giroCopy } from "@/features/growth/constants/giroCopy";
import { mapSearchKey } from "@/features/growth/services/growthClient";
import { startQueue } from "@/features/growth/services/leadQueue";
import { swrFetcher } from "@/lib/swrFetcher";

import type { MapColorMode, MapLegendItem, MapPoint, MapViewProps } from "@/features/growth/interfaces/map";

const ProspectMap = dynamic(() => import("@/features/growth/components/admin/ProspectMap"), {
  ssr: false,
  loading: () => <LoadingBlock message="Cargando el mapa…" variant="skeleton" />,
});

// Only the top few: the side panel must fit next to the map without its own scroll.
const GAP_PREVIEW = 3;

const MODES = [
  { value: "estado", label: "Por estado" },
  { value: "persona", label: "Por persona" },
  { value: "telefono", label: "Con teléfono" },
];

function legend(points: MapPoint[], colorOf: (point: MapPoint) => string, labelOf: (point: MapPoint) => string): MapLegendItem[] {
  const groups = new Map<string, MapLegendItem>();
  for (const point of points) {
    const label = labelOf(point);
    const item = groups.get(label) ?? { label, color: colorOf(point), count: 0 };
    item.count += 1;
    groups.set(label, item);
  }
  return [...groups.values()].sort((a, b) => b.count - a.count);
}

/** Where the team has worked, what is left, whose zone is whose, and today's visiting route. */
export function MapView({ giro, owner, people, q }: MapViewProps) {
  const { actor } = useGrowthMe();
  const map = useProspectMap({ giro, owner });
  const route = useTodayRoute();
  const routeOnMap = route.stops.flatMap((stop) => (stop.lat != null && stop.lng != null ? [{ id: stop.id, name: stop.name, lat: stop.lat, lng: stop.lng }] : []));
  const [mode, setMode] = useState<MapColorMode>("estado");
  const [focus, setFocus] = useState<MapPoint | null>(null);
  const term = q?.trim() ?? "";
  const { data: matches, isLoading: searching } = useSWR<MapPoint[]>(term.length >= 2 ? mapSearchKey(term) : null, swrFetcher, { keepPreviousData: true });
  const points = map.result?.points ?? [];
  const personColor = new Map(people.map((member, index) => [member.user_id, MAP_SERIES[index % MAP_SERIES.length]]));
  const personName = new Map(people.map((member) => [member.user_id, member.user_id === actor?.userId ? "Tú" : member.display_name]));

  const colorOf = (point: MapPoint) =>
    mode === "estado" ? STAGE_MAP_GROUP[point.stage].color
    : mode === "persona" ? (point.owner_user_id ? personColor.get(point.owner_user_id) ?? MAP_SERIES[0] : MAP_NEUTRAL)
    : point.has_phone ? MAP_SERIES[0] : MAP_NEUTRAL;
  const labelOf = (point: MapPoint) =>
    mode === "estado" ? STAGE_MAP_GROUP[point.stage].label
    : mode === "persona" ? (point.owner_user_id ? personName.get(point.owner_user_id) ?? "Otra persona" : "Sin asignar")
    : point.has_phone ? "Con teléfono" : "Sin teléfono";

  const touched = points.filter((point) => point.stage !== "nuevo" && point.stage !== "sin_contacto").length;
  const gaps = [...points.filter((point) => !point.owner_user_id && point.colonia).reduce((acc, point) => {
    const key = `${point.colonia}|${point.municipio}`;
    acc.set(key, (acc.get(key) ?? 0) + 1);
    return acc;
  }, new Map<string, number>())].sort((a, b) => b[1] - a[1]).slice(0, GAP_PREVIEW);

  return (
    <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="grid min-w-0 gap-3">
        {term.length >= 2 ? (
          <section className="grid gap-2 rounded-2xl border border-border bg-surface p-3" aria-label="Resultados de la búsqueda">
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-foreground">
              <Search className="h-4 w-4 text-muted-foreground" aria-hidden />
              {searching && !matches ? "Buscando…" : matches?.length ? `Toca uno para ir a él en el mapa (${matches.length})` : `Nada con ubicación para «${term}»`}
            </p>
            {matches?.length ? (
              <ul className="grid gap-1 sm:grid-cols-2">
                {matches.map((point) => (
                  <li key={point.id}>
                    <button
                      type="button"
                      onClick={() => setFocus(point)}
                      aria-pressed={focus?.id === point.id}
                      className={`grid w-full gap-0.5 rounded-xl px-3 py-2 text-left transition-colors ${focus?.id === point.id ? "bg-accent/10" : "hover:bg-border-soft/50"}`}
                    >
                      <span className="truncate text-sm font-semibold text-foreground">{formatBusinessName(point.business_name)}</span>
                      <span className="truncate text-xs text-muted-foreground">{giroCopy(point.giro).label} · {point.colonia ? formatBusinessName(point.colonia) : point.municipio} · {STAGE_MAP_GROUP[point.stage].label}</span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : null}
          </section>
        ) : null}
        <FilterTabs tabs={MODES} activeValue={mode} onTabChange={(value) => setMode(value as MapColorMode)} ariaLabel="Colorear por" />
        <ProspectMap points={points} route={routeOnMap} colorOf={colorOf} onBoundsChange={map.setBounds} focus={focus} />
        <p className="text-xs text-muted-foreground">
          {map.result ? `Mostrando ${points.length.toLocaleString("es-MX")} de ${map.result.total.toLocaleString("es-MX")} negocios en esta zona; acerca el mapa para ver todos.` : "Cargando negocios…"}
        </p>
      </div>

      <aside className="grid min-w-0 content-start gap-3 *:min-w-0">
        <section className="grid gap-2 rounded-2xl border border-border bg-surface p-3">
          <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">En pantalla</p>
          <ul className="grid grid-cols-2 gap-x-3 gap-y-1 text-[13px]">
            {legend(points, colorOf, labelOf).map((item) => (
              <li key={item.label} className="flex min-w-0 items-center justify-between gap-1.5">
                <span className="inline-flex min-w-0 items-center gap-1.5 text-foreground"><span className="h-2 w-2 shrink-0 rounded-full" style={{ background: item.color }} aria-hidden /><span className="truncate">{item.label}</span></span>
                <b className="tabular-nums text-foreground">{item.count.toLocaleString("es-MX")}</b>
              </li>
            ))}
          </ul>
          {points.length ? <p className="text-xs text-muted-foreground">{touched.toLocaleString("es-MX")} ya tienen contacto ({Math.round((touched / points.length) * 100)} %).</p> : null}
        </section>

        <section className="grid gap-2 rounded-2xl border border-border bg-surface p-3">
          <div className="flex items-baseline justify-between gap-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Ruta de hoy</p>
            <span className="text-xs text-muted-foreground">{route.stops.length ? `${route.stops.length} paradas` : "Los 8 más cercanos"}</span>
          </div>
          {map.routeState === "error" && map.routeError ? <Notification tone="error" message={map.routeError} /> : null}
          {route.stops.length ? (
            <>
              <ol className="grid gap-1 text-[13px]">
                {route.stops.map((stop, index) => (
                  <li key={stop.id} className="flex items-center gap-2">
                    <span className="flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full bg-foreground text-[10px] font-bold text-background">{index + 1}</span>
                    <Link href={leadPath(stop.id)} className="min-w-0 truncate font-semibold text-foreground hover:underline">{stop.name}</Link>
                  </li>
                ))}
              </ol>
              <div className={actionPair}>
                <button type="button" onClick={route.clear} className={adminActionButtonSecondary}>Quitar</button>
                <Link href={visitPath(route.stops[0].id)} onClick={() => startQueue("Ruta de hoy", route.stops.map((stop) => ({ id: stop.id, name: stop.name })))} className={adminActionButtonPrimary}>
                  <Footprints className="h-4 w-4" aria-hidden />Empezar
                </Link>
              </div>
            </>
          ) : (
            <button type="button" disabled={map.routeState === "locating"} onClick={map.planRoute} className={adminActionButtonPrimary}>
              <LocateFixed className="h-4 w-4" aria-hidden />{map.routeState === "locating" ? "Buscando dónde estás…" : "Armar mi ruta"}
            </button>
          )}
        </section>

        {gaps.length ? (
          <section className="grid gap-2 rounded-2xl border border-border bg-surface p-3">
            <div className="flex items-baseline justify-between gap-2">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Colonias sin dueño</p>
              <span className="text-xs text-muted-foreground">Nadie las trabaja</span>
            </div>
            <ul className="grid gap-1 text-[13px]">
              {gaps.map(([key, count]) => {
                const [colonia, municipio] = key.split("|");
                return (
                  <li key={key} className="flex min-w-0 items-center justify-between gap-2">
                    <span className="inline-flex min-w-0 items-center gap-1.5 text-foreground"><MapPin className="h-3.5 w-3.5 shrink-0 text-muted-foreground" aria-hidden /><span className="truncate">{formatBusinessName(colonia)}, {municipio}</span></span>
                    <b className="tabular-nums">{count}</b>
                  </li>
                );
              })}
            </ul>
          </section>
        ) : null}
      </aside>
    </div>
  );
}
