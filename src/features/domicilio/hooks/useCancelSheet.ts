"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { cancelRequest } from "@/features/domicilio/services/checkoutApi";
import { cancelSchema } from "@/features/domicilio/validations/checkoutSchemas";

import type { CancelInput } from "@/features/domicilio/interfaces/tracking";

/** G50 / G51: why they cancel and, when something was bought, whether it still comes. */
export function useCancelSheet(token: string, onDone: (result: { called: boolean }) => void) {
  const [error, setError] = useState<string | null>(null);
  const form = useForm<CancelInput>({ resolver: yupResolver(cancelSchema), defaultValues: { reason: "", note: null, keepBought: true } });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const result = (await cancelRequest(token, values)) as { called: boolean };
      onDone({ called: Boolean(result.called) });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos cancelarlo. Llámanos.");
    }
  });

  return {
    form,
    reason: form.watch("reason"),
    keepBought: form.watch("keepBought"),
    pickReason: (reason: string) => form.setValue("reason", reason, { shouldValidate: true }),
    setKeepBought: (keep: boolean) => form.setValue("keepBought", keep),
    submit,
    sending: form.formState.isSubmitting,
    error,
  };
}
