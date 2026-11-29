import Link from "next/link";
import { ExternalLink, MapPin, Store, Users } from "lucide-react";

import { pageSecondaryAction } from "@/components/admin/actionButtonClasses";

import { ATTRACTOR_LABEL } from "@/features/ventas/constants/weekReportLabels";
import { oneInEvery } from "@/features/zona/helpers/zoneOpinions";
import { formatPeso } from "@/lib/formatPeso";

import type { DailyMinimum, SalesNumbers } from "@/features/ventas/interfaces/weekReport";
import type { ZonePoint, ZoneSnapshot } from "@/features/zona/interfaces/zone";

const MAP_RADIUS_M = 1000;
/** A count that may be missing; a missing one reads «—», never zero. */
const number = (value: number | null | undefined) => (value == null ? "—" : value.toLocaleString("es-MX"));
const approx = (value: number | null | undefined) => (value == null ? "—" : `~${number(value)}`);

/** Same-giro businesses within 1 km around the business, drawn to scale. */
function ZoneMap({ points }: { points: ZonePoint[] }) {
  const scale = (value: number) => 150 + (value / MAP_RADIUS_M) * 140;
  return (
    <figure className="grid gap-2">
      <svg viewBox="0 0 300 300" className="aspect-square w-full max-w-xs justify-self-center rounded-2xl bg-border-soft/60" role="img" aria-label={`${points.length} negocios de su giro a menos de 1 km`}>
        <circle cx="150" cy="150" r="140" fill="none" className="stroke-accent/40" strokeDasharray="4 4" />
        <circle cx="150" cy="150" r="70" fill="none" className="stroke-accent/40" strokeDasharray="4 4" />
        <text x="150" y="76" textAnchor="middle" className="fill-muted-foreground text-[10px]">500 m</text>
        <text x="150" y="6" dy="10" textAnchor="middle" className="fill-muted-foreground text-[10px]">1 km</text>
        {points.map((point, index) => (
          <circle key={index} cx={scale(point.dx)} cy={scale(-point.dy)} r="4.5" className="fill-muted-foreground/70" />
        ))}
        <circle cx="150" cy="150" r="7" className="fill-accent stroke-surface" strokeWidth="2.5" />
      </svg>
      <figcaption className="flex flex-wrap justify-center gap-x-4 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-accent" />Usted</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-full bg-muted-foreground/70" />Su mismo giro (DENUE)</span>
      </figcaption>
    </figure>
  );
}

function Fact({ value, label }: { value: string; label: string }) {
  return (
    <div className="grid gap-0.5 rounded-2xl bg-border-soft/60 p-3">
      <span className="text-lg font-bold tabular-nums text-foreground">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

interface WeekReportZoneProps {
  zone: ZoneSnapshot | null;
  located: boolean;
  tenantSlug: string;
  sales: SalesNumbers;
  minimum: DailyMinimum | null;
}

/** Su zona y la gente que puede llegar: DENUE, Censo 2020, Censos Económicos y Google Maps. */
export function WeekReportZone({ zone, located, tenantSlug, sales, minimum }: WeekReportZoneProps) {
  if (!located || !zone) {
    return (
      <section className="grid gap-3 rounded-3xl border border-border bg-surface p-4 sm:p-6">
        <h3 className="inline-flex items-center gap-2 text-base font-bold text-foreground"><MapPin className="h-4 w-4 text-accent" aria-hidden />Su zona</h3>
        <p className="text-sm text-muted-foreground">Agregue la dirección de su negocio y cada lunes le decimos cuántos negocios como el suyo hay cerca, cuánta gente vive alrededor y si abrió alguien nuevo.</p>
        <Link href={`/dashboard/${encodeURIComponent(tenantSlug)}/configuracion?tab=cobros`} className={pageSecondaryAction}>
          <MapPin className="h-4 w-4" aria-hidden />
          Dirección
        </Link>
      </section>
    );
  }
  const summary = zone.summary;
  const salesNeeded = minimum && sales.ticket ? Math.ceil(minimum.dailyMinimum / sales.ticket) : null;
  const share = summary && salesNeeded ? oneInEvery(summary.people500 ?? 0, salesNeeded) : null;

  return (
    <section className="grid gap-4 rounded-3xl border border-border bg-surface p-4 sm:p-6">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="inline-flex items-center gap-2 text-base font-bold text-foreground"><MapPin className="h-4 w-4 text-accent" aria-hidden />Su zona{zone.municipio ? ` · ${zone.municipio}` : ""}</h3>
        <span className="text-xs text-muted-foreground">INEGI y Google Maps</span>
      </div>

      {zone.newPlaces.length ? (
        <ul className="grid gap-2">
          {zone.newPlaces.map((place) => (
            <li key={place.name} className="grid gap-0.5 rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-500/40 dark:bg-amber-500/10 dark:text-amber-100">
              <span className="font-bold">Nuevo cerca: {place.name}, a {place.distanceM} m</span>
              <span>{[place.hours ? `Abre ${place.hours}` : null, place.rating ? `${place.rating} estrellas, ${place.reviews ?? 0} opiniones` : null, "Apareció en Google Maps esta semana"].filter(Boolean).join(" · ")}</span>
            </li>
          ))}
        </ul>
      ) : zone.mapsCompared ? (
        <p className="text-sm text-muted-foreground">No apareció ningún negocio nuevo de su giro a menos de 1 km en Google Maps.</p>
      ) : (
        <p className="text-sm text-muted-foreground">Desde esta semana vigilamos Google Maps: el próximo lunes le avisamos si abre alguien de su giro cerca.</p>
      )}

      {summary && zone.giroCounted ? (
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] lg:items-center">
          <ZoneMap points={zone.points} />
          <div className="grid grid-cols-2 gap-2">
            <Fact value={`${summary.same500} · ${summary.same1000}`} label="de su giro a 500 m y a 1 km" />
            <Fact value={summary.nearestM != null ? `${summary.nearestM} m` : "—"} label="el más cercano" />
            {zone.benchmark ? <Fact value={formatPeso(zone.benchmark.monthlyIncome)} label={`vende al mes uno de su giro en ${zone.benchmark.municipio} (INEGI ${zone.benchmark.year})`} /> : null}
            <Fact value={number(summary.businesses500)} label="negocios de todo tipo a 500 m" />
          </div>
        </div>
      ) : null}

      {summary ? (
        <div className="grid gap-3 rounded-2xl bg-accent/5 p-4">
          <p className="inline-flex items-center gap-2 text-sm font-bold text-foreground"><Users className="h-4 w-4 text-accent" aria-hidden />Gente que puede llegar</p>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Fact value={approx(summary.people500)} label="viven a 500 m" />
            <Fact value={approx(summary.people1000)} label="viven a 1 km" />
            <Fact value={approx(summary.workers500)} label="trabajan a 500 m" />
            <Fact value={approx(summary.kids500)} label="niños de 0 a 14 años a 500 m" />
          </div>
          {share ? (
            <p className="text-sm text-foreground">Para cubrir sus gastos necesita unas {salesNeeded} ventas al día: <b>1 de cada {number(share)}</b> personas que viven a 500 m.</p>
          ) : null}
          {summary.attractors.length ? (
            <ul className="grid gap-1 text-sm text-muted-foreground">
              {summary.attractors.slice(0, 4).map((place) => (
                <li key={`${place.kind}-${place.name}`} className="flex items-center gap-2">
                  <Store className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  <span className="min-w-0 wrap-anywhere"><b className="font-semibold text-foreground">{ATTRACTOR_LABEL[place.kind]}</b> {place.name} · {place.distanceM} m</span>
                </li>
              ))}
            </ul>
          ) : null}
          {zone.opinions ? (
            <div className="grid gap-1.5 text-sm">
              <p className="text-xs font-bold uppercase tracking-wider text-accent">Lo que dicen en Google Maps</p>
              {zone.opinions.items.map((item) => <p key={item} className="text-foreground">{item}</p>)}
              <div className="flex flex-wrap gap-x-3 text-xs">
                {zone.opinions.sources.map((source) => (
                  <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-muted-foreground underline underline-offset-2 hover:text-foreground">
                    {source.title}
                    <ExternalLink className="h-3 w-3" aria-hidden />
                  </a>
                ))}
              </div>
            </div>
          ) : null}
          <p className="text-xs text-muted-foreground">Censo 2020 y DENUE 11/2026 del INEGI, aproximado por zona. El directorio no incluye ambulantes ni negocios sin registro.</p>
        </div>
      ) : null}
    </section>
  );
}
