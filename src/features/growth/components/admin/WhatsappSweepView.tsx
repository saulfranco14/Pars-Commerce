"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, MapPin, PartyPopper, PauseCircle, PhoneOff, Store, XCircle } from "lucide-react";

import { useMyDay } from "@/features/growth/hooks/useMyDay";
import { useWhatsappPace } from "@/features/growth/hooks/useWhatsappPace";
import { useWhatsappSweep } from "@/features/growth/hooks/useWhatsappSweep";
import { EmptyState } from "@/components/admin/EmptyState";
import { PageHeader } from "@/components/admin/PageHeader";
import { adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { SweepAside } from "@/features/growth/components/admin/SweepAside";
import { SweepCard } from "@/features/growth/components/admin/SweepCard";
import { WhatsappPaceBar } from "@/features/growth/components/admin/WhatsappPaceBar";
import { WhatsappPauseSheet } from "@/features/growth/components/admin/WhatsappPauseSheet";
import { SentAdsShare } from "@/features/growth/components/ads/SentAdsShare";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { whatsappBlockMessage } from "@/features/growth/helpers/whatsappPace";
import { GIRO_COPY, GIRO_KEYS } from "@/features/growth/constants/giroCopy";
import { ZONES } from "@/features/growth/constants/zoneCopy";
import { backToLeads } from "@/features/growth/services/leadsReturn";
import { leadPath, PROSPECTING_PATH } from "@/features/growth/constants/routes";

const pickerClass = "flex min-h-11 min-w-0 items-center gap-2 rounded-xl border border-border bg-surface pl-3 focus-within:border-accent focus-within:ring-2 focus-within:ring-accent/20";
const selectClass = "min-h-11 w-full min-w-0 cursor-pointer appearance-none bg-transparent pr-3 text-sm font-semibold text-foreground focus:outline-none";
const REPLIED_PATH = `${PROSPECTING_PATH}?lista=conversando`;
const BLOCK_TITLE = { pause: "Tu WhatsApp está en pausa", day: "Llegaste a tu tope de hoy", hour: "Espera un poco" } as const;

export function WhatsappSweepView() {
  const router = useRouter();
  const sweep = useWhatsappSweep();
  const { filters, current, next, upcoming, last, lastSent, paceInput } = sweep;
  const whatsapp = useWhatsappPace();
  const { pace, seed } = whatsapp;
  const { data: day } = useMyDay();
  const [pausing, setPausing] = useState(false);
  const wasBlocked = useRef(false);
  const replied = day?.replied_due ?? 0;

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

      <section className="grid grid-cols-1 gap-2.5 rounded-2xl border border-border bg-surface p-2.5 sm:grid-cols-2 xl:flex xl:flex-wrap xl:items-center" aria-label="Qué mandar y dónde">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-raised p-1 sm:col-span-2 xl:flex">
          <span aria-current="page" className="inline-flex min-h-10 items-center justify-center rounded-lg bg-surface px-3.5 text-sm font-bold text-foreground shadow-sm">Primer mensaje</span>
          <Link href={REPLIED_PATH} className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg px-3.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground">
            Respondieron
            {replied ? <span className="min-w-5 rounded-full bg-accent px-1.5 text-center text-xs font-bold leading-5 tabular-nums text-accent-foreground">{replied}</span> : null}
          </Link>
        </div>
        <label className={pickerClass}>
          <MapPin className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <select aria-label="Municipio" value={filters.municipio ?? ""} onChange={(event) => sweep.changeFilters({ municipio: event.target.value || undefined })} className={selectClass}>
            <option value="">Todos los municipios</option>
            {ZONES.map((item) => <option key={item.municipio} value={item.municipio}>{item.label}</option>)}
          </select>
        </label>
        <label className={pickerClass}>
          <Store className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
          <select aria-label="Giro" value={filters.giro ?? ""} onChange={(event) => sweep.changeFilters({ giro: event.target.value || undefined })} className={selectClass}>
            <option value="">Todos los giros</option>
            {GIRO_KEYS.map((key) => <option key={key} value={key}>{GIRO_COPY[key].label}</option>)}
          </select>
        </label>
        {sweep.remaining !== null ? (
          <p className="px-1 text-xs text-muted-foreground sm:col-span-2 xl:col-span-1"><b className="tabular-nums text-foreground">{sweep.remaining.toLocaleString("es-MX")}</b> sin mensaje aquí</p>
        ) : null}
        <div className="sm:col-span-2 xl:ml-auto xl:min-w-80">
          <WhatsappPaceBar pace={pace} onPause={() => setPausing(true)} />
        </div>
      </section>

      <SweepAside upcoming={upcoming} variant="banner" />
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

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-[minmax(0,1fr)_22rem] lg:items-start">
        <div className="min-w-0">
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
              description="No quedan negocios sin primer mensaje con estos filtros. Cambia de municipio o de giro, o llama a quien abrió su página."
              action={<Link href={PROSPECTING_PATH} className={adminActionButtonSecondary}>Seguimiento</Link>}
              tone="accent"
            />
          )}
        </div>
        <SweepAside upcoming={upcoming} variant="column" />
      </div>

      <WhatsappPauseSheet isOpen={pausing} pace={pace} busy={whatsapp.busy} error={whatsapp.pauseError} onClose={() => { setPausing(false); whatsapp.clearPauseError(); }} onPick={whatsapp.pause} />
    </div>
  );
}
