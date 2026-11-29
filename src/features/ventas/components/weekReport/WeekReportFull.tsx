"use client";

import Link from "next/link";
import { ArrowRight, CalendarDays, CheckCircle2, Circle, ExternalLink, Sparkles, TrendingDown, TrendingUp, Wallet } from "lucide-react";

import { adminActionButtonPrimary, adminActionButtonSecondary, actionPair, pageSecondaryAction } from "@/components/admin/actionButtonClasses";
import { Notification } from "@/components/ui/Notification";
import { WeekReportBars, dayLabel } from "@/features/ventas/components/weekReport/WeekReportBars";
import { WeekReportZone } from "@/features/ventas/components/weekReport/WeekReportZone";

import { CAUSE_LEVEL, CAUSE_SOURCE } from "@/features/ventas/constants/weekReportLabels";
import { formatPeso } from "@/lib/formatPeso";

import type { WeekReportRow } from "@/features/ventas/interfaces/weekReport";

interface WeekReportFullProps {
  report: WeekReportRow;
  tenantSlug: string;
  located: boolean;
  canEditExpenses: boolean;
  onExpenses: () => void;
  onToggleTask: () => void;
}

function Kpi({ value, label }: { value: string; label: string }) {
  return (
    <div className="grid gap-0.5 rounded-2xl bg-border-soft/60 p-3">
      <span className="text-lg font-bold tabular-nums text-foreground">{value}</span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}

/** Everything behind the four screens: numbers, minimum, zone, «por qué», outside, task and sources. */
export function WeekReportFull({ report, tenantSlug, located, canEditExpenses, onExpenses, onToggleTask }: WeekReportFullProps) {
  const { payload } = report;
  const { sales, minimum, task, review, narrative, outside } = payload;
  const down = sales.change != null && sales.change < 0;
  const TrendIcon = down ? TrendingDown : TrendingUp;
  const causes = payload.causes.filter((cause) => cause.short || cause.level === "descartado");

  return (
    <div className="grid gap-4">
      <section className="grid gap-1 rounded-3xl bg-accent p-4 text-accent-foreground shadow-md shadow-accent/20 sm:p-6">
        <p className="text-xs font-bold uppercase tracking-wider opacity-80">Su semana · {dayLabel(payload.period.from)} al {dayLabel(payload.period.to)}</p>
        <p className="text-xl font-bold tracking-tight text-balance sm:text-2xl">{narrative.verdict}</p>
        <p className="text-sm opacity-90">{narrative.sub}</p>
      </section>

      {payload.failures.length ? <Notification tone="warning" title="Faltó información esta vez" message={`No respondió: ${payload.failures.join(", ")}. Lo demás está completo; no se muestra como cero.`} /> : null}
      {payload.reusedFrom ? <Notification tone="info" message="Números al día. La zona, el «por qué» y la tarea son los del último reporte completo." /> : null}

      <section className="grid gap-4 rounded-3xl border border-border bg-surface p-4 sm:p-6">
        <div className="grid gap-1">
          <p className="text-4xl font-bold tracking-tight tabular-nums text-foreground sm:text-5xl">{formatPeso(sales.total)}</p>
          {sales.change != null ? (
            <p className={`inline-flex items-center gap-1.5 text-sm font-semibold ${down ? "text-amber-700 dark:text-amber-300" : "text-emerald-700 dark:text-emerald-300"}`}>
              <TrendIcon className="h-4 w-4" aria-hidden />
              {down ? `${Math.abs(sales.change)}% menos` : `${sales.change}% más`} que la semana anterior ({formatPeso(sales.previousTotal)})
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">Todavía no hay ventas de la semana anterior para comparar.</p>
          )}
        </div>
        <div className="grid grid-cols-3 gap-2">
          <Kpi value={String(sales.orders)} label={`ventas · antes ${sales.previousOrders}`} />
          <Kpi value={sales.ticket != null ? formatPeso(sales.ticket) : "—"} label={`por venta · antes ${sales.previousTicket != null ? formatPeso(sales.previousTicket) : "—"}`} />
          <Kpi value={sales.bestDay ? dayLabel(sales.bestDay.date) : "—"} label={sales.bestHours ? `mejor día · ${sales.bestHours.fromHour} a ${sales.bestHours.toHour} h` : "mejor día"} />
        </div>
        <WeekReportBars report={sales} />
      </section>

      <section className="grid gap-3 rounded-3xl border border-border bg-surface p-4 sm:p-6">
        <h3 className="inline-flex items-center gap-2 text-base font-bold text-foreground"><Wallet className="h-4 w-4 text-accent" aria-hidden />¿Cuánto debería vender?</h3>
        {minimum ? (
          <>
            <div className="grid gap-1.5">
              <div className="relative h-3 rounded-full bg-border-soft" aria-hidden>
                <span className={`absolute inset-y-0 left-0 rounded-full ${minimum.gap > 0 ? "bg-amber-400" : "bg-emerald-500"}`} style={{ width: `${Math.min(100, (minimum.averageDaily / Math.max(1, minimum.dailyMinimum * 1.5)) * 100)}%` }} />
                <span className="absolute -inset-y-1 w-0.5 bg-foreground" style={{ left: `${100 / 1.5}%` }} />
              </div>
              <div className="flex justify-between text-xs tabular-nums text-muted-foreground"><span>Promedió {formatPeso(minimum.averageDaily)} al día</span><span>Mínimo {formatPeso(minimum.dailyMinimum)}</span></div>
            </div>
            <p className="text-sm text-muted-foreground">
              Con gastos de {formatPeso(minimum.monthlyFixed)} al mes y {minimum.openDays} días abiertos.{" "}
              {minimum.gap > 0 ? `Le faltaron ${formatPeso(minimum.gap)} diarios para no perder.` : "Esta semana cubrió sus gastos."}
            </p>
            {canEditExpenses ? <button type="button" onClick={onExpenses} className={pageSecondaryAction}><Wallet className="h-4 w-4" aria-hidden />Gastos</button> : null}
          </>
        ) : (
          <>
            <p className="text-sm text-muted-foreground">Díganos sus gastos del mes y le calculamos lo mínimo que tiene que vender al día para no perder.</p>
            {canEditExpenses ? <button type="button" onClick={onExpenses} className={pageSecondaryAction}><Wallet className="h-4 w-4" aria-hidden />Gastos</button> : <p className="text-xs text-muted-foreground">Los captura quien administra el negocio.</p>}
          </>
        )}
      </section>

      <WeekReportZone zone={payload.zone} located={located} tenantSlug={tenantSlug} sales={sales} minimum={minimum} />

      {causes.length ? (
        <section className="grid gap-3 rounded-3xl border border-border bg-surface p-4 sm:p-6">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-foreground">{down ? "Por qué bajó" : "Qué pasó"}</h3>
            {narrative.source === "ia" ? <span className="inline-flex items-center gap-1 text-xs font-semibold text-accent"><Sparkles className="h-3.5 w-3.5" aria-hidden />La IA lo explica</span> : null}
          </div>
          <ol className="grid gap-3">
            {causes.map((cause, index) => (
              <li key={cause.id} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-sm">
                <span className="flex h-6 w-6 items-center justify-center rounded-full bg-border-soft text-xs font-bold text-muted-foreground">{index + 1}</span>
                <span className="text-foreground">
                  {cause.text}{" "}
                  <span className={`text-xs font-bold uppercase tracking-wide ${CAUSE_LEVEL[cause.level].className}`}>{CAUSE_LEVEL[cause.level].label}</span>
                  <span className="text-xs text-muted-foreground"> · {CAUSE_SOURCE[cause.source]}</span>
                </span>
              </li>
            ))}
          </ol>
          <p className="text-xs text-muted-foreground">«Probable»: lo dicen sus ventas. «Coincide»: pasó al mismo tiempo; no sabemos si fue la causa.</p>
        </section>
      ) : null}

      {outside ? (
        <section className="grid gap-2 rounded-3xl border border-accent/25 bg-accent/5 p-4 sm:p-6">
          <h3 className="inline-flex items-center gap-2 text-base font-bold text-accent"><Sparkles className="h-4 w-4" aria-hidden />Lo que pasó afuera{sales.place ? ` · ${sales.place}` : ""}</h3>
          <ul className="grid gap-2 text-sm">
            {outside.items.map((item) => <li key={item.title}><b className="text-foreground">{item.title}.</b> <span className="text-muted-foreground">{item.detail}</span></li>)}
          </ul>
          <div className="flex flex-wrap gap-x-3 text-xs">
            {outside.sources.map((source) => (
              <a key={source.url} href={source.url} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-8 items-center gap-1 text-muted-foreground underline underline-offset-2 hover:text-foreground">{source.title}<ExternalLink className="h-3 w-3" aria-hidden /></a>
            ))}
          </div>
          <p className="text-xs text-muted-foreground">Lo busca la IA en Google. Revise las fuentes: puede equivocarse.</p>
        </section>
      ) : null}

      {sales.upcoming ? (
        <p className="inline-flex items-center gap-2 text-sm text-foreground"><CalendarDays className="h-4 w-4 text-accent" aria-hidden />Viene {sales.upcoming.label} en {sales.upcoming.inDays} días.</p>
      ) : null}

      {task ? (
        <section className="grid gap-3 rounded-3xl border-2 border-accent bg-surface p-4 sm:p-6">
          <p className="text-xs font-bold uppercase tracking-wider text-accent">Su tarea de esta semana</p>
          <p className="text-lg font-bold text-foreground">{task.text}</p>
          <ul className="grid gap-1 text-sm text-foreground">{task.steps.map((step) => <li key={step}>{step}</li>)}</ul>
          <p className="text-sm text-muted-foreground">{task.criterion}</p>
          <div className={actionPair}>
            <button type="button" onClick={onToggleTask} className={adminActionButtonSecondary} aria-pressed={Boolean(report.taskDoneAt)}>
              {report.taskDoneAt ? <CheckCircle2 className="h-4 w-4 text-emerald-600" aria-hidden /> : <Circle className="h-4 w-4" aria-hidden />}
              {report.taskDoneAt ? "Hecha" : "Hecho"}
            </button>
            {task.action ? (
              <Link href={task.action.href} className={adminActionButtonPrimary}>{task.action.label}<ArrowRight className="h-4 w-4" aria-hidden /></Link>
            ) : null}
          </div>
        </section>
      ) : null}

      {review ? <Notification tone={review.met ? "success" : "info"} title={review.text} message={review.result} /> : null}

      <section className="grid gap-1 text-xs text-muted-foreground">
        <p className="font-bold uppercase tracking-wider">Fuentes de este reporte</p>
        {payload.sources.map((source) => <p key={source.label}>{source.label}: {source.detail}</p>)}
      </section>
    </div>
  );
}
