"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { hoursFromVisit, visitFromHours } from "@/features/domicilio/helpers/visitHours";
import { saveBusinessHow } from "@/features/domicilio/services/businessApi";
import { businessHowSchema } from "@/features/domicilio/validations/businessSchemas";

import type { BusinessDetail, BusinessHowValues } from "@/features/domicilio/interfaces/business";

/** Step 2: how it hears about a request, how it is paid and when it opens. */
export function useBusinessHow(business: BusinessDetail, onSaved: (next: BusinessDetail) => void) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<BusinessHowValues>({
    resolver: yupResolver(businessHowSchema),
    defaultValues: {
      level: business.level,
      payMethod: business.pay_method,
      prepMinutes: business.prep_minutes,
      servedHot: business.served_hot,
      ...visitFromHours(business.hours),
    },
  });

  function toggleDay(day: number) {
    const days = form.getValues("days");
    form.setValue("days", days.includes(day) ? days.filter((item) => item !== day) : [...days, day], { shouldValidate: form.formState.isSubmitted });
  }

  const submit = form.handleSubmit(async ({ days, opens, closes, ...values }) => {
    setError(null);
    try {
      onSaved(await saveBusinessHow(business.tenant_id, { ...values, hours: hoursFromVisit({ days, opens, closes }) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar.");
    }
  });

  return { form, toggleDay, submit, error, clearError: () => setError(null) };
}
