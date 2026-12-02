"use client";

import { formatVisitSeconds } from "@/features/growth/helpers/paraSession";
import { formatDayTime } from "@/features/growth/helpers/leadPipeline";
import { timeAgo } from "@/features/growth/helpers/nextActionReason";
import { visitDayLong } from "@/features/growth/helpers/paraVisit";
import { PARA_OBJECTION_LABEL, PARA_VISIT_SLOT_LABEL } from "@/features/growth/constants/para";

import type { LeadSummaryCardProps } from "@/features/growth/interfaces/lead";
import type { ParaObjection, ParaVisitSlot } from "@/features/growth/interfaces/para";

function Stat({ value, label, strong = false, small = false }: { value: string; label: string; strong?: boolean; small?: boolean }) {
  return (
    <div className={`grid min-w-0 content-start gap-0.5 rounded-xl px-3 py-2.5 ${strong ? "bg-accent/10" : "bg-surface-raised"}`}>
      <span className={`font-bold tracking-tight tabular-nums ${small ? "pt-1.5 text-sm first-letter:uppercase" : "text-2xl"} ${strong ? "text-accent" : "text-foreground"}`}>{value}</span>
      <span className={`text-xs ${strong ? "font-semibold text-accent" : "text-muted-foreground"}`}>{label}</span>
    </div>
  );
}

function Chips({ label, items }: { label: string; items: string[] }) {
  if (!items.length) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      <span className="text-xs font-semibold text-muted-foreground">{label}</span>
      {items.map((item) => <span key={item} className="rounded-full border border-border px-2.5 py-1 text-xs text-foreground first-letter:uppercase">{item}</span>)}
    </div>
  );
}

/** «Qué hizo en su página»: visits, time, downloads, what they looked at, and how far they got. */
export function LeadSummaryCard({ summary }: LeadSummaryCardProps) {
  const now = new Date();
  const extra = [
    summary.objection ? `Dijo qué le falta: «${PARA_OBJECTION_LABEL[summary.objection as ParaObjection] ?? summary.objection}»` : null,
    summary.visitRequest ? `Pidió visita${summary.visitRequest.day ? ` el ${visitDayLong(summary.visitRequest.day)}` : ""}${summary.visitRequest.slot ? ` ${PARA_VISIT_SLOT_LABEL[summary.visitRequest.slot as ParaVisitSlot] ?? ""}` : ""}` : null,
  ].filter((line): line is string => Boolean(line));

  return (
    <section className="grid gap-3 rounded-2xl border border-border bg-surface p-4 sm:p-5" aria-label="Qué hizo en su página">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-bold text-foreground">Qué hizo en su página</h3>
        <span className="text-xs text-muted-foreground">
          {summary.sent ? `Le escribiste ${summary.sent === 1 ? "1 vez" : `${summary.sent} veces`}${summary.lastSentAt ? `, la última ${timeAgo(summary.lastSentAt, now)}` : ""}` : "Todavía no le escribes"}
        </span>
      </div>

      {summary.views ? (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            <Stat value={String(summary.views)} label={summary.views === 1 ? "vez la abrió" : "veces la abrió"} />
            <Stat value={summary.totalSeconds ? formatVisitSeconds(summary.totalSeconds) : "—"} label="en total" />
            <Stat value={String(summary.downloads)} label={summary.downloads === 1 ? "vez descargó sus anuncios" : "veces descargó sus anuncios"} strong={summary.downloads > 0} />
            <Stat value={summary.lastViewAt ? formatDayTime(summary.lastViewAt) : "—"} label="última vez" small />
          </div>
          <Chips label="Vio:" items={summary.seen} />
          <Chips label="Tocó:" items={summary.tapped} />
          {extra.map((line) => <p key={line} className="text-sm text-foreground">{line}</p>)}
          <p className={`rounded-xl px-3 py-2 text-sm ${summary.claimClicked ? "bg-emerald-50 text-emerald-800 dark:bg-emerald-950/30 dark:text-emerald-300" : "bg-amber-50 text-amber-800 dark:bg-amber-950/30 dark:text-amber-300"}`}>
            {summary.claimClicked ? "Ya tocó «Guardar»: está a un paso de crear su cuenta." : "Todavía no toca «Guardar»: falta que cree su cuenta."}
          </p>
        </>
      ) : (
        <p className="text-sm text-muted-foreground">Todavía no abre su página.</p>
      )}

      {summary.repliedAt ? (
        <p className="text-sm text-foreground">
          <b>Respondió {timeAgo(summary.repliedAt, now)}</b>{summary.lastReply ? <span className="text-muted-foreground"> · «{summary.lastReply}»</span> : null}
        </p>
      ) : null}
    </section>
  );
}
