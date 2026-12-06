"use client";

import Link from "next/link";
import { Clock, MapPin, Phone } from "lucide-react";

import { FormInput } from "@/components/ui/FormInput";
import { adminActionButtonText } from "@/components/admin/actionButtonClasses";

import { IF_MISSING_LABEL, TIP_PRESETS } from "@/features/domicilio/constants/delivery";
import { neighborCard, neighborChip, neighborLabel, neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CheckoutStepProps } from "@/features/domicilio/interfaces/checkoutComponents";
import type { IfMissing } from "@/features/domicilio/interfaces/request";

const IF_MISSING: IfMissing[] = ["llamar", "cambiar", "quitar"];

function payLine(checkout: CheckoutStepProps["checkout"]): string {
  const { values, cashWith } = checkout;
  if (values.mode === "recoger") return "Pagas a cada negocio cuando recoges";
  if (values.paymentMethod === "transferencia") return "Por transferencia. Al pedir te damos la cuenta";
  if (values.paymentMethod === "tarjeta") return "Con tarjeta. Al pedir pagas en Mercado Pago";
  return cashWith ? `En efectivo, pagas con ${formatPesos(cashWith)}` : "En efectivo, pago exacto";
}

/** V14: one look at everything, the optional tip and «Pedir». */
export function ReviewStep({ checkout }: CheckoutStepProps) {
  const { context, values, form, address } = checkout;
  if (!context?.zone) return null;
  const set = form.setValue;
  const slot = context.zone.slots.find((item) => item.at === values.scheduledFor);
  const when = values.when === "ahora" ? (values.mode === "domicilio" ? context.zone.arrival : "Ahora, te avisamos cuando esté listo") : (slot?.label ?? "");
  const errors = form.formState.errors;

  return (
    <div className="grid gap-5">
      <div className="text-center">
        <p className="text-5xl font-bold tracking-tight tabular-nums text-foreground">{formatPesos(checkout.total)}</p>
        <p className="mt-1 text-sm text-muted-foreground">{payLine(checkout)}</p>
        {checkout.credit > 0 ? <p className="text-sm text-muted-foreground">Usas {formatPesos(checkout.credit)} de tu saldo a favor en el envío.</p> : null}
      </div>

      <ul className={`${neighborCard} divide-y divide-border-soft`}>
        {values.mode === "domicilio" && address ? (
          <li className="flex min-h-14 items-center gap-3 px-4 py-2">
            <MapPin className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
            <span className="min-w-0 flex-1 truncate text-sm text-foreground">{address.text}</span>
            <button type="button" onClick={checkout.goToStart} className={adminActionButtonText}>
              Cambiar
            </button>
          </li>
        ) : null}
        <li className="flex min-h-14 items-center gap-3 px-4 py-2">
          <Clock className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="text-sm text-foreground">{when}</span>
        </li>
        <li className="flex min-h-14 items-center gap-3 px-4 py-2">
          <Phone className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
          <span className="text-sm text-foreground">{values.contactPhone}</span>
        </li>
      </ul>

      <fieldset className="grid gap-2">
        <legend className={`${neighborLabel} mb-2`}>Si algo no hay</legend>
        <div className="grid gap-2 sm:grid-cols-3">
          {IF_MISSING.map((key) => (
            <button key={key} type="button" aria-pressed={values.ifMissing === key} onClick={() => set("ifMissing", key)} className={neighborChip(values.ifMissing === key)}>
              {IF_MISSING_LABEL[key]}
            </button>
          ))}
        </div>
      </fieldset>

      {values.mode === "domicilio" ? (
        <section className={`${neighborCard} grid gap-3 p-4`}>
          <div className="grid gap-0.5">
            <h2 className={neighborSectionTitle}>¿Dejas propina?</h2>
            <p className="text-sm text-muted-foreground">Es 100% para quien te entrega. También puedes decidir al recibir.</p>
          </div>
          <div className="grid grid-cols-4 gap-2">
            {TIP_PRESETS.map((preset) => {
              const on = !values.tipOther && values.tip === preset;
              return (
                <button key={preset} type="button" aria-pressed={on} onClick={() => { set("tipOther", ""); set("tip", on ? 0 : preset); }} className={neighborChip(on)}>
                  {formatPesos(preset)}
                </button>
              );
            })}
            <button type="button" aria-pressed={checkout.tipOtherOpen} onClick={checkout.toggleTipOther} className={neighborChip(checkout.tipOtherOpen)}>
              Otro
            </button>
          </div>
          {checkout.tipOtherOpen ? <FormInput label="¿Cuánto?" inputMode="decimal" placeholder="$25" error={errors.tipOther?.message} {...form.register("tipOther")} /> : null}
        </section>
      ) : null}

      <label className="flex min-h-11 cursor-pointer items-start gap-3">
        <input type="checkbox" className="mt-0.5 h-5 w-5 shrink-0 accent-accent" {...form.register("accepted")} />
        <span className="text-sm text-muted-foreground">
          Acepto las{" "}
          <Link href="/terminos" className="font-semibold text-accent underline" target="_blank">
            condiciones del servicio
          </Link>{" "}
          y el{" "}
          <Link href="/privacidad" className="font-semibold text-accent underline" target="_blank">
            aviso de privacidad
          </Link>
          .
        </span>
      </label>
      {errors.accepted ? <p className="text-xs font-semibold text-red-600">{errors.accepted.message}</p> : null}
    </div>
  );
}
