"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { useHistoryStep } from "@/features/growth/hooks/useHistoryStep";
import { currentPoint } from "@/features/growth/helpers/geolocate";
import { bookParaVisit } from "@/features/growth/services/paraClient";
import { visitBookingSchema } from "@/features/growth/validations/visitBookingSchema";

import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";
import type { ParaVisitData, VisitBookingValues } from "@/features/growth/interfaces/visitHours";

type VisitStep = "cuando" | "lugar" | "lista";

/** Day and hour → how to find the place → booked. A slot taken meanwhile sends them back to choose another. */
export function useParaVisit(token: string, visit: ParaVisitData) {
  const router = useRouter();
  const { step, go, back } = useHistoryStep<VisitStep>(visit.booked ? "lista" : "cuando");
  const firstOpen = visit.days.find((day) => day.slots.length)?.date ?? null;
  const [date, setDate] = useState<string | null>(firstOpen);
  const [at, setAt] = useState<string | null>(null);
  const [booked, setBooked] = useState<string | null>(visit.booked);
  const [point, setPoint] = useState<GeoPoint | null>(visit.point);
  const [moved, setMoved] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<VisitBookingValues>({
    resolver: yupResolver(visitBookingSchema),
    defaultValues: { address: visit.address, reference: visit.reference, contactName: visit.contactName },
  });
  const day = useMemo(() => visit.days.find((item) => item.date === date) ?? null, [visit.days, date]);

  function movePoint(next: GeoPoint) {
    setPoint(next);
    setMoved(true);
  }

  const submit = form.handleSubmit(async (values) => {
    if (!at) return;
    setError(null);
    try {
      const saved = await bookParaVisit(token, { at, ...values, ...(moved && point ? point : {}) });
      setBooked(saved.at);
      go("lista");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos agendar. Intente de nuevo.");
      setAt(null);
      go("cuando");
      // Someone else may have taken it: bring the hours still free.
      router.refresh();
    }
  });

  return {
    step,
    go,
    back,
    day,
    date,
    at,
    booked,
    point,
    locating,
    error,
    form,
    submit,
    movePoint,
    clearError: () => setError(null),
    pickDay(value: string) {
      setDate(value);
      setAt(null);
    },
    pickHour: setAt,
    async locate() {
      setLocating(true);
      setError(null);
      try {
        movePoint(await currentPoint());
      } catch {
        setError("No pudimos leer su ubicación. Revise el permiso, o toque el mapa donde está su negocio.");
      } finally {
        setLocating(false);
      }
    },
  };
}
