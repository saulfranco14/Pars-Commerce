"use client";

import { useEffect, useState } from "react";
import useSWR from "swr";

import { DEFAULT_VISIT_HOURS, VISIT_DAY_END, VISIT_RANGES_MAX } from "@/features/growth/constants/visitHours";
import { parseVisitHours } from "@/features/growth/helpers/visitSlots";
import { saveVisitHours, visitHoursKey } from "@/features/growth/services/growthClient";
import { swrFetcher } from "@/lib/swrFetcher";

import type { VisitHours, VisitHoursSettings, VisitRange } from "@/features/growth/interfaces/visitHours";

const FIRST_RANGE: VisitRange = { from: 600, to: 840 };

/** «Tus horarios de visita»: edited as a whole and saved with one button. */
export function useVisitHours() {
  const { data, error, isLoading, mutate } = useSWR<VisitHoursSettings>(visitHoursKey, swrFetcher, { revalidateOnFocus: false });
  const [hours, setHours] = useState<VisitHours>(DEFAULT_VISIT_HOURS);
  const [municipios, setMunicipios] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ tone: "success" | "error"; message: string } | null>(null);

  useEffect(() => {
    if (!data) return;
    setHours(data.hours);
    setMunicipios(data.municipios);
  }, [data]);

  function setDay(day: number, ranges: VisitRange[]) {
    setHours((current) => ({ ...current, days: { ...current.days, [day]: ranges } }));
  }

  return {
    loaded: Boolean(data),
    error,
    isLoading,
    hours,
    municipios,
    canEditMunicipios: data?.canEditMunicipios ?? false,
    valid: parseVisitHours(hours) !== null,
    saving,
    notice,
    clearNotice: () => setNotice(null),
    toggleDay(day: number) {
      setDay(day, hours.days[day].length ? [] : [FIRST_RANGE]);
    },
    changeRange(day: number, index: number, patch: Partial<VisitRange>) {
      setDay(day, hours.days[day].map((range, at) => (at === index ? { ...range, ...patch } : range)));
    },
    addRange(day: number) {
      const last = hours.days[day].at(-1);
      if (!last || hours.days[day].length >= VISIT_RANGES_MAX) return;
      const from = Math.min(last.to + 120, VISIT_DAY_END - 60);
      setDay(day, [...hours.days[day], { from, to: Math.min(from + 180, VISIT_DAY_END) }]);
    },
    removeRange(day: number, index: number) {
      setDay(day, hours.days[day].filter((_, at) => at !== index));
    },
    set(patch: Partial<Pick<VisitHours, "slotMinutes" | "noticeHours" | "weeks">>) {
      setHours((current) => ({ ...current, ...patch }));
    },
    toggleMunicipio(municipio: string) {
      setMunicipios((current) => (current.includes(municipio) ? current.filter((item) => item !== municipio) : [...current, municipio]));
    },
    async save() {
      setSaving(true);
      setNotice(null);
      try {
        await mutate(await saveVisitHours({ hours, municipios }), { revalidate: false });
        setNotice({ tone: "success", message: "Guardado. El negocio ya ve estos días y estas horas." });
      } catch (err) {
        setNotice({ tone: "error", message: err instanceof Error ? err.message : "No pudimos guardar tus horarios." });
      } finally {
        setSaving(false);
      }
    },
  };
}
