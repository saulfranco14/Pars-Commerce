"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, ChevronDown, Clock, MessageSquareReply, PartyPopper, PauseCircle, PhoneOff, XCircle } from "lucide-react";

import { useMyDay } from "@/features/growth/hooks/useMyDay";
import { useWhatsappPace } from "@/features/growth/hooks/useWhatsappPace";
import { useWhatsappSweep } from "@/features/growth/hooks/useWhatsappSweep";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { SweepCard } from "@/features/growth/components/admin/SweepCard";
import { WhatsappPaceBar } from "@/features/growth/components/admin/WhatsappPaceBar";
import { WhatsappPauseSheet } from "@/features/growth/components/admin/WhatsappPauseSheet";
import { SentAdsShare } from "@/features/growth/components/ads/SentAdsShare";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { whatsappBlockMessage } from "@/features/growth/helpers/whatsappPace";
import { GIRO_COPY, GIRO_KEYS, giroCopy } from "@/features/growth/constants/giroCopy";
import { ZONES, zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { backToLeads } from "@/features/growth/services/leadsReturn";
import { leadPath, PROSPECTING_PATH } from "@/features/growth/constants/routes";

const selectClass = "input-form min-h-11 w-full min-w-0 rounded-xl border border-border bg-surface-raised px-3 text-sm text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";
const REPLIED_PATH = `${PROSPECTING_PATH}?lista=conversando`;
const BLOCK_TITLE = { pause: "Tu WhatsApp está en pausa", day: "Llegaste a tu tope de hoy", hour: "Espera un poco" } as const;

export function WhatsappSweepView() {
  const router = useRouter();
  const sweep = useWhatsappSweep();
  const { filters, current, next, last, lastSent, paceInput } = sweep;
  const whatsapp = useWhatsappPace();
  const { pace, seed } = whatsapp;
  const { data: day } = useMyDay();
  const [pausing, setPausing] = useState(false);
  const wasBlocked = useRef(false);
  const replied = day?.replied_due ?? 0;
  const zone = [filters.municipio ? zoneByMunicipio(filters.municipio)?.label ?? filters.municipio : "Todos los municipios", filters.giro ? giroCopy(filters.giro).label : "todos los giros"].join(" · ");

  useEffect(() => {
    if (paceInput) seed(paceInput);
  }, [paceInput, seed]);

  // While blocked the server sets nothing aside: once the wait ends, ask for cards again.
  const blocked = pace?.blocked ?? null;
  useEffect(() => {
    if (wasBlocked.current && !blocked) void sweep.retry();
    wasBlocked.current = Boolean(blocked);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only the block ending matters
  }, [blocked]);

  function send(...args: Parameters<typeof sweep.send>) {
    whatsapp.noteSent();
    sweep.send(...args);
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="grid gap-1 lg:flex lg:items-center lg:gap-4">
        <button type="button" onClick={() => backToLeads(router)} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-2 px-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4 w-4" aria-hidden />Prospectos
        </button>
        <PageHeader title="Barrido de WhatsApp" />
      </div>

      <section className="grid grid-cols-1 gap-2 rounded-2xl border border-border bg-surface p-3 sm:p-4 lg:grid-cols-[auto_minmax(0,1fr)_auto] lg:items-center lg:gap-4 lg:py-2">
        <div className="flex items-center gap-2">
          <span className="inline-flex min-h-11 items-center rounded-lg bg-accent/10 px-3 text-sm font-bold text-accent">Primer mensaje</span>
          <Link href={REPLIED_PATH} className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-muted-foreground hover:bg-border-soft/60 hover:text-foreground">
            <MessageSquareReply className="h-4 w-4" aria-hidden />Respondieron
            {replied ? <span className="rounded-full bg-foreground px-1.5 text-xs font-bold tabular-nums text-surface">{replied}</span> : null}
          </Link>
        </div>
        <details className="group">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-1 text-sm text-muted-foreground hover:text-foreground">
            <span className="truncate"><span className="font-semibold text-foreground">{zone}</span></span>
            <span className="inline-flex shrink-0 items-center gap-1 font-semibold text-accent">Cambiar<ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180" aria-hidden /></span>
          </summary>
          <div className="grid grid-cols-2 gap-2 pt-2 lg:min-w-md">
            <select aria-label="Municipio" value={filters.municipio ?? ""} onChange={(event) => sweep.changeFilters({ municipio: event.target.value || undefined })} className={selectClass}>
              <option value="">Todos los municipios</option>
              {ZONES.map((item) => <option key={item.municipio} value={item.municipio}>{item.label}</option>)}
            </select>
            <select aria-label="Giro" value={filters.giro ?? ""} onChange={(event) => sweep.changeFilters({ giro: event.target.value || undefined })} className={selectClass}>
              <option value="">Todos los giros</option>
              {GIRO_KEYS.map((key) => <option key={key} value={key}>{GIRO_COPY[key].label}</option>)}
            </select>
          </div>
        </details>
        <WhatsappPaceBar pace={pace} onPause={() => setPausing(true)} />
      </section>

      {sweep.actionError ? <Notification tone="error" message={sweep.actionError} onDismiss={sweep.clearActionError} /> : null}
      {lastSent ? (
        <div className="grid gap-2">
          <Notification
            tone="success"
            onDismiss={sweep.dismissLastSent}
            message={
              <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <span>Enviado a <Link href={leadPath(lastSent.leadId)} className="font-semibold underline-offset-2 hover:underline">{lastSent.name}</Link>. ¿No se envió?</span>
                <span className="flex flex-wrap gap-1">
                  <button type="button" onClick={() => void sweep.correctLast("no_whatsapp")} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-emerald-100"><PhoneOff className="h-4 w-4" aria-hidden />No tiene WhatsApp</button>
                  <button type="button" onClick={() => void sweep.correctLast("wrong_number")} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-emerald-100"><XCircle className="h-4 w-4" aria-hidden />Número equivocado</button>
                </span>
              </span>
            }
          />
          {lastSent.withAds ? <SentAdsShare key={lastSent.leadId} leadId={lastSent.leadId} /> : null}
        </div>
      ) : last ? (
        <p className="inline-flex min-w-0 items-center gap-2 text-sm text-muted-foreground">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" aria-hidden />
          <span className="truncate">
            {last.label}: <Link href={leadPath(last.lead.id)} className="font-semibold text-foreground hover:underline">{formatBusinessName(last.lead.business_name)}</Link>
          </span>
        </p>
      ) : null}

      {pace?.blocked ? (
        <EmptyState
          icon={pace.blocked === "hour" ? Clock : PauseCircle}
          title={BLOCK_TITLE[pace.blocked]}
          description={whatsappBlockMessage(pace)}
          action={
            pace.blocked === "pause" ? (
              <button type="button" onClick={() => setPausing(true)} className={adminActionButtonSecondary}>Reanudar</button>
            ) : (
              <Link href={PROSPECTING_PATH} className={adminActionButtonPrimary}>Seguimiento</Link>
            )
          }
          tone="muted"
        />
      ) : sweep.loading && !current ? (
        <LoadingBlock message="Apartando los siguientes negocios…" variant="skeleton" />
      ) : sweep.error && !current ? (
        <EmptyState
          icon={AlertTriangle}
          title="No pudimos traer los siguientes negocios"
          description={sweep.error}
          action={<button type="button" onClick={() => void sweep.retry()} className={adminActionButtonPrimary}>Reintentar</button>}
          tone="muted"
        />
      ) : current && pace ? (
        <SweepCard key={`${current.id}-${current.phone_e164}`} lead={current} next={next} pace={pace} onSend={send} onSkip={sweep.skip} onPhoneChanged={sweep.replaceCurrent} />
      ) : current ? (
        <LoadingBlock message="Revisando tu ritmo de hoy…" variant="skeleton" />
      ) : (
        <EmptyState
          icon={PartyPopper}
          title="Terminaste este barrido"
          description="No quedan negocios sin primer mensaje con estos filtros. Cambia de municipio o de giro, o contesta a quienes respondieron."
          action={<Link href={REPLIED_PATH} className={adminActionButtonSecondary}>Respondieron</Link>}
          tone="accent"
        />
      )}

      <WhatsappPauseSheet isOpen={pausing} pace={pace} busy={whatsapp.busy} error={whatsapp.pauseError} onClose={() => { setPausing(false); whatsapp.clearPauseError(); }} onPick={whatsapp.pause} />
    </div>
  );
}
