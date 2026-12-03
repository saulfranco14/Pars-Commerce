"use client";

import { AlertTriangle, Plus, X } from "lucide-react";

import { useVisitHours } from "@/features/growth/hooks/useVisitHours";
import { EmptyState } from "@/components/admin/EmptyState";
import { adminActionButtonIcon, adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";

import { GROWTH_MUNICIPIOS } from "@/features/growth/constants/growthRoles";
import { VISIT_DAY_END, VISIT_DAY_START, VISIT_NOTICE_OPTIONS, VISIT_RANGES_MAX, VISIT_SLOT_OPTIONS, VISIT_WEEK, VISIT_WEEKS_OPTIONS } from "@/features/growth/constants/visitHours";
import { zoneByMunicipio } from "@/features/growth/constants/zoneCopy";
import { clockLong } from "@/features/growth/helpers/visitSlots";

const selectClass = "input-form min-h-11 w-full min-w-0 rounded-xl border border-border bg-surface px-2.5 text-[15px] font-semibold text-foreground focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/20";
const checkClass = "h-5 w-5 shrink-0 cursor-pointer accent-(--accent)";
const TIMES = Array.from({ length: (VISIT_DAY_END - VISIT_DAY_START) / 30 + 1 }, (_, index) => VISIT_DAY_START + index * 30);

/** When this person goes out to visit: the days and hours a business can pick from its link. */
export function VisitHoursView() {
  const view = useVisitHours();

  if (view.isLoading && !view.loaded) return <LoadingBlock message="Cargando tus horarios…" variant="skeleton" />;
  if (view.error && !view.loaded) return <EmptyState icon={AlertTriangle} title="No pudimos cargar tus horarios" description="Intenta de nuevo en un momento." tone="muted" />;

  return (
    <div className="grid max-w-3xl grid-cols-1 gap-4">
      {view.notice ? <Notification tone={view.notice.tone} message={view.notice.message} onDismiss={view.clearNotice} /> : null}

      <section aria-label="Días y horas" className="divide-y divide-border-soft overflow-hidden rounded-2xl border border-border bg-surface">
        {VISIT_WEEK.map(({ day, label }) => {
          const ranges = view.hours.days[day] ?? [];
          return (
            <div key={day} className="grid gap-2 px-4 py-3 sm:grid-cols-[9rem_minmax(0,1fr)] sm:gap-5 sm:px-5">
              <label className="flex min-h-11 cursor-pointer items-center gap-3 self-start text-base font-bold text-foreground">
                <input type="checkbox" checked={ranges.length > 0} onChange={() => view.toggleDay(day)} className={checkClass} />{label}
              </label>
              {ranges.length ? (
                <div className="grid gap-2">
                  {ranges.map((range, index) => (
                    <div key={index} className="grid grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)_2.75rem] items-center gap-2">
                      <select aria-label={`${label}, desde`} value={range.from} onChange={(event) => view.changeRange(day, index, { from: Number(event.target.value) })} className={selectClass}>
                        {TIMES.slice(0, -1).map((minutes) => <option key={minutes} value={minutes}>{clockLong(minutes)}</option>)}
                      </select>
                      <span className="text-sm text-muted-foreground">a</span>
                      <select aria-label={`${label}, hasta`} value={range.to} onChange={(event) => view.changeRange(day, index, { to: Number(event.target.value) })} className={selectClass}>
                        {TIMES.slice(1).map((minutes) => <option key={minutes} value={minutes}>{clockLong(minutes)}</option>)}
                      </select>
                      {index > 0 ? (
                        <button type="button" onClick={() => view.removeRange(day, index)} aria-label={`Quitar el segundo horario del ${label.toLowerCase()}`} className={adminActionButtonIcon}><X className="h-4 w-4" aria-hidden /></button>
                      ) : ranges.length < VISIT_RANGES_MAX ? (
                        <button type="button" onClick={() => view.addRange(day)} aria-label={`Otro horario el ${label.toLowerCase()}`} className={adminActionButtonIcon}><Plus className="h-4 w-4" aria-hidden /></button>
                      ) : <span />}
                    </div>
                  ))}
                </div>
              ) : <p className="flex min-h-11 items-center text-[15px] text-muted-foreground">No visitas</p>}
            </div>
          );
        })}
      </section>

      <section aria-label="Cómo se agenda" className="grid gap-4 rounded-2xl border border-border bg-surface p-4 sm:grid-cols-3 sm:p-5">
        {([
          { label: "Una visita cada", key: "slotMinutes", options: VISIT_SLOT_OPTIONS },
          { label: "Pedirla con", key: "noticeHours", options: VISIT_NOTICE_OPTIONS },
          { label: "Mostrar", key: "weeks", options: VISIT_WEEKS_OPTIONS },
        ] as const).map((field) => (
          <label key={field.key} className="grid gap-1.5 text-sm font-semibold text-foreground">
            {field.label}
            <select value={view.hours[field.key]} onChange={(event) => view.set({ [field.key]: Number(event.target.value) })} className={selectClass}>
              {field.options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
            </select>
          </label>
        ))}
      </section>

      <section aria-label="Municipios" className="grid gap-2 rounded-2xl border border-border bg-surface p-4 sm:p-5">
        <h2 className="text-base font-bold text-foreground">Municipios que visitan</h2>
        <p className="text-sm text-muted-foreground">{view.canEditMunicipios ? "Es el mismo para todo el equipo. En los que no marques, el link de visita no se ofrece." : "Lo elige quien coordina. En los demás, el link de visita no se ofrece."}</p>
        <div className="grid grid-cols-2 gap-x-3 sm:grid-cols-4">
          {GROWTH_MUNICIPIOS.map((municipio) => (
            <label key={municipio} className="flex min-h-11 cursor-pointer items-center gap-2.5 text-[15px] font-semibold text-foreground">
              <input type="checkbox" disabled={!view.canEditMunicipios} checked={view.municipios.includes(municipio)} onChange={() => view.toggleMunicipio(municipio)} className={checkClass} />
              {zoneByMunicipio(municipio)?.label ?? municipio}
            </label>
          ))}
        </div>
      </section>

      {!view.valid ? <Notification tone="warning" message="Revisa las horas: cada horario termina después de empezar y no se enciman." /> : null}
      <div className="grid gap-2 sm:flex sm:justify-end">
        <button type="button" disabled={view.saving || !view.valid} onClick={() => void view.save()} className={`${adminActionButtonPrimary} min-h-12 w-full sm:w-auto sm:px-7`}>{view.saving ? "Guardando…" : "Guardar"}</button>
      </div>
    </div>
  );
}
