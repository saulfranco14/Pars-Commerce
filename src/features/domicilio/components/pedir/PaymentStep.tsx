"use client";

import { Banknote, CreditCard, Landmark } from "lucide-react";

import { ChoiceCard } from "@/features/domicilio/components/comun/ChoiceCard";
import { FormInput } from "@/components/ui/FormInput";

import { CASH_PRESETS } from "@/features/domicilio/constants/delivery";
import { neighborChip, neighborLabel } from "@/features/domicilio/constants/neighborClasses";
import { cashPresetsFor } from "@/features/domicilio/helpers/checkoutMath";
import { formatPesos } from "@/features/qr/helpers/format";

import type { CheckoutStepProps } from "@/features/domicilio/interfaces/checkoutComponents";
import type { CheckoutValues } from "@/features/domicilio/interfaces/checkout";

/** V11: cash with the bill they have; transfer and card only where the zone allows them. */
export function PaymentStep({ checkout }: CheckoutStepProps) {
  const { context, values, form } = checkout;
  if (!context?.zone) return null;
  const zone = context.zone;
  const set = form.setValue;
  const presets = cashPresetsFor(CASH_PRESETS, checkout.total);
  const cashChoices: Array<{ key: CheckoutValues["cashChoice"]; label: string }> = [
    { key: "exacto", label: "Exacto" },
    ...presets.map((preset) => ({ key: String(preset) as CheckoutValues["cashChoice"], label: formatPesos(preset) })),
    { key: "otro", label: "Otro" },
  ];

  return (
    <div className="grid gap-3" role="radiogroup" aria-label="¿Cómo pagas?">
      {zone.cash ? <ChoiceCard icon={Banknote} title="Efectivo" description="Pagas al recibir" selected={values.paymentMethod === "efectivo"} onSelect={() => set("paymentMethod", "efectivo")} /> : null}
      {values.paymentMethod === "efectivo" ? (
        <fieldset className="grid gap-2 px-1">
          <legend className={`${neighborLabel} mb-2`}>¿Con cuánto pagas?</legend>
          <div className={`grid gap-2 ${cashChoices.length === 4 ? "grid-cols-4" : "grid-cols-3"}`}>
            {cashChoices.map((choice) => (
              <button key={choice.key} type="button" aria-pressed={values.cashChoice === choice.key} onClick={() => set("cashChoice", choice.key, { shouldValidate: true })} className={neighborChip(values.cashChoice === choice.key)}>
                {choice.label}
              </button>
            ))}
          </div>
          {values.cashChoice === "otro" ? (
            <FormInput label="¿Con cuánto?" type="text" inputMode="decimal" placeholder="$1,000" error={form.formState.errors.cashOther?.message} {...form.register("cashOther")} />
          ) : null}
          <p className="text-sm text-muted-foreground">{checkout.change > 0 ? `Te llevamos ${formatPesos(checkout.change)} de cambio.` : "Ten el dinero exacto a la mano."}</p>
        </fieldset>
      ) : null}
      {zone.transfer ? <ChoiceCard icon={Landmark} title="Transferencia" description="Antes de comprar" selected={values.paymentMethod === "transferencia"} onSelect={() => set("paymentMethod", "transferencia")} /> : null}
      {zone.card ? <ChoiceCard icon={CreditCard} title="Tarjeta" description="Con Mercado Pago" selected={values.paymentMethod === "tarjeta"} onSelect={() => set("paymentMethod", "tarjeta")} /> : null}
    </div>
  );
}
