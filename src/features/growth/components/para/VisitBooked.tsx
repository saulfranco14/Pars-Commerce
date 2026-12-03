"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { PARA_PAGE_PATH } from "@/features/growth/constants/paraPages";
import { PARA_INK, paraLink, paraMain, paraSmall } from "@/features/growth/constants/paraStyles";
import { isAppleMobile } from "@/features/growth/helpers/adFiles";
import { visitWords } from "@/features/growth/helpers/visitSlots";
import { paraVisitCalendarUrl } from "@/features/growth/services/paraClient";

import type { ParaProspectData } from "@/features/growth/interfaces/paraAds";

const VISIT_MINUTES = 30;

/** Google Calendar opens right away on Android; an .ics file there only lands in downloads. */
function googleCalendarUrl(at: string, place: string): string {
  const stamp = (date: Date) => date.toISOString().replace(/[-:]|\.\d{3}/g, "");
  const start = new Date(at);
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: "Visita de Tlaco",
    dates: `${stamp(start)}/${stamp(new Date(start.getTime() + VISIT_MINUTES * 60_000))}`,
    details: "Tenga a la mano su lista de precios. Le dejamos su tienda funcionando.",
    location: place,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

/** The end of the visit page: when, what to have ready, and their store meanwhile. */
export function VisitBooked({ token, data, at, onChange }: { token: string; data: ParaProspectData; at: string; onChange: () => void }) {
  const words = visitWords(at);
  const name = data.displayName ?? "su negocio";
  const [apple, setApple] = useState(false);
  useEffect(() => setApple(isAppleMobile(navigator.userAgent, navigator.maxTouchPoints)), []);

  return (
    <main className="min-h-dvh bg-[#2465d3] text-white">
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-between gap-6 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-12">
        <div className="grid gap-7">
          <h1 className="text-xl font-bold leading-normal">
            Nos vemos el {words.weekday}
            <span className="block text-[92px] font-extrabold leading-[0.95] tracking-[-0.05em] tabular-nums">{words.clock}</span>
            <span className="block pt-2.5">{words.part}, {words.date}, en {name}</span>
          </h1>
          <div className="grid grid-cols-2 gap-2">
            <a href={apple ? paraVisitCalendarUrl(token) : googleCalendarUrl(at, [name, data.store.place].filter(Boolean).join(", "))} target={apple ? undefined : "_blank"} rel="noopener noreferrer" className={`${paraSmall} bg-white px-3! text-[#174bb0] focus-visible:outline-white`}>
              Recordarme
            </a>
            <button type="button" onClick={onChange} className={`${paraSmall} border-2 border-[#a9c4f3] px-3! focus-visible:outline-white`}>Cambiar</button>
          </div>
          <section aria-label="Qué le dejo listo ese día" className="grid gap-4 rounded-3xl bg-white px-5 py-5.5 text-[#0f1c33]">
            <h2 className="text-xl font-extrabold tracking-tight">Qué le dejo listo ese día</h2>
            <ul className="grid gap-3.5 text-[17px] font-medium leading-snug">
              <li><b className="font-extrabold">Sus precios.</b> Tenga a la mano su lista o su menú.</li>
              <li><b className="font-extrabold">Fotos de lo que vende.</b> Las tomamos ahí mismo.</li>
              <li><b className="font-extrabold">Un pedido de prueba.</b> Lo hacemos juntos para que vea cómo le llega.</li>
            </ul>
          </section>
        </div>
        <div className="grid gap-1">
          <Link href={`/para/${encodeURIComponent(token)}${PARA_PAGE_PATH.tienda}`} className={`${paraMain} ${PARA_INK}`}>Ver mi tienda</Link>
          {data.helpUrl ? <a href={data.helpUrl} target="_blank" rel="noopener noreferrer" data-para-action="help:final" className={`${paraLink} text-white`}>Escribirle a {data.sender?.firstName ?? "Tlaco"}</a> : null}
        </div>
      </div>
    </main>
  );
}
