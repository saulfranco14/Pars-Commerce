"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import { MessageCircleMore } from "lucide-react";

import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { GiroRadioGroup } from "@/features/growth/components/admin/GiroRadioGroup";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { showVisitStore } from "@/features/growth/services/visitClient";
import { visitSchema } from "@/features/growth/validations/visitSchemas";
import { GIRO_COPY } from "@/features/growth/constants/giroCopy";
import { formatMexicanPhoneInput } from "@/lib/phone";

import type { VisitDataStepProps, VisitFormValues } from "@/features/growth/interfaces/visit";

/** «Arma su tienda con él»: what we know comes filled in; the prospector asks for the WhatsApp. */
export function VisitDataStep({ lead, speakerName, routeLabel, onShown, onSkipToResult }: VisitDataStepProps) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<VisitFormValues>({
    resolver: yupResolver(visitSchema),
    defaultValues: {
      businessName: formatBusinessName(lead.business_name).slice(0, 80),
      giro: GIRO_COPY[lead.giro] ? lead.giro : "",
      phone: lead.phone_e164 ? formatMexicanPhoneInput(lead.phone_e164) : "",
    },
  });
  const { register, control, formState: { errors, isSubmitting } } = form;

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      onShown((await showVisitStore(lead.id, values)).url);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos armar su tienda. Vuelve a intentarlo.");
    }
  });

  return (
    <form noValidate onSubmit={submit} className="grid gap-4">
      <div className="grid gap-1">
        {routeLabel ? <p className="text-sm font-semibold text-accent tabular-nums">{routeLabel}</p> : null}
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Arma su tienda con él</h1>
        <p className="text-sm text-muted-foreground">Lo que ya sabemos viene lleno. Pídele su WhatsApp.</p>
      </div>

      <section className="grid gap-1 rounded-2xl border border-border-soft bg-surface-raised p-3" aria-label="Qué decir">
        <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground"><MessageCircleMore className="h-4 w-4" aria-hidden />Qué decir</p>
        <p className="text-sm leading-relaxed text-foreground">«Buenas, soy {speakerName}, de Tlaco. Con esto sus clientes le piden y le pagan por celular, y es gratis. ¿Me deja enseñarle cómo quedaría su tienda?»</p>
      </section>

      {error ? <Notification tone="error" message={error} onDismiss={() => setError(null)} /> : null}

      <FormInput label="Nombre del negocio" autoComplete="off" error={errors.businessName?.message} {...register("businessName")} />

      <div className="grid gap-2">
        <span className="text-sm font-semibold text-foreground">Qué vende</span>
        <Controller control={control} name="giro" render={({ field }) => <GiroRadioGroup value={field.value} onChange={field.onChange} />} />
        {errors.giro?.message ? <p className="text-sm text-red-600 dark:text-red-400">{errors.giro.message}</p> : null}
      </div>

      <Controller
        control={control}
        name="phone"
        render={({ field }) => (
          <FormInput
            label="WhatsApp del negocio"
            type="tel"
            inputMode="tel"
            autoComplete="off"
            placeholder="55 1234 5678"
            hint="Ahí le avisamos de cada pedido."
            error={errors.phone?.message}
            value={field.value}
            onBlur={field.onBlur}
            onChange={(event) => field.onChange(formatMexicanPhoneInput(event.target.value))}
          />
        )}
      />

      <div className={`sticky bottom-0 -mx-4 border-t border-border-soft bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 ${actionPair}`}>
        <button type="button" onClick={onSkipToResult} className={adminActionButtonSecondary}>Resultado</button>
        <button type="submit" disabled={isSubmitting} className={adminActionButtonPrimary}>{isSubmitting ? "Armando…" : "Enseñar"}</button>
      </div>
    </form>
  );
}
