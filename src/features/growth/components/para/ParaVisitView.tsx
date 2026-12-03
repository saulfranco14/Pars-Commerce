"use client";

import { useParaSession } from "@/features/growth/hooks/useParaSession";
import { useParaVisit } from "@/features/growth/hooks/useParaVisit";
import { Notification } from "@/components/ui/Notification";
import { VisitBooked } from "@/features/growth/components/para/VisitBooked";
import { VisitCalendar } from "@/features/growth/components/para/VisitCalendar";
import { VisitPlace } from "@/features/growth/components/para/VisitPlace";

import { PARA_BLUE, paraColumn, paraPage, paraSmall } from "@/features/growth/constants/paraStyles";
import { visitWords } from "@/features/growth/helpers/visitSlots";

import type { ParaProspectData } from "@/features/growth/interfaces/paraAds";
import type { ParaVisitData } from "@/features/growth/interfaces/visitHours";

/** «Agendar visita»: the business picks the day, the hour and how to find it. */
export function ParaVisitView({ token, data, visit }: { token: string; data: ParaProspectData; visit: ParaVisitData }) {
  useParaSession(token, "visita");
  const booking = useParaVisit(token, visit);
  const place = data.displayName ? `a ${data.displayName}` : "a su negocio";

  if (booking.step === "lista" && booking.booked) return <VisitBooked token={token} data={data} at={booking.booked} onChange={() => booking.go("cuando")} />;

  const choosing = booking.step !== "lugar";
  return (
    <div className={paraPage}>
      <main className={`${paraColumn} justify-between text-[#0f1c33]!`}>
        {choosing ? (
          <div className="grid content-start gap-6 px-4 pb-6 pt-6">
            <div className="flex items-center gap-3.5">
              <span aria-hidden className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-[#0f1c33] text-[22px] font-extrabold text-white">{data.sender?.initial ?? "T"}</span>
              <h1 className="text-[26px] font-extrabold leading-[1.12] tracking-tight text-balance">¿Cuándo {data.sender ? "paso" : "pasamos"} {place}?</h1>
            </div>
            <p className="text-base font-medium leading-normal text-[#3a4a66]">
              {data.sender ? `Soy ${data.sender.firstName}, de Tlaco. En 15 minutos le dejo su tienda funcionando, sin costo.` : "En 15 minutos le dejamos su tienda funcionando, sin costo."}
            </p>
            {booking.error ? <Notification tone="error" message={booking.error} onDismiss={booking.clearError} /> : null}
            {booking.booked ? <Notification tone="info" message={`Hoy tiene agendado: ${visitWords(booking.booked).short}. Elija la nueva hora.`} /> : null}
            <VisitCalendar days={visit.days} date={booking.date} at={booking.at} day={booking.day} helpUrl={data.helpUrl} onDay={booking.pickDay} onHour={booking.pickHour} />
          </div>
        ) : (
          <VisitPlace booking={booking} />
        )}

        <div className="sticky bottom-0 z-10 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3.5 border-t border-[#dbe4f0] bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3.5">
          <p aria-live="polite" className="text-[17px] font-extrabold leading-tight">{booking.at ? visitWords(booking.at).short : "Elija la hora"}</p>
          {choosing ? (
            <button type="button" disabled={!booking.at} onClick={() => booking.go("lugar")} className={`${paraSmall} min-h-14! ${PARA_BLUE}`}>Siguiente</button>
          ) : (
            <button type="submit" form="visit-place" disabled={booking.form.formState.isSubmitting || !booking.at} className={`${paraSmall} min-h-14! ${PARA_BLUE}`}>
              {booking.form.formState.isSubmitting ? "Agendando…" : "Agendar"}
            </button>
          )}
        </div>
      </main>
    </div>
  );
}
