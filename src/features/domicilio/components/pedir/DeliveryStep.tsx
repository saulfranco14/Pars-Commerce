"use client";

import { Bike, Footprints, Plus } from "lucide-react";

import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { ChoiceCard } from "@/features/domicilio/components/comun/ChoiceCard";
import { Notification } from "@/components/ui/Notification";

import { neighborCard, neighborChip, neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CheckoutStepProps } from "@/features/domicilio/interfaces/checkoutComponents";

const errorText = "text-xs font-semibold text-red-600";
const radioDot = (on: boolean) => `h-5 w-5 shrink-0 rounded-full border-2 ${on ? "border-accent bg-accent shadow-[inset_0_0_0_3px_white]" : "border-border"}`;

/** V08 / V09 with E02 and E04: how and when it arrives. */
export function DeliveryStep({ checkout }: CheckoutStepProps) {
  const { context, values, form } = checkout;
  if (!context?.zone) return null;
  const zone = context.zone;
  const errors = form.formState.errors;
  const set = form.setValue;
  const nobodyOnShift = values.mode === "domicilio" && zone.couriersOnShift === 0;
  const canNow = zone.openNow && !nobodyOnShift;

  return (
    <div className="grid gap-5">
      <div className="grid gap-2" role="radiogroup" aria-label="¿Cómo lo recibes?">
        <ChoiceCard icon={Bike} title="A domicilio" description={`Te lo llevamos. Envío ${formatPesos(zone.fee)}`} selected={values.mode === "domicilio"} onSelect={() => set("mode", "domicilio")} />
        <ChoiceCard icon={Footprints} title="Yo paso" description="Lo recoges ya preparado" selected={values.mode === "recoger"} onSelect={() => set("mode", "recoger")} />
      </div>

      {values.mode === "domicilio" ? (
        <section className="grid gap-2">
          <h2 className={neighborSectionTitle}>¿A dónde?</h2>
          <div className={`${neighborCard} divide-y divide-border-soft`} role="radiogroup" aria-label="¿A dónde?">
            {context.addresses.map((address) => {
              const on = values.addressId === address.id;
              return (
                <button key={address.id} type="button" role="radio" aria-checked={on} onClick={() => set("addressId", address.id, { shouldValidate: true })} className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left">
                  <span className={radioDot(on)} aria-hidden />
                  <span className="grid min-w-0 gap-0.5">
                    <span className="truncate font-semibold text-foreground">{address.label}</span>
                    <span className="truncate text-sm text-muted-foreground">
                      {address.text}
                      {address.reference ? `, ${address.reference}` : ""}
                    </span>
                  </span>
                </button>
              );
            })}
            <button type="button" onClick={checkout.openAddress} className="flex min-h-14 w-full cursor-pointer items-center gap-3 px-4 py-3 text-left font-semibold text-accent">
              <Plus className="h-5 w-5" aria-hidden />
              Otra dirección
            </button>
          </div>
          {errors.addressId ? <p className={errorText}>{errors.addressId.message}</p> : null}
        </section>
      ) : (
        <section className="grid gap-2">
          <h2 className={neighborSectionTitle}>Tu recorrido</h2>
          <ol className={`${neighborCard} divide-y divide-border-soft`}>
            {context.list.businesses.map((business, index) => (
              <li key={business.tenantId} className="flex min-h-14 items-center gap-3 px-4 py-3">
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-accent-foreground">{index + 1}</span>
                <BusinessLogo name={business.name} logoUrl={business.logoUrl} color={business.color} className="h-9 w-9 text-[10px]" />
                <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{business.name}</span>
                <span className="font-bold tabular-nums text-foreground">{formatPesos(business.subtotal)}</span>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted-foreground">Pagas a cada negocio cuando recoges. Di tu nombre y el número de pedido.</p>
        </section>
      )}

      <section className="grid gap-2">
        <h2 className={neighborSectionTitle}>¿Cuándo?</h2>
        {!zone.openNow ? <Notification tone="info" message="Ahorita no entregamos. Elige cuándo te lo llevamos." /> : null}
        {zone.openNow && nobodyOnShift ? <Notification tone="warning" message="No hay quien entregue en este momento en tu colonia. Elige más tarde o «Yo paso»." /> : null}
        <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="¿Cuándo?">
          <button type="button" role="radio" aria-checked={values.when === "ahora"} disabled={!canNow} onClick={() => set("when", "ahora")} className={`${neighborChip(values.when === "ahora")} disabled:cursor-not-allowed disabled:opacity-50`}>
            Ahora
          </button>
          <button type="button" role="radio" aria-checked={values.when === "despues"} onClick={() => set("when", "despues")} className={neighborChip(values.when === "despues")}>
            Más tarde
          </button>
        </div>
        {values.when === "ahora" && canNow ? <p className="text-sm text-muted-foreground">{values.mode === "domicilio" ? `Te llega ${zone.arrival}.` : "Te avisamos cuando esté listo."}</p> : null}
        {values.when === "despues" ? (
          zone.slots.length ? (
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3" role="radiogroup" aria-label="Hora">
              {zone.slots.map((slot) => (
                <button key={slot.at} type="button" role="radio" aria-checked={values.scheduledFor === slot.at} onClick={() => set("scheduledFor", slot.at, { shouldValidate: true })} className={neighborChip(values.scheduledFor === slot.at)}>
                  {slot.label}
                </button>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground">Por ahora no hay horarios libres. Intenta más tarde.</p>
          )
        ) : null}
        {errors.scheduledFor ? <p className={errorText}>{errors.scheduledFor.message}</p> : null}
      </section>
    </div>
  );
}
