import { weekdayOf } from "@/features/ventas/helpers/commercialCalendar";
import { formatPeso } from "@/lib/formatPeso";

import type { WeekReport } from "@/features/ventas/interfaces/weekReport";

const WEEKDAY = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export function dayLabel(date: string): string {
  return `${WEEKDAY[weekdayOf(date)]} ${Number(date.slice(8))}`;
}

/** One series, 14 days: last week muted, this week in accent, low days in amber. */
export function WeekReportBars({ report }: { report: WeekReport }) {
  const max = Math.max(1, ...report.days.map((day) => day.total));
  const low = new Set(report.lowDays.map((day) => day.date));
  return (
    <figure className="grid gap-2">
      <div className="flex h-28 items-end gap-0.5 border-b border-border" aria-hidden>
        {report.days.map((day, index) => (
          <span
            key={day.date}
            title={`${dayLabel(day.date)}: ${formatPeso(day.total)}`}
            className={`min-h-0.5 flex-1 rounded-t ${low.has(day.date) ? "bg-amber-400" : index >= 7 ? "bg-accent" : "bg-border"}`}
            style={{ height: `${(day.total / max) * 100}%` }}
          />
        ))}
      </div>
      <figcaption className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-border" />Semana anterior</span>
        <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-accent" />Esta semana</span>
        {report.lowDays.length ? <span className="inline-flex items-center gap-1.5"><i className="h-2.5 w-2.5 rounded-sm bg-amber-400" />Día bajo</span> : null}
      </figcaption>
      <table className="sr-only">
        <caption>Ventas por día, últimos 14 días</caption>
        <tbody>
          {report.days.map((day) => (
            <tr key={day.date}><th scope="row">{dayLabel(day.date)}</th><td>{formatPeso(day.total)}</td></tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}
