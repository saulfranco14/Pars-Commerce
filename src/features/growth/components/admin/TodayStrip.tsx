"use client";

import { useMemo } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Footprints, MessageCircle, PauseCircle } from "lucide-react";

import { useMyDay } from "@/features/growth/hooks/useMyDay";
import { useTodayRoute } from "@/features/growth/hooks/useTodayRoute";
import { useWhatsappPace } from "@/features/growth/hooks/useWhatsappPace";
import { TlacoAiCard } from "@/features/growth/components/admin/TlacoAiCard";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { groupDueLeads } from "@/features/growth/helpers/followUpList";
import { formatPauseEnd } from "@/features/growth/helpers/whatsappPace";
import { TODAY_STEP_TARGET } from "@/features/growth/constants/tlacoAi";
import { visitPath } from "@/features/growth/constants/routes";
import { startQueue } from "@/features/growth/services/leadQueue";

import type { TodayStripProps } from "@/features/growth/interfaces/prospects";
import type { TodayFacts, TodayStepAction } from "@/features/growth/interfaces/tlacoAi";

const statClass = "grid min-h-16 min-w-0 content-start gap-0.5 rounded-xl border px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent/50";

function todayLabel(): string {
  return new Intl.DateTimeFormat("es-MX", { weekday: "long", day: "numeric", month: "short", timeZone: "America/Mexico_City" }).format(new Date());
}

function plural(count: number, one: string, many: string): string {
  return `${count.toLocaleString("es-MX")} ${count === 1 ? one : many}`;
}

/** «Tu día» as one strip above the work: what to do today, flyers and visits, and how WhatsApp stands. */
export function TodayStrip({ board, onList, onRoute }: TodayStripProps) {
  const router = useRouter();
  const { data: day } = useMyDay();
  const { pace } = useWhatsappPace();
  const route = useTodayRoute();
  const grouped = useMemo(() => groupDueLeads(board?.due ?? []), [board]);
  const replied = grouped.replied;
  const hot = grouped.opened.length;
  const due = board?.counts.due_today ?? 0;
  const field = day?.field;
  const facts = useMemo<TodayFacts | null>(() => {
    if (!board || !day) return null;
    const repliedName = replied.length === 1 ? formatBusinessName(replied[0].business_name) : null;
    return { dueToday: due, overdue: board.counts.overdue, replied: replied.length, hot, cold: 0, sentToday: day.sent_today, dailyGoal: day.daily_goal, visitsToday: day.visits_today, repliedName };
  }, [board, day, replied, hot, due]);

  const onStep = (action: TodayStepAction) => {
    const target = TODAY_STEP_TARGET[action];
    if ("list" in target) onList(target.list);
    else if ("path" in target) router.push(target.path);
  };

  const stat = (value: number, label: string, onClick: () => void, strong = false) => (
    <button type="button" onClick={onClick} className={`${statClass} ${strong && value ? "border-accent/50 bg-accent/10" : "border-border bg-surface-raised hover:bg-border-soft/50"}`}>
      <strong className={`text-xl font-bold leading-tight tabular-nums ${strong && value ? "text-accent" : "text-foreground"}`}>{value.toLocaleString("es-MX")}</strong>
      <span className="text-xs leading-snug text-muted-foreground">{label}</span>
    </button>
  );

  const paused = pace?.blocked === "pause" && pace.waitUntil;

  return (
    <section className="grid gap-3 rounded-2xl border border-border bg-surface p-3 sm:p-4 xl:grid-cols-[auto_minmax(0,1fr)_minmax(0,18rem)] xl:items-center xl:gap-4" aria-label="Tu día">
      <h2 className="text-sm font-bold text-foreground first-letter:uppercase xl:w-28">Tu día, <span className="font-semibold text-muted-foreground">{todayLabel()}</span></h2>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {stat(due, "por trabajar", () => onList("hoy"))}
        {stat(replied.length, "respondieron: contéstales", () => onList("conversando"), true)}
        {stat(hot, "abrieron su página: llama", () => onList("caliente"))}
        {route.stops.length ? (
          <Link
            href={visitPath(route.stops[0].id)}
            onClick={() => startQueue("Ruta de hoy", route.stops.map((stop) => ({ id: stop.id, name: stop.name })))}
            className={`${statClass} border-border bg-surface-raised hover:bg-border-soft/50`}
          >
            <strong className="text-xl font-bold leading-tight tabular-nums text-foreground">{route.stops.length}</strong>
            <span className="text-xs leading-snug text-muted-foreground">en tu ruta de hoy: empezar</span>
          </Link>
        ) : (
          stat(0, "en tu ruta de hoy", onRoute)
        )}
      </div>

      <div className="grid gap-1.5 border-t border-border-soft pt-2 text-sm xl:border-0 xl:border-l xl:pl-4 xl:pt-0">
        <p className="inline-flex items-start gap-2 text-muted-foreground">
          <Footprints className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <span>
            <b className="text-foreground">Volantes y visitas hoy:</b>{" "}
            {field ? `${plural(field.visits, "visita", "visitas")}, ${field.scans.toLocaleString("es-MX")} escanearon, ${plural(field.registrations, "registro", "registros")}` : "…"}
          </span>
        </p>
        <p className="inline-flex items-start gap-2 text-muted-foreground">
          {paused ? <PauseCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" aria-hidden /> : <MessageCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />}
          <span>
            {paused ? <><b className="text-foreground">WhatsApp en pausa hasta {formatPauseEnd(pace.waitUntil as Date)}.</b> </> : null}
            Primeros mensajes: <b className="text-foreground tabular-nums">{pace ? `${pace.sentToday} de ${pace.dailyCap}` : "…"}</b>
            {paused || pace?.blocked === "day" ? ". Hoy toca llamar y visitar." : null}
          </span>
        </p>
      </div>

      <TlacoAiCard facts={facts} onStep={onStep} floatingOnly />
    </section>
  );
}
