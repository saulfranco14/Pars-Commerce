"use client";

import { Phone, User } from "lucide-react";

import { ToggleRow } from "@/features/domicilio/components/comun/ToggleRow";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";

import type { CheckoutStepProps } from "@/features/domicilio/interfaces/checkoutComponents";

/** V10: no password, just who to call. */
export function ContactStep({ checkout }: CheckoutStepProps) {
  const { form, values } = checkout;
  const { register, formState } = form;
  const errors = formState.errors;

  return (
    <div className="grid gap-4">
      <FormInput label="Nombre" icon={User} maxLength={80} autoComplete="name" error={errors.contactName?.message} {...register("contactName")} />
      <FormInput label="Teléfono" icon={Phone} type="tel" inputMode="tel" autoComplete="tel" placeholder="55 1234 5678" error={errors.contactPhone?.message} {...register("contactPhone")} />
      {values.mode === "domicilio" ? (
        <>
          <ToggleRow title="Recibe otra persona" checked={values.otherRecipient} onChange={(on) => form.setValue("otherRecipient", on)} />
          {values.otherRecipient ? (
            <div className="grid gap-4">
              <FormInput label="Quién recibe" icon={User} maxLength={80} error={errors.recipientName?.message} {...register("recipientName")} />
              <FormInput label="Su teléfono" icon={Phone} type="tel" inputMode="tel" error={errors.recipientPhone?.message} {...register("recipientPhone")} />
            </div>
          ) : null}
        </>
      ) : null}
      <Notification tone="info" message={values.mode === "domicilio" ? "El negocio sólo ve tu nombre. Tu dirección la ve quien te entrega." : "El negocio sólo ve tu nombre."} />
      {!checkout.context?.trusted ? <p className="text-sm text-muted-foreground">Es tu primer pedido: te llamamos una vez para confirmarlo.</p> : null}
    </div>
  );
}
