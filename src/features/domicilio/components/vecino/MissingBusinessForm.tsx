"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { CircleCheck, Loader2, MapPin, Phone, Store } from "lucide-react";

import { useMissingBusiness } from "@/features/domicilio/hooks/useMissingBusiness";
import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";
import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";

import { MISSING_GIROS } from "@/features/domicilio/constants/neighbor";
import { neighborChip, neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { DOMICILIO_PATH, zonePath } from "@/features/domicilio/constants/routes";

import type { MissingBusinessFormProps } from "@/features/domicilio/interfaces/neighborComponents";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-border-soft/60" /> });
const label = "text-xs font-bold uppercase tracking-wider text-muted-foreground";
const primary = `${adminActionButtonPrimary} min-h-12 w-full rounded-2xl text-base`;

/** V19: «¿Falta tu negocio?». Only the team reads it, to go and register the business. */
export function MissingBusinessForm({ zone }: MissingBusinessFormProps) {
  const ask = useMissingBusiness(zone);
  const { register, formState } = ask.form;
  const back = zone ? zonePath(zone.municipioSlug, zone.slug) : DOMICILIO_PATH;

  if (ask.sent) {
    return (
      <>
        <NeighborHeader backHref={back} title="¿Falta tu negocio?" />
        <main className={`${neighborPage} grid max-w-lg justify-items-center gap-4 py-12 text-center`}>
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
            <CircleCheck className="h-8 w-8" aria-hidden />
          </span>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">Gracias, ya nos llegó</h1>
          <p className="text-sm text-muted-foreground">Vamos a visitarlo. Si dejaste tu teléfono, te avisamos cuando puedas pedirle.</p>
          <Link href={back} className={primary}>
            Listo
          </Link>
        </main>
      </>
    );
  }

  return (
    <>
      <NeighborHeader backHref={back} title="¿Falta tu negocio?" />
      <form onSubmit={ask.submit} noValidate className={`${neighborPage} grid max-w-lg gap-5 pb-32 pt-4`}>
        <h1 className="sr-only">¿Falta tu negocio?</h1>
        <p className="text-sm text-foreground">Cuéntanos a quién le compras. Vamos a visitarlo y te avisamos cuando puedas pedirle.</p>

        <FormInput label="¿Cómo se llama?" icon={Store} placeholder="Pollería Mari" maxLength={80} error={formState.errors.name?.message} {...register("name")} />

        <fieldset className="grid gap-2">
          <legend className={`${label} mb-2`}>¿Qué vende?</legend>
          <div className="grid grid-cols-3 gap-2">
            {MISSING_GIROS.map((giro) => (
              <button key={giro.key} type="button" aria-pressed={ask.giro === giro.key} onClick={() => ask.pickGiro(giro.key)} className={neighborChip(ask.giro === giro.key)}>
                {giro.label}
              </button>
            ))}
          </div>
          {formState.errors.giro ? <p className="text-xs font-semibold text-red-600">{formState.errors.giro.message}</p> : null}
        </fieldset>

        <div className="grid gap-2">
          <FormInput label="¿Dónde está?" icon={MapPin} placeholder="En Agrarismo, junto a la farmacia" maxLength={200} error={formState.errors.placeText?.message} {...register("placeText")} />
          {ask.shownPoint ? (
            <>
              <PlaceMap pins={[{ id: "negocio", ...ask.shownPoint, active: Boolean(ask.point) }]} onMove={ask.setPoint} ariaLabel="Dónde está el negocio" className="h-44 rounded-2xl" />
              <p className="text-xs text-muted-foreground">{ask.point ? "Listo, ahí lo buscamos." : "Si sabes dónde está, toca el mapa."}</p>
            </>
          ) : null}
        </div>

        <FormInput label="Tu teléfono, para avisarte" optional icon={Phone} type="tel" inputMode="tel" placeholder="55 1234 5678" error={formState.errors.phone?.message} {...register("phone")} />

        {ask.error ? <Notification tone="error" message={ask.error} /> : null}

        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border-soft bg-surface/95 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur">
          <div className={`${neighborPage} max-w-lg`}>
            <button type="submit" disabled={ask.sending} className={primary}>
              {ask.sending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
              {ask.sending ? "Enviando…" : "Enviar"}
            </button>
          </div>
        </div>
      </form>
    </>
  );
}
