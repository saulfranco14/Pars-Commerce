"use client";

import dynamic from "next/dynamic";
import { ArrowLeft } from "lucide-react";

import { Notification } from "@/components/ui/Notification";

import { PARA_INK, paraInput, paraLabel, paraSmall } from "@/features/growth/constants/paraStyles";

import type { useParaVisit } from "@/features/growth/hooks/useParaVisit";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-[#e9eff7]" /> });

/** Where the business is, said by its owner: the pin, the street, what is nearby and who to ask for. */
export function VisitPlace({ booking }: { booking: ReturnType<typeof useParaVisit> }) {
  const { form, point } = booking;
  const { register, formState: { errors } } = form;
  return (
    <div>
      <div data-para-section="lugar" className="relative">
        <PlaceMap pins={point ? [{ id: "negocio", ...point, active: true }] : []} onMove={booking.movePoint} ariaLabel="Mapa con el punto de su negocio" className="h-80" />
        <button type="button" onClick={booking.back} aria-label="Volver" className="absolute left-3 top-3 z-10 flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-white shadow-md focus-visible:outline-3 focus-visible:outline-[#2465d3]">
          <ArrowLeft className="h-6 w-6" aria-hidden />
        </button>
        <button type="button" disabled={booking.locating} onClick={() => void booking.locate()} className={`${paraSmall} absolute bottom-7 right-3 z-10 px-5! shadow-lg ${PARA_INK}`}>
          {booking.locating ? "Buscando…" : "Estoy aquí"}
        </button>
      </div>

      <form id="visit-place" noValidate onSubmit={booking.submit} className="grid gap-5 px-4 pb-6 pt-6">
        <div className="grid gap-2">
          <h1 className="text-[28px] font-extrabold leading-tight tracking-tight">¿Cómo lo encuentro?</h1>
          <p className="text-base font-medium leading-normal text-[#3a4a66]">Si está en su local, toque «Estoy aquí» y el punto queda exacto. También puede mover el punto con el dedo.</p>
        </div>
        {booking.error ? <Notification tone="error" message={booking.error} onDismiss={booking.clearError} /> : null}
        <label className={paraLabel}>
          Calle y número
          <input autoComplete="street-address" aria-invalid={Boolean(errors.address)} className={paraInput} {...register("address")} />
          {errors.address ? <span role="alert" className="text-sm font-semibold text-red-700">{errors.address.message}</span> : null}
        </label>
        <label className={paraLabel}>
          ¿Qué hay cerca?
          <input placeholder="Frente a la primaria, toldo rojo" autoComplete="off" className={paraInput} {...register("reference")} />
        </label>
        <label className={paraLabel}>
          ¿Por quién pregunto?
          <input placeholder="Su nombre" autoComplete="name" aria-invalid={Boolean(errors.contactName)} className={paraInput} {...register("contactName")} />
          {errors.contactName ? <span role="alert" className="text-sm font-semibold text-red-700">{errors.contactName.message}</span> : null}
        </label>
      </form>
    </div>
  );
}
