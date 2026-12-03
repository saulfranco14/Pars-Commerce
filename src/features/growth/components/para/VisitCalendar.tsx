"use client";

import { VISIT_WEEK } from "@/features/growth/constants/visitHours";
import { paraLink } from "@/features/growth/constants/paraStyles";

import type { VisitCalendarProps, VisitSlot } from "@/features/growth/interfaces/visitHours";

const PARTS: Array<{ part: VisitSlot["part"]; label: string }> = [
  { part: "manana", label: "En la mañana" },
  { part: "tarde", label: "En la tarde" },
];

const focus = "focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#2465d3]";

function weekdayOf(date: string): string {
  return new Intl.DateTimeFormat("es-MX", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));
}

/** Whole weeks at once; days without free hours stay grey, and the chosen day opens its hours. */
export function VisitCalendar({ days, day, date, at, helpUrl, onDay, onHour }: VisitCalendarProps) {
  const months = [...new Set(days.filter((item) => item.slots.length).map((item) => item.month))];
  const title = (months.length ? months : [days[0]?.month ?? ""]).join(" y ");

  return (
    <>
      <section data-para-section="calendario" aria-label="Día">
        <h2 className="pb-3 text-lg font-extrabold first-letter:uppercase">{title}</h2>
        <div aria-hidden className="grid grid-cols-7 text-center text-[13px] font-semibold text-[#3a4a66]">
          {VISIT_WEEK.map((weekday) => <span key={weekday.day}>{weekday.short}</span>)}
        </div>
        <div className="mt-1.5 grid grid-cols-7 gap-y-1">
          {days.map((item) => {
            const open = item.slots.length > 0;
            const chosen = item.date === date;
            return (
              <button
                key={item.date}
                type="button"
                disabled={!open}
                aria-pressed={chosen}
                aria-label={`${weekdayOf(item.date)} ${item.day} de ${item.month}${open ? "" : ", sin horas"}`}
                onClick={() => onDay(item.date)}
                className={`mx-0.5 h-12 rounded-2xl text-[17px] tabular-nums ${focus} ${chosen ? "bg-[#2465d3] font-bold text-white" : open ? "cursor-pointer bg-[#eef4fe] font-bold" : "font-medium text-[#8391a6]"}`}
              >
                {item.day}
              </button>
            );
          })}
        </div>
      </section>

      {day ? (
        <section aria-label="Hora" className="grid gap-3.5">
          <h2 className="text-lg font-extrabold">¿A qué hora el {weekdayOf(day.date)}?</h2>
          {PARTS.map(({ part, label }) => {
            const slots = day.slots.filter((slot) => slot.part === part);
            if (!slots.length) return null;
            return (
              <div key={part}>
                <p className="pb-2 text-sm font-semibold text-[#3a4a66]">{label}</p>
                <div className="grid grid-cols-4 gap-2">
                  {slots.map((slot) => (
                    <button
                      key={slot.at}
                      type="button"
                      aria-pressed={slot.at === at}
                      onClick={() => onHour(slot.at)}
                      className={`min-h-12 cursor-pointer rounded-2xl border text-base font-bold tabular-nums ${focus} ${slot.at === at ? "border-[#2465d3] bg-[#2465d3] text-white" : "border-[#c4d0e0] bg-white"}`}
                    >
                      {slot.label}
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </section>
      ) : (
        <div className="grid justify-items-start gap-1">
          <p className="text-base font-semibold">Por ahora no quedan horas libres.</p>
          {helpUrl ? <a href={helpUrl} target="_blank" rel="noopener noreferrer" data-para-action="help:intro" className={paraLink}>Escribir por WhatsApp</a> : null}
        </div>
      )}
    </>
  );
}
