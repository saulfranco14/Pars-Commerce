"use client";

import Link from "next/link";
import { AlertTriangle, Footprints, MapPin, MessageCircle, MessageSquareReply, Phone, Route, Send, Target } from "lucide-react";

import { useGrowthLeads } from "@/features/growth/hooks/useGrowthLeads";
import { useTodayRoute } from "@/features/growth/hooks/useTodayRoute";
import { useWhatsappPace } from "@/features/growth/hooks/useWhatsappPace";
import { AdminListCard } from "@/components/admin/AdminListCard";
import { EmptyState } from "@/components/admin/EmptyState";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { FilterTabs } from "@/components/ui/FilterTabs";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { PlatformPagination } from "@/features/platform/components/PlatformPagination";
import { PipelineDots } from "@/features/growth/components/admin/PipelineDots";

import { buildDirectionsLink, buildMapsSearchLink } from "@/features/growth/helpers/buildWaLink";
import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { leadLastTouch } from "@/features/growth/helpers/leadLastTouch";
import { sweepFiltersQuery } from "@/features/growth/helpers/sweepFilters";
import { whatsappBlockMessage } from "@/features/growth/helpers/whatsappPace";
import { giroCopy } from "@/features/growth/constants/giroCopy";
import { LEAD_STAGE_META, LEAD_STAGE_MORE, LEAD_STAGE_TABS } from "@/features/growth/constants/leadStages";
import { SWEEP_PATH, leadPath, visitPath } from "@/features/growth/constants/routes";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { markOpenedFromList } from "@/features/growth/services/leadsReturn";
import { formatMexicanPhoneInput } from "@/lib/phone";

import type { GrowthLead, LeadStageFilter } from "@/features/growth/interfaces/lead";
import type { LeadsViewProps } from "@/features/growth/interfaces/prospects";

const compact = new Intl.NumberFormat("es-MX", { notation: "compact", maximumFractionDigits: 1 });
const MORE_VALUES = new Set<string>(LEAD_STAGE_MORE.map((option) => option.value));
const selectClass = "input-form min-h-11 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";

/** «Prospectar»: one tab per thing to do, each row with that tab's one move. */
export function LeadsView({ counts }: LeadsViewProps) {
  const { data, error, isLoading, filters, update, active } = useGrowthLeads();
  const { pace } = useWhatsappPace();
  const route = useTodayRoute();

  if (isLoading && !data) return <LoadingBlock message="Cargando prospectos…" variant="skeleton" />;
  if (error && !data) {
    return <EmptyState icon={AlertTriangle} title="No pudimos cargar los prospectos" description="Intenta de nuevo en un momento." tone="muted" />;
  }

  const stage: LeadStageFilter = filters.stage ?? "nuevo";
  const tab = LEAD_STAGE_TABS.find((option) => option.value === stage);
  const metrics = data?.metrics ?? { total: 0, contacted: 0, conversing: 0, registered: 0, withPhone: 0, withEmail: 0 };
  const leads = data?.leads ?? [];
  const totalPages = Math.max(1, Math.ceil((data?.total ?? 0) / (data?.pageSize ?? 30)));
  const now = new Date();
  const whatsappBlocked = pace?.blocked ? whatsappBlockMessage(pace) : null;
  const sweepQuery = sweepFiltersQuery({ kind: "whatsapp", municipio: filters.municipio, giro: filters.giro });
  const countOf = (value: LeadStageFilter): number | undefined => (counts ? ({ nuevo: counts.por_contactar, conversando: counts.conversando, caliente: counts.caliente, cita: counts.cita, contactado: counts.contactado } as Partial<Record<LeadStageFilter, number>>)[value] : undefined);
  const tabs = LEAD_STAGE_TABS.map((option) => {
    const count = countOf(option.value);
    return { value: option.value, label: count === undefined ? option.label : `${option.label} ${compact.format(count)}` };
  });

  const actions = (lead: GrowthLead) => {
    const name = formatBusinessName(lead.business_name);
    const call = lead.phone_e164 ? <a href={`tel:${lead.phone_e164}`} className={adminActionButtonSecondary}><Phone className="h-4 w-4" aria-hidden />Llamar</a> : null;
    if (stage === "nuevo") {
      const onRoute = route.has(lead.id);
      return (
        <div className={actionPair}>
          {lead.phone_e164 && !whatsappBlocked ? (
            <Link href={leadPath(lead.id)} onClick={markOpenedFromList} className={adminActionButtonSecondary}><MessageCircle className="h-4 w-4" aria-hidden />WhatsApp</Link>
          ) : null}
          <button type="button" aria-pressed={onRoute} onClick={() => route.toggle({ id: lead.id, name, lat: lead.lat, lng: lead.lng })} className={`${onRoute ? adminActionButtonPrimary : adminActionButtonSecondary} ${lead.phone_e164 && !whatsappBlocked ? "" : "col-span-2"}`}>
            <Route className="h-4 w-4" aria-hidden />{onRoute ? "En mi ruta" : "A mi ruta"}
          </button>
        </div>
      );
    }
    if (stage === "conversando") return <Link href={leadPath(lead.id)} onClick={markOpenedFromList} className={`${adminActionButtonPrimary} w-full sm:ml-auto sm:w-auto`}><MessageSquareReply className="h-4 w-4" aria-hidden />Contestar</Link>;
    if (stage === "caliente") {
      return (
        <div className={actionPair}>
          {call ?? <span />}
          <Link href={visitPath(lead.id)} className={adminActionButtonPrimary}><Footprints className="h-4 w-4" aria-hidden />Visitar</Link>
        </div>
      );
    }
    if (stage === "volantes") return call ? <div className="grid sm:flex sm:justify-end">{call}</div> : null;
    if (stage === "cita") {
      const maps = lead.lat != null && lead.lng != null ? buildDirectionsLink(lead.lat, lead.lng) : buildMapsSearchLink(lead);
      return <a href={maps} target="_blank" rel="noopener noreferrer" className={`${adminActionButtonPrimary} w-full sm:ml-auto sm:w-auto`}><MapPin className="h-4 w-4" aria-hidden />Llegar</a>;
    }
    return null;
  };

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2">
        <FilterTabs tabs={tabs} activeValue={MORE_VALUES.has(stage) ? "" : stage} onTabChange={(value) => update({ stage: value as LeadStageFilter })} ariaLabel="Qué prospectos ver" />
        <select aria-label="Más listas" value={MORE_VALUES.has(stage) ? stage : ""} onChange={(event) => event.target.value && update({ stage: event.target.value as LeadStageFilter })} className={selectClass}>
          <option value="">Más</option>
          {LEAD_STAGE_MORE.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
        </select>
      </div>

      {stage === "nuevo" ? (
        <section className="flex items-center justify-between gap-3 rounded-2xl border border-accent/30 bg-accent/5 p-3 sm:p-4">
          <div className="min-w-0">
            <p className="text-base font-bold text-foreground">Barrido de WhatsApp</p>
            <p className="text-sm text-muted-foreground">{whatsappBlocked ?? "Uno por uno, un minuto entre mensajes y máximo 20 al día."}</p>
          </div>
          {whatsappBlocked ? null : (
            <Link href={sweepQuery ? `${SWEEP_PATH}?${sweepQuery}` : SWEEP_PATH} onClick={markOpenedFromList} className={`${adminActionButtonPrimary} shrink-0`}>
              <Send className="h-4 w-4" aria-hidden />Empezar
            </Link>
          )}
        </section>
      ) : null}

      <section className="min-w-0 overflow-hidden rounded-2xl border border-border bg-surface">
        <div className="flex min-h-11 flex-wrap items-center justify-between gap-2 border-b border-border-soft px-3 sm:px-4">
          <p className="text-sm text-muted-foreground">
            {tab ? <b className="text-foreground">{tab.hint} </b> : null}
            {(data?.total ?? 0).toLocaleString("es-MX")} {data?.total === 1 ? "prospecto" : "prospectos"}{active ? " con estos filtros" : ""}
            {stage === "nuevo" && metrics.withPhone ? ` · ${metrics.withPhone.toLocaleString("es-MX")} con WhatsApp` : ""}
          </p>
        </div>

        {leads.length === 0 ? (
          <div className="p-4">
            <EmptyState icon={Target} title="Nadie en esta lista" description="Cambia de pestaña o de filtros." tone="muted" />
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-3 p-3 sm:p-4 xl:grid-cols-2">
            {leads.map((lead) => {
              const touch = leadLastTouch(lead, now);
              const place = [lead.colonia ? formatBusinessName(lead.colonia) : null, zoneByMunicipio(lead.municipio)?.label ?? lead.municipio].filter(Boolean).join(", ");
              const move = actions(lead);
              return (
                <div key={lead.id} className="grid min-w-0 content-start gap-2">
                  <Link href={leadPath(lead.id)} onClick={markOpenedFromList} className="block min-w-0 rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                    <AdminListCard
                      compact
                      title={formatBusinessName(lead.business_name)}
                      badge={<StatusBadge tone={LEAD_STAGE_META[lead.stage].tone} label={LEAD_STAGE_META[lead.stage].label} compact />}
                      meta={<span className="block truncate">{giroCopy(lead.giro).label} · {place}</span>}
                      body={
                        <span className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                          <PipelineDots stage={lead.stage} />
                          {lead.phone_e164 ? <span className="inline-flex items-center gap-1 tabular-nums text-emerald-700"><MessageCircle className="h-3.5 w-3.5" aria-hidden />{formatMexicanPhoneInput(lead.phone_e164)}</span> : <span className="text-muted-foreground">Sin WhatsApp</span>}
                          {lead.next_step_note ? <span className="font-semibold text-foreground">{lead.next_step_note}</span> : null}
                          {touch ? <StatusBadge tone={touch.tone} label={touch.label} compact dot={false} /> : null}
                        </span>
                      }
                    />
                  </Link>
                  {move}
                </div>
              );
            })}
          </div>
        )}
        <PlatformPagination page={filters.page ?? 1} totalPages={totalPages} total={data?.total ?? 0} itemLabel="prospectos" onChange={(page) => update({ page })} />
      </section>

      {stage === "nuevo" ? <p className="text-center text-xs text-muted-foreground">WhatsApp se desactiva solo mientras dura tu pausa o al llegar a tu tope del día. «Más» guarda Apartados, Sin respuesta, Descartados y Todos.</p> : null}
    </div>
  );
}
