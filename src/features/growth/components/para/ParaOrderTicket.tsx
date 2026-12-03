"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { paraLink, paraMain } from "@/features/growth/constants/paraStyles";
import { PARA_PAGE_PATH } from "@/features/growth/constants/paraPages";
import { formatAdPrice } from "@/features/growth/helpers/prospectAds";

import type { ParaProspectData } from "@/features/growth/interfaces/paraAds";
import type { StoreOrder } from "@/features/growth/interfaces/paraStore";

/** The other side of the order they just placed: what the owner would receive, complete. */
export function ParaOrderTicket({ token, data, order, onBack }: { token: string; data: ParaProspectData; order: StoreOrder; onBack: () => void }) {
  const { store, sender } = data;
  const base = `/para/${encodeURIComponent(token)}`;
  const who = sender?.firstName ?? "alguien de Tlaco";

  return (
    <main className="min-h-dvh bg-(--shop) text-white">
      <div className="mx-auto flex min-h-dvh max-w-lg flex-col justify-between gap-6 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-4">
        <div className="grid gap-6">
          <button type="button" onClick={onBack} aria-label="Volver a su tienda" className="-ml-2.5 flex h-11 w-11 cursor-pointer items-center justify-center rounded-full focus-visible:outline-3 focus-visible:outline-white">
            <ArrowLeft className="h-6 w-6" aria-hidden />
          </button>
          <h1 className="text-[40px] font-extrabold leading-[1.04] tracking-tight text-balance">{store.services ? "Y así le cae la cita a usted" : "Y así le cae el pedido a usted"}</h1>

          <section data-para-section="pedido" aria-label="Pedido de muestra" className="grid -rotate-[1.5deg] gap-4 rounded-md bg-white px-5 py-6 text-[#1d1d1f] shadow-[0_24px_48px_rgba(0,0,0,0.3)]">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-2xl font-extrabold tracking-tight">Ana</p>
                <p className="text-base font-semibold text-[#55555c]">{store.services ? "El viernes a las 11:00" : "Pasa a recoger a las 7:30"}</p>
              </div>
              <p className="text-[34px] font-extrabold leading-none tracking-[-0.03em] tabular-nums">{formatAdPrice(String(order.total))}</p>
            </div>
            <div className="grid gap-2.5 border-y-2 border-dashed border-[#c9c9cf] py-4 text-lg font-semibold">
              {order.lines.map((line) => (
                <p key={line.name} className="flex items-start justify-between gap-3">
                  <span className="min-w-0 wrap-anywhere"><b className="font-extrabold tabular-nums">{line.quantity}</b> {line.name}</span>
                  <span className="tabular-nums">{formatAdPrice(String(line.total))}</span>
                </p>
              ))}
              {store.note ? <p className="text-base text-[#55555c]">«{store.note}»</p> : null}
            </div>
            <p className="text-base font-bold">{store.services ? "Paga al llegar" : "Paga por transferencia"}</p>
          </section>

          <p className="text-lg font-semibold leading-normal">
            {store.services ? "Le llega completo: qué quiere, qué día y cómo paga. Usted solo lo atiende." : "Le llega completo: qué quiere, a qué hora y cómo paga. Usted solo lo prepara."}
          </p>
        </div>

        <div className="grid gap-1">
          {data.registered ? (
            <Link href="/login" className={`${paraMain} bg-white text-(--shop) focus-visible:outline-white`}>Entrar a mi negocio</Link>
          ) : (
            <Link href={`${base}${PARA_PAGE_PATH.guardar}`} data-para-action="claim:final" className={`${paraMain} bg-white text-(--shop) focus-visible:outline-white`}>Quiero la mía</Link>
          )}
          {data.visits && !data.registered ? (
            <Link href={`${base}${PARA_PAGE_PATH.visita}`} data-para-action="visit:final" className={`${paraLink} text-white`}>Prefiero que {who} venga</Link>
          ) : data.helpUrl ? (
            <a href={data.helpUrl} target="_blank" rel="noopener noreferrer" data-para-action="help:final" className={`${paraLink} text-white`}>Tengo una duda</a>
          ) : null}
        </div>
      </div>
    </main>
  );
}
