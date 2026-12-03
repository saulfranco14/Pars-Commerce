"use client";

import { useState } from "react";
import { ChevronDown, Download, Eye, MessageSquarePlus } from "lucide-react";

import { FilterTabs } from "@/components/ui/FilterTabs";
import { adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { conversationItems } from "@/features/growth/helpers/conversation";
import { historyDays } from "@/features/growth/helpers/historyDays";
import { formatDayTime } from "@/features/growth/helpers/leadPipeline";
import { formatVisitSeconds, paraEventDetail } from "@/features/growth/helpers/paraSession";
import { giroCopy } from "@/features/growth/constants/giroCopy";
import { LEAD_EVENT_LABEL, PROSPECT_EVENT_LABEL } from "@/features/growth/constants/leadStages";

import type { ConversationFilter, ConversationItem, HistoryEntry } from "@/features/growth/interfaces/conversation";
import type { LeadConversationProps, LeadEvent } from "@/features/growth/interfaces/lead";

const FILTERS: Array<{ value: ConversationFilter; label: string }> = [
  { value: "todo", label: "Todo" },
  { value: "mensajes", label: "Mensajes" },
  { value: "tienda", label: "Su página" },
  { value: "notas", label: "Notas y cambios" },
];

const time = (iso: string) => new Date(iso).toLocaleTimeString("es-MX", { timeZone: "America/Mexico_City", hour: "numeric", minute: "2-digit" });

function who(event: LeadEvent, viewerId: string | null): string {
  if (event.actor === "prospect") return "El negocio";
  if (event.actor === "system") return "Tlaco";
  if (event.actor_user_id && event.actor_user_id === viewerId) return "Tú";
  return event.actor_name ?? "El equipo";
}

function detail(event: LeadEvent): string {
  const { payload } = event;
  const parts = [
    event.type === "giro_corrected" && typeof payload.giro === "string" ? `${giroCopy(String(payload.previous)).label} → ${giroCopy(payload.giro).label}` : null,
    typeof payload.at === "string" ? formatDayTime(payload.at) : null,
    event.type !== "objection_chosen" && typeof payload.reason === "string" ? payload.reason : null,
  ].filter(Boolean);
  return `${parts.length ? ` · ${parts.join(" · ")}` : ""}${paraEventDetail(event.type, payload)}`;
}

function Row({ item, viewerId }: { item: ConversationItem; viewerId: string | null }) {
  const { event } = item;
  const meta = `${who(event, viewerId)} · ${time(event.created_at)}${event.template_label ? ` · ${event.template_label.toLowerCase()}` : ""}`;
  if (item.kind === "out" || item.kind === "in") {
    const out = item.kind === "out";
    return (
      <li className={`grid max-w-[92%] gap-1 ${out ? "justify-self-end" : "justify-self-start"}`}>
        <span className={`text-xs text-muted-foreground ${out ? "text-right" : ""}`}>{meta}</span>
        <p className={`whitespace-pre-wrap rounded-2xl px-3 py-2 text-sm leading-relaxed text-foreground ${out ? "rounded-tr-sm bg-accent/10" : "rounded-tl-sm border border-border bg-surface-raised"}`}>
          {item.text ?? (out ? `${LEAD_EVENT_LABEL[event.type] ?? "Mensaje"} (sin copia del texto)` : LEAD_EVENT_LABEL[event.type] ?? "Respondió")}
        </p>
      </li>
    );
  }
  return (
    <li className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-3 border-l-2 border-border-soft pl-3 text-sm">
      <span className="text-foreground">{(event.actor === "prospect" ? PROSPECT_EVENT_LABEL[event.type] : undefined) ?? LEAD_EVENT_LABEL[event.type] ?? "Actividad"}{detail(event)}</span>
      <span className="text-xs text-muted-foreground">{time(event.created_at)}</span>
      <span className="col-span-2 text-xs text-muted-foreground">{who(event, viewerId)}</span>
      {item.text ? <span className="col-span-2 mt-1 rounded-lg bg-border-soft/50 px-2 py-1 text-muted-foreground">“{item.text}”</span> : null}
    </li>
  );
}

function PageVisits({ entry }: { entry: Extract<HistoryEntry, { kind: "page" }> }) {
  const [open, setOpen] = useState(false);
  const single = entry.visits === 1 && entry.lines.length <= 1;
  const line = entry.lines[0];
  const title = single
    ? `Abrió su página${line?.seconds ? ` ${formatVisitSeconds(line.seconds)}` : ""}`
    : `${entry.visits === 1 ? `Vio ${entry.lines.length} de sus páginas` : `${entry.visits} visitas a sus páginas`}${entry.seconds ? ` · ${formatVisitSeconds(entry.seconds)}` : ""}`;
  const facts = single
    ? [line?.seen ? `vio ${line.seen}` : null, line?.tapped ? `tocó ${line.tapped}` : null, entry.downloads ? "descargó sus anuncios" : null, entry.orders ? "hizo un pedido de prueba" : null]
    : [entry.downloads ? `descargó sus anuncios ${entry.downloads === 1 ? "1 vez" : `${entry.downloads} veces`}` : null, entry.edits ? "cambió sus anuncios" : null, entry.orders ? "hizo un pedido de prueba" : null, `de ${time(entry.firstAt)} a ${time(entry.lastAt)}`];
  const subtitle = facts.filter(Boolean).join(" · ");

  return (
    <li className={`grid gap-2 rounded-2xl p-3 ${single ? "" : "bg-surface-raised"}`}>
      <div className="grid grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3">
        <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${entry.downloads ? "bg-accent/10 text-accent" : "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300"}`}>
          {entry.downloads ? <Download className="h-4.5 w-4.5" aria-hidden /> : <Eye className="h-4.5 w-4.5" aria-hidden />}
        </span>
        <span className="grid min-w-0">
          <span className="text-sm font-bold text-foreground">{title}</span>
          {subtitle ? <span className="text-xs text-muted-foreground first-letter:uppercase">{subtitle}</span> : null}
        </span>
        {single ? (
          <span className="text-xs text-muted-foreground">{time(entry.lastAt)}</span>
        ) : (
          <button type="button" aria-expanded={open} onClick={() => setOpen((value) => !value)} className="inline-flex min-h-10 cursor-pointer items-center gap-1 rounded-lg border border-border bg-surface px-3 text-xs font-semibold text-foreground hover:bg-border-soft/60">
            {open ? "Ocultar" : `Ver las ${entry.lines.length}`}<ChevronDown className={`h-3.5 w-3.5 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
          </button>
        )}
      </div>
      {open && entry.lines.length ? (
        <ul className="grid gap-1.5 pl-13 text-xs">
          {entry.lines.map((visit) => (
            <li key={visit.at} className="grid grid-cols-[4.5rem_minmax(0,1fr)] gap-2">
              <span className="text-muted-foreground">{time(visit.at)}</span>
              <span className="text-foreground">
                {visit.seconds ? <b>{formatVisitSeconds(visit.seconds)}</b> : null}
                {visit.seen ? ` · vio ${visit.seen}` : ""}
                {visit.tapped ? ` · tocó ${visit.tapped}` : ""}
                {visit.downloaded ? <b className="text-accent"> · descargó sus anuncios</b> : null}
              </span>
            </li>
          ))}
        </ul>
      ) : null}
    </li>
  );
}

/** What happened with this business, newest day first; visits to their page collapse per day. */
export function LeadConversation({ events, viewerId, onLogReply }: LeadConversationProps) {
  const [filter, setFilter] = useState<ConversationFilter>("todo");
  const days = historyDays(conversationItems(events, filter));

  return (
    <section className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5" aria-label="Historial">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="text-base font-bold text-foreground">Historial</h3>
        {onLogReply ? (
          <button type="button" onClick={onLogReply} className={`${adminActionButtonText} -mr-3`}>
            <MessageSquarePlus className="h-4 w-4" aria-hidden />Pegar lo que contestó
          </button>
        ) : null}
      </div>
      <FilterTabs tabs={FILTERS} activeValue={filter} onTabChange={(value) => setFilter(value as ConversationFilter)} ariaLabel="Qué ver" />
      {days.length ? (
        <div className="grid gap-4">
          {days.map((day) => (
            <div key={day.key} className="grid gap-2">
              <p className="text-xs font-bold text-muted-foreground">{day.label}</p>
              <ol className="grid gap-3">
                {day.entries.map((entry) =>
                  entry.kind === "page" ? <PageVisits key={entry.id} entry={entry} /> : <Row key={entry.item.event.id} item={entry.item} viewerId={viewerId} />,
                )}
              </ol>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{filter === "todo" ? "Todavía no hay actividad con este negocio." : "Nada en esta vista todavía."}</p>
      )}
    </section>
  );
}
