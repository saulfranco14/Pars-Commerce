"use client";

import { Controller } from "react-hook-form";

import { useFlyerStart } from "@/features/growth/hooks/useFlyerStart";
import { TlacoLogo } from "@/components/brand/TlacoLogo";
import { MobileActionBar } from "@/components/layout/MobileActionBar";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";
import { GiroRadioGroup } from "@/features/growth/components/admin/GiroRadioGroup";

import { formatMexicanPhoneInput } from "@/lib/phone";

import type { FlyerStartViewProps } from "@/features/growth/interfaces/flyer";

/** Where the flyer QR lands: three facts, then the business sees its store already set up. */
export function FlyerStartView({ code }: FlyerStartViewProps) {
  const { form, submit, error, clearError } = useFlyerStart(code);
  const { register, control, formState: { errors, isSubmitting } } = form;

  return (
    <main className="flex min-h-dvh flex-col bg-background text-foreground">
      <header className="border-b border-border-soft bg-surface">
        <div className="mx-auto flex min-h-14 max-w-xl items-center px-4 sm:px-6">
          <TlacoLogo size="sm" />
        </div>
      </header>

      <form id="flyer-start" noValidate onSubmit={submit} className="mx-auto grid w-full max-w-xl flex-1 content-start gap-5 px-4 pb-6 pt-5 sm:px-6">
        <div className="grid gap-1">
          <h1 className="text-3xl font-bold tracking-tight text-balance">Su tienda, lista en un minuto</h1>
          <p className="text-base text-muted-foreground">Tres datos y le enseñamos cómo queda. Todavía no crea cuenta.</p>
        </div>

        {error ? <Notification tone="error" message={error} onDismiss={clearError} /> : null}

        <FormInput label="Nombre del negocio" autoComplete="organization" placeholder="Como lo conocen sus clientes" error={errors.businessName?.message} {...register("businessName")} />

        <div className="grid gap-2">
          <span className="text-sm font-semibold text-foreground">¿Qué vende?</span>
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
              autoComplete="tel"
              placeholder="55 1234 5678"
              hint="Aquí le avisamos de cada pedido."
              error={errors.phone?.message}
              value={field.value}
              onBlur={field.onBlur}
              onChange={(event) => field.onChange(formatMexicanPhoneInput(event.target.value))}
            />
          )}
        />
      </form>

      <MobileActionBar sticky>
        <button type="submit" form="flyer-start" disabled={isSubmitting} className="flex min-h-12 w-full cursor-pointer items-center justify-center rounded-2xl bg-accent px-4 text-base font-bold text-accent-foreground disabled:opacity-60">
          {isSubmitting ? "Armando…" : "Ver mi tienda"}
        </button>
      </MobileActionBar>
    </main>
  );
}
