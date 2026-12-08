"use client";

import { useState } from "react";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { useMyPoint } from "@/features/growth/hooks/useMyPoint";
import { usePlaceSearch } from "@/hooks/usePlaceSearch";

import { createZone } from "@/features/domicilio/services/paymentsApi";
import { newZoneSchema } from "@/features/domicilio/validations/zoneSchemas";

import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";
import type { NewZoneValues } from "@/features/domicilio/interfaces/zone";
import type { PlaceOption } from "@/types/places";

/** «Crear zona»: a name, its municipio and a centre found by search, by the phone or by a tap on the map. */
export function useNewZone(onCreated: () => Promise<unknown>) {
  const [isOpen, setOpen] = useState(false);
  const [picked, setPicked] = useState<GeoPoint | null>(null);
  const [error, setError] = useState<string | null>(null);
  const me = useMyPoint();
  const search = usePlaceSearch("");
  const form = useForm<NewZoneValues>({ resolver: yupResolver(newZoneSchema), defaultValues: { name: "", municipio: "" } });
  const point = picked ?? me.point;

  const submit = form.handleSubmit(async (values) => {
    setError(null);
    if (!point) return setError("Pon el centro de la zona: búscalo, toca «Estoy aquí» o toca el mapa.");
    try {
      await createZone({ ...values, ...point });
      await onCreated();
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos crear la zona.");
    }
  });

  return {
    isOpen,
    open: () => {
      form.reset();
      search.setQuery("");
      setPicked(null);
      setError(null);
      setOpen(true);
    },
    close: () => setOpen(false),
    form,
    search,
    point,
    pickPlace: async (place: PlaceOption) => {
      const found = await search.pick(place);
      if (found.latitude === null || found.longitude === null) return setError("No encontramos ese lugar en el mapa. Toca el mapa donde va el centro.");
      setError(null);
      setPicked({ lat: found.latitude, lng: found.longitude });
    },
    movePoint: setPicked,
    locating: me.status === "locating",
    locate: async () => {
      setPicked(null);
      await me.locate();
    },
    submit,
    error,
    clearError: () => setError(null),
  };
}
