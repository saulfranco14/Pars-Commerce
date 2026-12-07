"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { joinCouriers } from "@/features/domicilio/services/courierApi";
import { courierApplicationSchema } from "@/features/domicilio/validations/checkoutSchemas";

import type { CourierApplicationValues } from "@/features/domicilio/interfaces/courierAdmin";

/** R01 → R02 → R03: read how it works, join the list, and know what comes next. */
export function useCourierJoin() {
  const [stage, setStage] = useState<"info" | "form" | "done">("info");
  const [joined, setJoined] = useState<{ firstName: string; zoneName: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<CourierApplicationValues>({
    resolver: yupResolver(courierApplicationSchema),
    defaultValues: { fullName: "", phone: "", vehicle: undefined, zoneIds: [], shifts: [], adult: false },
  });
  const zoneIds = form.watch("zoneIds");
  const shifts = form.watch("shifts");
  const toggle = (field: "zoneIds" | "shifts", value: string) => {
    const current = form.getValues(field);
    form.setValue(field, current.includes(value) ? current.filter((item) => item !== value) : [...current, value], { shouldValidate: form.formState.isSubmitted });
  };

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      setJoined(await joinCouriers(values));
      setStage("done");
      window.scrollTo({ top: 0 });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos anotarte. Intenta de nuevo.");
    }
  });

  return {
    stage,
    start: () => {
      setStage("form");
      window.scrollTo({ top: 0 });
    },
    back: () => setStage("info"),
    form,
    vehicle: form.watch("vehicle"),
    zoneIds,
    shifts,
    toggleZone: (id: string) => toggle("zoneIds", id),
    toggleShift: (shift: string) => toggle("shifts", shift),
    submit,
    sending: form.formState.isSubmitting,
    joined,
    error,
  };
}
