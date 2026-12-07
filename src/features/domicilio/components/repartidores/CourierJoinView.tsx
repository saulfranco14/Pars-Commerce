"use client";

import Link from "next/link";
import { Bike, Car, CircleCheck, Clock, Footprints, KeyRound, Loader2, Phone, ShoppingBag, User, Wallet } from "lucide-react";

import { useCourierJoin } from "@/features/domicilio/hooks/useCourierJoin";
import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { StickyFooter } from "@/features/domicilio/components/comun/StickyFooter";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";

import { COURIER_SHIFTS } from "@/features/domicilio/constants/delivery";
import { bigPrimary, neighborCard, neighborChip, neighborLabel, neighborPage, neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";
import { DOMICILIO_PATH } from "@/features/domicilio/constants/routes";

import type { CourierJoinViewProps } from "@/features/domicilio/interfaces/courierComponents";
import type { CourierVehicle } from "@/features/domicilio/interfaces/request";

const VEHICLES: Array<{ key: CourierVehicle; label: string; icon: typeof Bike }> = [
  { key: "pie", label: "A pie", icon: Footprints },
  { key: "bici", label: "Bici", icon: Bike },
  { key: "moto", label: "Moto", icon: Bike },
  { key: "auto", label: "Auto", icon: Car },
];

const HOW = [
  { icon: Clock, title: "De 5:00 a 23:00, tú eliges", text: "Vas en las horas que puedas. A pie, de 8:00 a 20:00; antes y después, en bici, moto o carro." },
  { icon: ShoppingBag, title: "Recoges en hasta 3 negocios", text: "Pagas con el dinero que Tlaco te da al empezar. Nunca pones del tuyo." },
  { icon: KeyRound, title: "Entregas con un código", text: "El vecino te lo dice al recibir. Así queda claro que llegó." },
  { icon: Wallet, title: "Cierras tu turno", text: "Entregas el dinero de Tlaco y te quedas tus propinas completas." },
];

const NEEDS = ["Ser mayor de edad e identificación", "Celular con internet", "A pie, bici, moto o auto", "Con moto o auto: licencia, placas y seguro"];
const NEXT = ["En la lista", "Te llamamos", "Vemos tus documentos", "Firmas tus condiciones", "Tu primer turno"];

/** R01–R03: how the work goes, the waiting list and what follows. Nobody delivers from the list. */
export function CourierJoinView({ zones }: CourierJoinViewProps) {
  const join = useCourierJoin();
  const { register, formState } = join.form;
  const errors = formState.errors;

  if (join.stage === "done" && join.joined) {
    return (
      <>
        <NeighborHeader backHref={DOMICILIO_PATH} title="Repartidores" hideList />
        <main className={`${neighborPage} grid max-w-xl gap-5 pb-16 pt-6`}>
          <CircleCheck className="h-12 w-12 text-emerald-600" aria-hidden />
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Estás en la lista, {join.joined.firstName}</h1>
          <p className="text-base text-muted-foreground">Te llamamos cuando abramos lugar en {join.joined.zoneName}.</p>
          <ol className={`${neighborCard} grid gap-3 p-4`}>
            {NEXT.map((step, index) => (
              <li key={step} className="flex items-center gap-3">
                <span className={`h-3 w-3 shrink-0 rounded-full ${index === 0 ? "bg-accent ring-4 ring-accent/20" : "border-2 border-border"}`} aria-hidden />
                <span className={index === 0 ? "font-semibold text-foreground" : "text-muted-foreground"}>{step}</span>
                {index === 0 ? <span className="ml-auto text-xs text-muted-foreground">Hoy</span> : null}
              </li>
            ))}
          </ol>
        </main>
        <StickyFooter>
          <Link href={DOMICILIO_PATH} className={bigPrimary}>
            Listo
          </Link>
        </StickyFooter>
      </>
    );
  }

  if (join.stage === "form") {
    return (
      <>
        <NeighborHeader onBack={join.back} title="Unirme" hideList />
        <form onSubmit={join.submit} noValidate>
          <main className={`${neighborPage} grid max-w-xl gap-5 pb-8 pt-4`}>
            <h1 className="sr-only">Unirme</h1>
            <FormInput label="Nombre" icon={User} autoComplete="name" maxLength={100} error={errors.fullName?.message} {...register("fullName")} />
            <FormInput label="Teléfono" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="55 1234 5678" error={errors.phone?.message} {...register("phone")} />

            <fieldset className="grid gap-2">
              <legend className={`${neighborLabel} mb-2`}>¿Cómo te mueves?</legend>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup">
                {VEHICLES.map((vehicle) => (
                  <button key={vehicle.key} type="button" role="radio" aria-checked={join.vehicle === vehicle.key} onClick={() => join.form.setValue("vehicle", vehicle.key, { shouldValidate: formState.isSubmitted })} className={neighborChip(join.vehicle === vehicle.key)}>
                    <vehicle.icon className="h-4 w-4" aria-hidden />
                    {vehicle.label}
                  </button>
                ))}
              </div>
              {errors.vehicle ? <p className="text-xs font-semibold text-red-600">{errors.vehicle.message}</p> : null}
            </fieldset>

            <fieldset className="grid gap-2">
              <legend className={`${neighborLabel} mb-2`}>¿Cerca de dónde vives?</legend>
              <p className="text-sm text-muted-foreground">Toca las colonias donde puedes entregar.{join.zoneIds.length ? ` Elegiste ${join.zoneIds.length}.` : ""}</p>
              <div className="grid gap-2 sm:grid-cols-2">
                {zones.map((zone) => (
                  <button key={zone.id} type="button" aria-pressed={join.zoneIds.includes(zone.id)} onClick={() => join.toggleZone(zone.id)} className={`${neighborChip(join.zoneIds.includes(zone.id))} justify-start`}>
                    {zone.name}
                    <span className="font-normal text-muted-foreground">· {zone.municipio}</span>
                  </button>
                ))}
              </div>
              {errors.zoneIds ? <p className="text-xs font-semibold text-red-600">{errors.zoneIds.message}</p> : null}
            </fieldset>

            <fieldset className="grid gap-2">
              <legend className={`${neighborLabel} mb-2`}>¿Cuándo puedes?</legend>
              <div className="grid grid-cols-2 gap-2">
                {COURIER_SHIFTS.map((shift) => (
                  <button key={shift} type="button" aria-pressed={join.shifts.includes(shift)} onClick={() => join.toggleShift(shift)} className={neighborChip(join.shifts.includes(shift))}>
                    {shift}
                  </button>
                ))}
              </div>
              {errors.shifts ? <p className="text-xs font-semibold text-red-600">{errors.shifts.message}</p> : null}
            </fieldset>

            <label className="flex min-h-11 cursor-pointer items-start gap-3">
              <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-accent" {...register("adult")} />
              <span className="text-sm text-muted-foreground">
                Soy mayor de edad y acepto el{" "}
                <Link href="/privacidad" target="_blank" className="font-semibold text-accent underline">
                  aviso de privacidad
                </Link>
                .
              </span>
            </label>
            {errors.adult ? <p className="text-xs font-semibold text-red-600">{errors.adult.message}</p> : null}
            {join.error ? <Notification tone="error" message={join.error} /> : null}
          </main>
          <StickyFooter>
            <button type="submit" disabled={join.sending} className={bigPrimary}>
              {join.sending ? <Loader2 className="h-5 w-5 animate-spin" aria-hidden /> : null}
              {join.sending ? "Enviando…" : "Unirme"}
            </button>
          </StickyFooter>
        </form>
      </>
    );
  }

  return (
    <>
      <NeighborHeader backHref={DOMICILIO_PATH} title="Repartidores" hideList />
      <main className={`${neighborPage} grid max-w-2xl gap-8 pb-8 pt-6`}>
        <div className="grid gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">Entrega cerca de tu casa</h1>
          <p className="text-base text-muted-foreground">A pie, en bici, en moto o en auto. Tú eliges horarios y colonias.</p>
        </div>

        <section className="grid gap-3">
          <h2 className={neighborSectionTitle}>Cómo se trabaja</h2>
          <ul className="grid gap-3 sm:grid-cols-2">
            {HOW.map((item) => (
              <li key={item.title} className={`${neighborCard} grid gap-1.5 p-4`}>
                <item.icon className="h-5 w-5 text-accent" aria-hidden />
                <p className="font-bold text-foreground">{item.title}</p>
                <p className="text-sm text-muted-foreground">{item.text}</p>
              </li>
            ))}
          </ul>
        </section>

        <section className="grid gap-2">
          <h2 className={neighborSectionTitle}>Qué ganas hoy</h2>
          <p className="text-sm text-foreground">Estamos empezando: las entregas sólo reciben propina. Antes de tu primer turno te decimos por escrito cuánto se paga y en qué condiciones.</p>
        </section>

        <section className="grid gap-2">
          <h2 className={neighborSectionTitle}>Qué necesitas</h2>
          <ul className="grid list-disc gap-1 pl-5 text-sm text-foreground">
            {NEEDS.map((need) => (
              <li key={need}>{need}</li>
            ))}
          </ul>
        </section>

        <section className="grid gap-2">
          <h2 className={neighborSectionTitle}>Qué sigue</h2>
          <p className="text-sm text-foreground">Te unes a la lista y te llamamos cuando abramos lugar en tu colonia.</p>
        </section>
      </main>
      <StickyFooter>
        <button type="button" onClick={join.start} className={bigPrimary}>
          Unirme
        </button>
      </StickyFooter>
    </>
  );
}
