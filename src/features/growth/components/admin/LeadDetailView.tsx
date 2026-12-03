"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ArrowLeft, CalendarClock, Footprints, MoreHorizontal, Phone, PhoneOff, XCircle } from "lucide-react";

import { useGrowthLead } from "@/features/growth/hooks/useGrowthLead";
import { useGrowthMe } from "@/features/growth/hooks/useGrowthMe";
import { useGrowthTeam } from "@/features/growth/hooks/useGrowthTeam";
import { EmptyState } from "@/components/admin/EmptyState";
import { adminActionButtonIcon, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { Notification } from "@/components/ui/Notification";
import { DropLeadSheet } from "@/features/growth/components/admin/DropLeadSheet";
import { FollowUpSheet } from "@/features/growth/components/admin/FollowUpSheet";
import { LeadActionsSheet } from "@/features/growth/components/admin/LeadActionsSheet";
import { LeadConversation } from "@/features/growth/components/admin/LeadConversation";
import { LeadDataCard } from "@/features/growth/components/admin/LeadDataCard";
import { LeadDetailSkeleton } from "@/features/growth/components/admin/LeadDetailSkeleton";
import { LeadGiroSheet } from "@/features/growth/components/admin/LeadGiroSheet";
import { LeadNowCard } from "@/features/growth/components/admin/LeadNowCard";
import { LeadOwnerSheet } from "@/features/growth/components/admin/LeadOwnerSheet";
import { LeadPagesCard } from "@/features/growth/components/admin/LeadPagesCard";
import { LeadPhoneSheet } from "@/features/growth/components/admin/LeadPhoneSheet";
import { LeadPlaceCard } from "@/features/growth/components/admin/LeadPlaceCard";
import { LeadQueueBar } from "@/features/growth/components/admin/LeadQueueBar";
import { LeadQueueNext } from "@/features/growth/components/admin/LeadQueueNext";
import { LeadReferenceSheet } from "@/features/growth/components/admin/LeadReferenceSheet";
import { LeadSearch } from "@/features/growth/components/admin/search/LeadSearch";
import { NotFoundSheet } from "@/features/growth/components/admin/NotFoundSheet";
import { PipelineStepper } from "@/features/growth/components/admin/PipelineStepper";
import { RegisterLeadSheet } from "@/features/growth/components/admin/RegisterLeadSheet";
import { ReplySheet } from "@/features/growth/components/admin/ReplySheet";
import { TlacoAiLauncher } from "@/features/growth/components/admin/TlacoAiLauncher";

import { journeyNotes, pageJourney } from "@/features/growth/helpers/pageJourney";
import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { buildLeadSummary } from "@/features/growth/helpers/leadSummary";
import { pageActivityPhrase } from "@/features/growth/helpers/pageActivity";
import { canFollowUp } from "@/features/growth/helpers/leadPipeline";
import { forgetLastSent, readLastSent, rememberLastSent } from "@/features/growth/services/lastSent";
import { backToLeads } from "@/features/growth/services/leadsReturn";
import { rememberRecentLead } from "@/features/growth/services/recentLeads";
import { giroCopy } from "@/features/growth/constants/giroCopy";
import { OPEN_STAGES, STAGE_ACTIONS } from "@/features/growth/constants/leadPipeline";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { visitPath } from "@/features/growth/constants/routes";
import { formatMexicanPhoneInput } from "@/lib/phone";

import type { StageAction } from "@/features/growth/constants/leadPipeline";
import type { FollowUpAction } from "@/features/growth/interfaces/lead";
import type { LeadActionGroup, LeadSheetAction } from "@/features/growth/interfaces/leadActions";

const SHEET_ACTIONS: LeadSheetAction[] = ["schedule_visit", "reschedule_visit", "remind", "pause", "note"];

/** Everything about one prospect: who it is, what to do now and what has happened. */
export function LeadDetailView({ id }: { id: string }) {
  const router = useRouter();
  const { detail, error, isLoading, busy, notice, clearNotice, markOutcome, followUp, updatePhone, updateGiro, setPhotos, updatePlace, reportPlace, logReply, reassign, refresh } = useGrowthLead(id);
  const { actor, isCoordinator } = useGrowthMe();
  const { team } = useGrowthTeam(isCoordinator);
  const [actionsOpen, setActionsOpen] = useState(false);
  const [confirmDrop, setConfirmDrop] = useState(false);
  const [editingPhone, setEditingPhone] = useState(false);
  const [editingGiro, setEditingGiro] = useState(false);
  const [editingOwner, setEditingOwner] = useState(false);
  const [loggingReply, setLoggingReply] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [notFound, setNotFound] = useState(false);
  const [editingReference, setEditingReference] = useState(false);
  const [wantsMessage, setWantsMessage] = useState(false);
  const [sheetAction, setSheetAction] = useState<FollowUpAction | null>(null);
  const [justSent, setJustSent] = useState(false);

  useEffect(() => {
    setJustSent(readLastSent()?.leadId === id);
  }, [id]);

  const opened = detail?.lead;
  useEffect(() => {
    if (!opened) return;
    const zone = zoneByMunicipio(opened.municipio)?.label ?? opened.municipio;
    rememberRecentLead({ id: opened.id, name: formatBusinessName(opened.business_name), place: [opened.colonia ? formatBusinessName(opened.colonia) : null, zone].filter(Boolean).join(", ") });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once per lead opened, not on every refresh of its data.
  }, [opened?.id]);

  if (isLoading && !detail) return <LeadDetailSkeleton />;
  if (error || !detail) return <EmptyState icon={AlertTriangle} title="No encontramos este prospecto" description="Puede que ya lo trabaje otra persona del equipo." tone="muted" />;

  const { lead, events, acquisition, canAct, suggestion } = detail;
  const summary = buildLeadSummary(events);
  const now = new Date();
  const open = OPEN_STAGES.includes(lead.stage);
  const closed = !open;
  const badPhone = lead.phone_status === "sin_whatsapp" || lead.phone_status === "equivocado";
  const canMessage = canAct && Boolean(lead.phone_e164) && !badPhone && lead.stage !== "descartado";
  const showMessage = canMessage && (lead.stage !== "cita" || wantsMessage);
  const name = formatBusinessName(lead.business_name);

  const people = (team?.members ?? []).filter((member) => member.status !== "suspended");
  const canEdit = canAct && !closed;
  const canReassign = isCoordinator && people.length > 0;
  const ownerLabel = lead.owner_user_id ? (lead.owner_user_id === actor?.userId ? "Tú" : lead.owner_name ?? "Alguien del equipo") : "Nadie todavía";
  const paused = Boolean(lead.snoozed_until && new Date(lead.snoozed_until) > now);
  const moves = canAct ? [...STAGE_ACTIONS[lead.stage], ...(paused ? (["resume"] as StageAction[]) : [])].filter((action) => canFollowUp(lead, action, now)) : [];

  const groups: LeadActionGroup[] = [
    { title: "Con el negocio", actions: [...(canEdit && !actor?.tenantId ? (["visit"] as LeadSheetAction[]) : []), ...moves.filter((action) => action !== "register"), ...(canMessage && !showMessage ? (["whatsapp"] as LeadSheetAction[]) : [])] },
    { title: "Datos", actions: canEdit ? ["phone", "giro", ...(actor?.tenantId ? [] : (["photos"] as LeadSheetAction[]))] : [] },
    { title: "Quién lo trabaja", actions: canReassign ? ["owner"] : [] },
    { title: "Cerrar", actions: [...(moves.includes("register") ? (["register"] as LeadSheetAction[]) : []), ...(canAct && open ? (["not_interested"] as LeadSheetAction[]) : [])] },
  ];
  const hasActions = groups.some((group) => group.actions.length);
  const appointment = moves.find((action) => action === "schedule_visit" || action === "reschedule_visit");
  const usesPages = !actor?.tenantId;
  const done = justSent || notice?.tone === "success";

  async function correctSend(outcome: "no_whatsapp" | "wrong_number") {
    setJustSent(false);
    forgetLastSent();
    await markOutcome(outcome);
  }

  function handleAction(action: LeadSheetAction) {
    setActionsOpen(false);
    if (action === "not_interested") setConfirmDrop(true);
    else if (action === "register") setRegistering(true);
    else if (action === "replied") setLoggingReply(true);
    else if (action === "whatsapp") setWantsMessage(true);
    else if (action === "visit") router.push(visitPath(lead.id));
    else if (action === "phone") setEditingPhone(true);
    else if (action === "giro") setEditingGiro(true);
    else if (action === "photos") void setPhotos(lead.store_prefs?.photos === false);
    else if (action === "owner") setEditingOwner(true);
    else if (SHEET_ACTIONS.includes(action)) setSheetAction(action as FollowUpAction);
    else void followUp({ action: action as FollowUpAction });
  }

  return (
    <div className="grid grid-cols-1 gap-4">
      <div className="flex items-center gap-1 md:gap-3">
        <button type="button" onClick={() => backToLeads(router)} className="-ml-2 inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg px-2 text-sm font-semibold text-muted-foreground hover:text-foreground">
          <ArrowLeft className="h-4.5 w-4.5" aria-hidden /><span className="hidden md:inline">Prospectos</span><span className="sr-only md:hidden">Volver a Prospectos</span>
        </button>
        <LeadQueueBar leadId={lead.id} className="order-1 md:order-2" />
        <LeadSearch compactOnPhone placeholder="Busca otro negocio: nombre, calle, colonia o teléfono" className="order-2 ml-auto md:order-1 md:ml-0 md:flex-1" />
        {hasActions ? (
          <button type="button" onClick={() => setActionsOpen(true)} aria-label="Más acciones" className={`${adminActionButtonIcon} order-3 hidden! md:inline-flex!`}>
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </button>
        ) : null}
      </div>

      {justSent ? (
        <Notification
          tone="success"
          onDismiss={() => { setJustSent(false); forgetLastSent(); }}
          message={
            <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <span>Quedó como enviado. ¿No se envió?</span>
              <span className="flex flex-wrap gap-1">
                <button type="button" disabled={busy} onClick={() => void correctSend("no_whatsapp")} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-emerald-100"><PhoneOff className="h-4 w-4" aria-hidden />No tiene WhatsApp</button>
                <button type="button" disabled={busy} onClick={() => void correctSend("wrong_number")} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2 font-semibold hover:bg-emerald-100"><XCircle className="h-4 w-4" aria-hidden />Número equivocado</button>
              </span>
            </span>
          }
        />
      ) : notice ? <Notification tone={notice.tone} message={notice.message} onDismiss={clearNotice} /> : null}

      {done ? <LeadQueueNext leadId={lead.id} /> : null}

      <header className="grid gap-3.5 md:grid-cols-[minmax(0,9fr)_minmax(0,11fr)] md:gap-0 md:overflow-hidden md:rounded-3xl md:border md:border-border md:bg-surface">
        <div className="flex min-w-0 flex-col justify-between gap-5 md:p-6">
          <div className="grid min-w-0 gap-2">
            <PipelineStepper stage={lead.stage} />
            <h1 className="text-[28px] font-extrabold leading-[1.1] tracking-tight text-foreground wrap-break-word md:text-[34px]">{name}</h1>
            <p className="text-[15px] text-muted-foreground">
              {giroCopy(lead.giro).label}.{lead.phone_e164 ? ` ${formatMexicanPhoneInput(lead.phone_e164)}.` : ""} {lead.owner_user_id ? (ownerLabel === "Tú" ? "Lo trabajas tú." : `Lo trabaja ${ownerLabel}.`) : "Nadie lo trabaja."}
            </p>
          </div>
          <div className="hidden flex-wrap gap-2 md:flex">
            {lead.phone_e164 ? <a href={`tel:${lead.phone_e164}`} className={adminActionButtonSecondary}><Phone className="h-4 w-4" aria-hidden />Llamar</a> : null}
            {appointment ? <button type="button" disabled={busy} onClick={() => handleAction(appointment)} className={adminActionButtonSecondary}><CalendarClock className="h-4 w-4" aria-hidden />Agendar</button> : null}
            {canEdit && usesPages ? <button type="button" onClick={() => handleAction("visit")} className={adminActionButtonSecondary}><Footprints className="h-4 w-4" aria-hidden />Visitar</button> : null}
          </div>
        </div>
        <LeadPlaceCard lead={lead} canEdit={canEdit} onNotFound={() => setNotFound(true)} onReference={() => setEditingReference(true)} />
        <div className="grid auto-cols-fr grid-flow-col gap-2 md:hidden">
          {lead.phone_e164 ? <a href={`tel:${lead.phone_e164}`} className={`${adminActionButtonSecondary} min-h-12 px-2!`}>Llamar</a> : null}
          {appointment ? <button type="button" disabled={busy} onClick={() => handleAction(appointment)} className={`${adminActionButtonSecondary} min-h-12 px-2!`}>Agendar</button> : null}
          {canEdit && usesPages ? <button type="button" onClick={() => handleAction("visit")} className={`${adminActionButtonSecondary} min-h-12 px-2!`}>Visitar</button> : null}
        </div>
      </header>

      {!canAct ? <Notification tone="info" message={`Ahora lo trabaja ${lead.owner_name ?? "otra persona del equipo"}. Puedes ver su historial, pero ya no escribirle desde aquí.`} /> : null}

      <div className={`grid grid-cols-1 gap-5 lg:items-start ${canAct ? "lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)]" : ""}`}>
        {canAct ? (
          <aside className="grid min-w-0 grid-cols-1 gap-3 lg:sticky lg:top-20 lg:order-2 lg:max-h-[calc(100vh-6rem)] lg:overflow-y-auto">
            <LeadNowCard
              lead={lead}
              busy={busy}
              suggestion={suggestion}
              activity={pageActivityPhrase({ page_opens: summary.views, ads_downloads: summary.downloads })}
              showMessage={showMessage}
              onAction={handleAction}
              onOpenActions={() => setActionsOpen(true)}
              onOutcome={(outcome, sent) => {
                if (outcome === "whatsapp_sent") {
                  rememberLastSent({ leadId: lead.id, name });
                  setJustSent(true);
                }
                return markOutcome(outcome, undefined, sent);
              }}
            />
            {badPhone && !closed ? (
              <Notification tone="warning" title="WhatsApp" message="Ese número no sirve para WhatsApp. Si encontraste otro, corrígelo en «Datos»." />
            ) : !lead.phone_e164 && !closed ? (
              <Notification tone="info" title="Sin teléfono" message={`No podemos armarte el WhatsApp porque no tenemos su número.${lead.email ? " El motor le escribe por correo." : ""} Si lo consigues, agrégalo en «Datos».`} />
            ) : null}
            <div className="hidden lg:block"><LeadDataCard lead={lead} acquisition={acquisition} ownerLabel={ownerLabel} canEdit={canEdit} canReassign={canReassign} showPhotos={usesPages} onAction={handleAction} /></div>
          </aside>
        ) : null}

        <div className="grid min-w-0 gap-5 lg:order-1">
          {usesPages ? <LeadPagesCard rows={pageJourney(events, open ? suggestion?.page ?? null : null)} notes={journeyNotes(summary)} /> : null}
          <LeadConversation events={events} viewerId={actor?.userId ?? null} onLogReply={canAct ? () => setLoggingReply(true) : undefined} />
          <div className={canAct ? "lg:hidden" : ""}><LeadDataCard lead={lead} acquisition={acquisition} ownerLabel={ownerLabel} canEdit={canEdit} canReassign={canReassign} showPhotos={usesPages} onAction={handleAction} /></div>
        </div>
      </div>

      <TlacoAiLauncher />
      <LeadActionsSheet isOpen={actionsOpen} busy={busy} groups={groups} onClose={() => setActionsOpen(false)} onPick={handleAction} />
      <DropLeadSheet
        isOpen={confirmDrop}
        businessName={name}
        busy={busy}
        onClose={() => setConfirmDrop(false)}
        onConfirm={async (reason) => {
          await markOutcome("not_interested", reason);
          setConfirmDrop(false);
        }}
      />
      <FollowUpSheet key={sheetAction ?? "closed"} action={sheetAction} businessName={name} busy={busy} onClose={() => setSheetAction(null)} onSubmit={followUp} />
      <LeadPhoneSheet isOpen={editingPhone} currentPhone={lead.phone_e164} busy={busy} onClose={() => setEditingPhone(false)} onSubmit={updatePhone} />
      <LeadGiroSheet key={lead.giro} isOpen={editingGiro} currentGiro={lead.giro} busy={busy} onClose={() => setEditingGiro(false)} onSubmit={updateGiro} />
      <LeadOwnerSheet key={`${lead.owner_user_id ?? "none"}-${editingOwner}`} isOpen={editingOwner} busy={busy} ownerId={lead.owner_user_id} actorId={actor?.userId ?? null} people={people} onClose={() => setEditingOwner(false)} onSubmit={reassign} />
      <ReplySheet
        isOpen={loggingReply}
        businessName={name}
        busy={busy}
        onClose={() => setLoggingReply(false)}
        onSubmit={(text) => (text ? logReply(text) : markOutcome(lead.email_status === "enviado" && lead.phone_status !== "enviado" ? "email_replied" : "whatsapp_replied"))}
      />
      <NotFoundSheet isOpen={notFound} lead={lead} name={name} senderName={actor?.displayName.split(" ")[0] ?? "el equipo"} busy={busy} onClose={() => setNotFound(false)} onSave={reportPlace} />
      <LeadReferenceSheet isOpen={editingReference} reference={lead.reference} busy={busy} onClose={() => setEditingReference(false)} onSubmit={(reference) => updatePlace({ reference })} />
      <RegisterLeadSheet isOpen={registering} lead={lead} onClose={() => setRegistering(false)} onRegistered={() => void refresh()} />
    </div>
  );
}
