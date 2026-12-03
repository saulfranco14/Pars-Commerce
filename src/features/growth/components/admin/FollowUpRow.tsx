import Link from "next/link";
import { CalendarClock, ChevronRight, Clock, Eye, Footprints, MapPin, MessageSquareReply, Phone, Rocket } from "lucide-react";

import { buildDirectionsLink, buildMapsSearchLink } from "@/features/growth/helpers/buildWaLink";
import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { calendarDaysBetween, nextStepDue } from "@/features/growth/helpers/leadPipeline";
import { pageActivityPhrase } from "@/features/growth/helpers/pageActivity";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { leadPath, visitPath } from "@/features/growth/constants/routes";
import { markOpenedFromList } from "@/features/growth/services/leadsReturn";

import type { StatusTone } from "@/components/admin/StatusBadge";
import type { LeadStage } from "@/features/growth/interfaces/lead";
import type { FollowUpRowProps } from "@/features/growth/interfaces/prospects";

const STAGE_ICON: Partial<Record<LeadStage, { icon: typeof Clock; className: string }>> = {
  conversando: { icon: MessageSquareReply, className: "bg-accent/10 text-accent" },
  caliente: { icon: Eye, className: "bg-amber-100 text-amber-700 dark:bg-amber-950/40 dark:text-amber-300" },
  cita: { icon: CalendarClock, className: "bg-accent/10 text-accent" },
  registrado: { icon: Rocket, className: "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300" },
};

const WHEN_CLASS: Partial<Record<StatusTone, string>> = {
  danger: "text-red-600 dark:text-red-400",
  warning: "text-amber-700 dark:text-amber-300",
};

const actionClass = "inline-flex min-h-11 shrink-0 cursor-pointer items-center justify-center gap-1.5 rounded-lg border px-3 text-sm font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";
const primaryAction = `${actionClass} border-accent bg-accent text-accent-foreground hover:bg-accent/90`;
const secondaryAction = `${actionClass} border-border bg-surface text-foreground hover:bg-border-soft/60`;

/** «hace 2 d», «ayer», «hoy»: short enough to leave the name room on a phone. */
function shortWhen(lead: FollowUpRowProps["lead"], now: Date, fallback: string): string {
  if (lead.stage === "cita" || !lead.next_step_at) return fallback;
  const days = calendarDaysBetween(now, new Date(lead.next_step_at));
  if (days === 0) return "hoy";
  if (days === -1) return "ayer";
  if (days === 1) return "mañana";
  return days < 0 ? `hace ${-days} d` : `en ${days} d`;
}

/** One prospect in two lines, with the one move its group asks for (Contestar, Llamar, Visitar, Cómo llegar). */
export function FollowUpRow({ lead, action, now, showOwner, viewerId, onOpen }: FollowUpRowProps) {
  const due = nextStepDue(lead, now);
  const late = due?.tone === "danger";
  const mark = lead.next_step === "llamada" ? { icon: Phone, className: "bg-accent/10 text-accent" } : STAGE_ICON[lead.stage] ?? { icon: Clock, className: late ? "bg-red-50 text-red-600 dark:bg-red-950/40 dark:text-red-400" : "bg-border-soft text-muted-foreground" };
  const Icon = mark.icon;
  const name = formatBusinessName(lead.business_name);
  const place = [lead.colonia ? formatBusinessName(lead.colonia) : null, zoneByMunicipio(lead.municipio)?.label ?? lead.municipio].filter(Boolean).join(", ");
  const owner = showOwner && lead.owner_user_id !== viewerId ? (lead.owner_name ? `Lo trabaja ${lead.owner_name}` : "Sin asignar") : null;
  // «Por qué ahora»: what they did on their page beats the generic step label.
  const detail = lead.next_step_note ?? pageActivityPhrase(lead) ?? due?.label ?? null;
  const opens = lead.page_opens ?? 0;
  const open = () => {
    markOpenedFromList();
    onOpen();
  };
  const phone = lead.phone_e164 ? <a href={`tel:${lead.phone_e164}`} className={action === "call" ? primaryAction : secondaryAction}><Phone className="h-4 w-4" aria-hidden />Llamar</a> : null;

  return (
    <div className="grid min-h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 pr-3 transition-colors hover:bg-surface-raised">
      <Link
        href={leadPath(lead.id)}
        onClick={open}
        className="grid min-w-0 grid-cols-[2.5rem_minmax(0,1fr)_auto] items-center gap-3 py-2.5 pl-3 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      >
        {opens ? (
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-amber-100 text-base font-bold tabular-nums text-amber-800 dark:bg-amber-950/40 dark:text-amber-300" title={`Abrió su página ${opens} ${opens === 1 ? "vez" : "veces"}`}>{opens}</span>
        ) : (
          <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${mark.className}`}><Icon className="h-4.5 w-4.5" aria-hidden /></span>
        )}
        <span className="grid min-w-0">
          <span className="truncate text-sm font-bold text-foreground sm:text-base">{name}</span>
          <span className="truncate text-xs text-muted-foreground sm:text-sm">
            {detail ? <b className="font-semibold text-foreground">{detail}</b> : null}
            {detail && place ? " · " : null}{place}{owner ? ` · ${owner}` : null}
          </span>
        </span>
        <span className={`inline-flex items-center gap-1 whitespace-nowrap text-xs font-bold ${due ? WHEN_CLASS[due.tone] ?? "text-muted-foreground" : "text-muted-foreground"}`}>
          {due ? <span title={due.when}>{shortWhen(lead, now, due.when)}</span> : null}
          {action ? null : <ChevronRight className="h-4 w-4 text-muted-foreground" aria-hidden />}
        </span>
      </Link>

      {action === "reply" ? (
        <Link href={leadPath(lead.id)} onClick={open} className={primaryAction} aria-label={`Contestar a ${name}`}><MessageSquareReply className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Contestar</span></Link>
      ) : action === "call_visit" ? (
        <span className="flex gap-2">
          {phone}
          <Link href={visitPath(lead.id)} className={secondaryAction} aria-label={`Visitar a ${name}`}><Footprints className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Visitar</span></Link>
        </span>
      ) : action === "call" ? (
        phone ?? <Link href={visitPath(lead.id)} className={primaryAction}><Footprints className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Visitar</span></Link>
      ) : action === "directions" ? (
        <a href={lead.lat != null && lead.lng != null ? buildDirectionsLink(lead.lat, lead.lng) : buildMapsSearchLink(lead)} target="_blank" rel="noopener noreferrer" className={primaryAction}>
          <MapPin className="h-4 w-4" aria-hidden /><span className="hidden sm:inline">Llegar</span>
        </a>
      ) : null}
    </div>
  );
}
