"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import useSWR from "swr";

import { useMyPoint } from "@/features/growth/hooks/useMyPoint";
import { businessPath, zoneAtApi } from "@/features/domicilio/constants/routes";
import { startBusiness } from "@/features/domicilio/services/businessApi";
import { newBusinessSchema } from "@/features/domicilio/validations/businessSchemas";
import { swrFetcher } from "@/lib/swrFetcher";

import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";
import type { NewBusinessValues, ZoneAtPoint } from "@/features/domicilio/interfaces/business";

/** Step 1 of the visit: name, giro, who attends and the pin. The pin decides the zone. */
export function useVisitStart() {
  const router = useRouter();
  const params = useSearchParams();
  const me = useMyPoint();
  const [moved, setMoved] = useState<GeoPoint | null>(null);
  const [error, setError] = useState<string | null>(null);
  // One key per visit: a second tap on «Siguiente» finds the same business instead of creating two.
  const [provisioningKey] = useState(() => crypto.randomUUID());
  const point = moved ?? me.point;
  const zone = useSWR<ZoneAtPoint | null>(point ? zoneAtApi(point) : null, (url: string) => swrFetcher<ZoneAtPoint | null>(url));

  const form = useForm<NewBusinessValues>({
    resolver: yupResolver(newBusinessSchema),
    defaultValues: { name: params.get("nombre") ?? "", giro: params.get("giro") ?? "", contactName: "", contactPhone: "", addressText: params.get("lugar") ?? "", reference: "" },
  });

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    if (!point) return setError("Toca «Estoy aquí» o pon el punto en el mapa.");
    if (zone.data === null) return setError("Ese punto está fuera de las zonas de reparto.");
    try {
      const started = await startBusiness({ ...values, ...point, requestId: params.get("pedido"), provisioningKey });
      router.push(businessPath(started.tenantId, "como"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar el negocio.");
    }
  });

  return {
    form,
    point,
    zone: zone.data,
    zoneLoading: zone.isLoading,
    locating: me.status === "locating",
    locateDenied: me.status === "denied",
    locate: async () => {
      setMoved(null);
      await me.locate();
    },
    movePoint: setMoved,
    submit,
    error,
    clearError: () => setError(null),
  };
}
