"use client";

import { Footprints, LayoutDashboard, Smartphone, Timer } from "lucide-react";

import { useBusinessHow } from "@/features/domicilio/hooks/useBusinessHow";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";
import { ChoiceCard } from "@/features/domicilio/components/visita/ChoiceCard";
import { ToggleRow } from "@/features/domicilio/components/visita/ToggleRow";
import { VisitHeader } from "@/features/domicilio/components/visita/VisitHeader";

import { BUSINESSES_PATH } from "@/features/domicilio/constants/routes";
import { LEVEL_LABEL } from "@/features/domicilio/constants/deliveryGiros";
import { visitChip, visitFooter, visitLabel, visitNext } from "@/features/domicilio/constants/visitClasses";

import type { BusinessLevel } from "@/features/domicilio/interfaces/request";
import type { VisitStepProps } from "@/features/domicilio/interfaces/visitComponents";

const LEVELS: Array<{ level: BusinessLevel; icon: typeof Footprints; description: string }> = [
  { level: "acompanado", icon: Footprints, description: "Llegamos y le compramos" },
  { level: "celular", icon: Smartphone, description: "Le llega una liga y contesta" },
  { level: "tlaco", icon: LayoutDashboard, description: "Lo ve en su pantalla" },
];
const DAYS = [
  { day: 1, label: "Lu" },
  { day: 2, label: "Ma" },
  { day: 3, label: "Mi" },
  { day: 4, label: "Ju" },
  { day: 5, label: "Vi" },
  { day: 6, label: "Sá" },
  { day: 0, label: "Do" },
];

/** A02: how it hears about a request, how it is paid and when it opens. */
export function VisitHowForm({ business, onSaved }: VisitStepProps) {
  const how = useBusinessHow(business, onSaved);
  const { register, watch, setValue, formState } = how.form;
  const { errors, isSubmitting } = formState;
  const [level, payMethod, servedHot, days] = watch(["level", "payMethod", "servedHot", "days"]);

  return (
    <form noValidate onSubmit={how.submit} className="mx-auto grid w-full max-w-lg gap-5">
      <VisitHeader step={2} title="¿Cómo recibe pedidos?" backHref={BUSINESSES_PATH} />

      <div role="radiogroup" aria-label="¿Cómo recibe pedidos?" className="grid gap-2">
        {LEVELS.map((item) => (
          <ChoiceCard key={item.level} icon={item.icon} title={LEVEL_LABEL[item.level]} description={item.description} selected={level === item.level} onSelect={() => setValue("level", item.level)} />
        ))}
      </div>

      <fieldset>
        <legend className={visitLabel}>¿Cuándo abre?</legend>
        <div className="grid grid-cols-7 gap-1.5">
          {DAYS.map((item) => (
            <button key={item.day} type="button" aria-pressed={days.includes(item.day)} onClick={() => how.toggleDay(item.day)} className={`${visitChip(days.includes(item.day))} px-0`}>
              {item.label}
            </button>
          ))}
        </div>
        {errors.days ? <p role="alert" className="mt-1.5 text-xs font-semibold text-red-600">{errors.days.message}</p> : null}
      </fieldset>
      <div className="grid grid-cols-2 gap-3">
        <FormInput label="Abre" type="time" error={errors.opens?.message} {...register("opens")} />
        <FormInput label="Cierra" type="time" error={errors.closes?.message} {...register("closes")} />
      </div>

      <FormInput label="¿Cuánto tarda en tenerlo listo?" icon={Timer} type="number" inputMode="numeric" min={0} max={180} hint="Minutos" error={errors.prepMinutes?.message} {...register("prepMinutes", { valueAsNumber: true })} />

      <fieldset>
        <legend className={visitLabel}>¿Cómo se le paga?</legend>
        <div role="radiogroup" className="grid grid-cols-2 gap-2">
          <button type="button" role="radio" aria-checked={payMethod === "efectivo"} onClick={() => setValue("payMethod", "efectivo")} className={visitChip(payMethod === "efectivo")}>
            Efectivo
          </button>
          <button type="button" role="radio" aria-checked={payMethod === "transferencia"} onClick={() => setValue("payMethod", "transferencia")} className={visitChip(payMethod === "transferencia")}>
            Transferencia
          </button>
        </div>
      </fieldset>

      <ToggleRow title="Se come caliente" description="Se recoge al final para que llegue caliente." checked={servedHot} onChange={(next) => setValue("servedHot", next)} />

      {how.error ? <Notification tone="error" message={how.error} onDismiss={how.clearError} /> : null}
      <div className={visitFooter}>
        <button type="submit" disabled={isSubmitting} className={visitNext}>
          {isSubmitting ? "Guardando…" : "Siguiente"}
        </button>
      </div>
    </form>
  );
}
