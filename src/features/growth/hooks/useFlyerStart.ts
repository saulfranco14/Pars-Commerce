"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { startFlyerStore } from "@/features/growth/services/flyerClient";
import { flyerSchema } from "@/features/growth/validations/flyerSchemas";

import type { FlyerFormValues } from "@/features/growth/interfaces/flyer";

/** Three fields, then straight to the business's own page with its store and its ads. */
export function useFlyerStart(code: string | null) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const form = useForm<FlyerFormValues>({
    resolver: yupResolver(flyerSchema),
    defaultValues: { businessName: "", giro: "", phone: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    try {
      const { path } = await startFlyerStore({ ...values, code });
      router.push(path);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos preparar su tienda. Intente de nuevo.");
    }
  });

  return { form, submit, error, clearError: () => setError(null) };
}
