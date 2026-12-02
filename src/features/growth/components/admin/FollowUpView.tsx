"use client";

import { useState } from "react";
import { AlertTriangle, CalendarClock, ChevronDown } from "lucide-react";

import { useFollowUpAccordion } from "@/features/growth/hooks/useFollowUpAccordion";
import { EmptyState } from "@/components/admin/EmptyState";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { FollowUpGroup } from "@/features/growth/components/admin/FollowUpGroup";
import { StageSheet } from "@/features/growth/components/admin/StageSheet";

import { followUpListCounts, followUpListLeads, groupDueLeads } from "@/features/growth/helpers/followUpList";
import { FOLLOW_UP_LISTS } from "@/features/growth/constants/leadPipeline";

import type { FollowUpViewProps } from "@/features/growth/interfaces/prospects";

/** Daily follow-up in one view: who answered, who opened their page, flyers and visits to call, and today's visits. */
export function FollowUpView({ board, error, isLoading, pending, list, searching, showOwner, viewerId, onList, onOpen }: FollowUpViewProps) {
  const accordion = useFollowUpAccordion();
  const [picking, setPicking] = useState(false);
  const now = new Date();

  if (isLoading && !board) return <LoadingBlock message="Cargando seguimiento…" variant="skeleton" />;
  if (error && !board) return <EmptyState icon={AlertTriangle} title="No pudimos cargar el seguimiento" description="Intenta de nuevo en un momento." tone="muted" />;
  if (!board) return null;

  const counts = followUpListCounts(board, searching);
  const leads = followUpListLeads(board, list, now);
  const current = FOLLOW_UP_LISTS.find((option) => option.value === list) ?? FOLLOW_UP_LISTS[0];
  const rowProps = { now, showOwner, viewerId, onOpen: () => onOpen(leads) };

  let groups;
  if (list === "hoy") {
    const grouped = groupDueLeads(leads);
    const block = (key: string, props: Omit<React.ComponentProps<typeof FollowUpGroup>, "open" | "onToggle" | keyof typeof rowProps>, defaultOpen: boolean) => {
      const open = accordion.isOpen(key, defaultOpen);
      return <FollowUpGroup key={key} {...props} {...rowProps} open={open} onToggle={() => accordion.toggle(key, open)} />;
    };
    groups = (
      <>
        {block("respondieron", { tone: "accent", action: "reply", title: "Te respondieron", total: grouped.replied.length, hint: "contesta primero", leads: grouped.replied }, true)}
        {block("abrieron", { tone: "warning", action: "call_visit", title: "Abrieron su página", total: grouped.opened.length, hint: "llama o visita, lo más reciente primero", leads: grouped.opened }, grouped.replied.length === 0)}
        {block("campo", { tone: "neutral", action: "call", title: "Volantes y visitas: lo van a pensar", total: grouped.field.length, hint: "llámales a los 3 días", leads: grouped.field }, grouped.replied.length + grouped.opened.length === 0)}
        {block("citas", { tone: "accent", action: "directions", title: "Con cita", total: grouped.visits.length, hint: "hoy", leads: grouped.visits }, false)}
        {block("otros", { tone: "neutral", title: "Otros para hoy", total: grouped.rest.length, hint: "lo más urgente primero", leads: grouped.rest }, false)}
      </>
    );
  } else {
    const listOpen = accordion.isOpen(list, true);
    groups = <FollowUpGroup tone="neutral" title={current.label} total={counts[list]} hint="lo más urgente primero" leads={leads} open={listOpen} onToggle={() => accordion.toggle(list, listOpen)} {...rowProps} />;
  }

  return (
    <div className="grid grid-cols-1 gap-3">
      <button
        type="button"
        onClick={() => setPicking(true)}
        className="inline-flex min-h-11 w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-surface px-3.5 text-sm font-bold text-foreground transition-colors hover:border-accent/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50 lg:w-auto lg:min-w-64 lg:justify-self-start"
      >
        <span>{current.label} <span className="font-semibold tabular-nums text-muted-foreground">· {counts[list].toLocaleString("es-MX")}</span></span>
        <ChevronDown className="h-4 w-4 text-muted-foreground" aria-hidden />
      </button>

      <div data-pending={pending} className="grid gap-3 transition-opacity duration-200 data-[pending=true]:opacity-45 data-[pending=true]:delay-100">
        {leads.length ? groups : (
          <EmptyState
            icon={CalendarClock}
            title={list === "hoy" ? "Nada pendiente para hoy" : "Nadie aquí todavía"}
            description={list === "hoy" ? "Reparte volantes, visita tu ruta o manda primeros mensajes desde «Prospectar»." : undefined}
            tone="muted"
          />
        )}
      </div>

      {list === "hoy" ? <p className="text-center text-xs text-muted-foreground">Quien no abrió su página en 7 días pasa solo a «Sin respuesta». Ya no se acumulan vencidos.</p> : null}

      <StageSheet isOpen={picking} active={list} counts={counts} onClose={() => setPicking(false)} onPick={(value) => { setPicking(false); onList(value); }} />
    </div>
  );
}
