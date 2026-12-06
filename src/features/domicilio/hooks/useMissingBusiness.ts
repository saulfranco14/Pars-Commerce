"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { askForBusiness } from "@/features/domicilio/services/neighborApi";
import { missingBusinessSchema } from "@/features/domicilio/validations/neighborSchemas";

import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";
import type { MissingBusinessValues, ZoneRef } from "@/features/domicilio/interfaces/neighborhood";

/** V19: the neighbor names the business; the pin is optional and only sent once they place it. */
export function useMissingBusiness(zone: ZoneRef | null) {
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<MissingBusinessValues>({
    resolver: yupResolver(missingBusinessSchema),
    defaultValues: { name: "", giro: "", placeText: "", phone: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      await askForBusiness({ ...values, lat: point?.lat ?? null, lng: point?.lng ?? null });
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos enviarlo. Intenta de nuevo.");
    }
  });

  return {
    form,
    giro: form.watch("giro"),
    pickGiro: (key: string) => form.setValue("giro", key, { shouldValidate: true }),
    point,
    /** Until the neighbor taps the map, the pin rests on the zone and is not sent. */
    shownPoint: point ?? zone?.center ?? null,
    setPoint,
    submit,
    sending: form.formState.isSubmitting,
    sent,
    error,
  };
}
