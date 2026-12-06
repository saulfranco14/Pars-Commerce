"use client";

import { useState } from "react";
import useSWR from "swr";

import { COURIERS_API } from "@/features/domicilio/constants/routes";
import { createCourier, fetchCouriers, giveSealRoll, setApplicationStatus, setCourierStatus } from "@/features/domicilio/services/dispatchApi";

import type { ApplicationStatus, CourierApplication, CourierRow, NewCourierInput } from "@/features/domicilio/interfaces/courierAdmin";

export interface NewCourierDraft extends NewCourierInput {
  /** Shown once: the person writes it down, Tlaco never shows it again. */
  created?: { login: string; password: string | null };
}

const blank = (application?: CourierApplication): NewCourierInput => ({
  email: "",
  name: application?.fullName ?? "",
  phone: application?.phone ?? "",
  vehicle: application?.vehicle ?? "pie",
  relation: application ? "externo" : "familia",
  plates: null,
  applicationId: application?.id ?? null,
});

/** Repartidores: who delivers, their seals, and the waiting list from /repartidores. */
export function useCouriersAdmin() {
  const { data, error, isLoading, mutate } = useSWR(COURIERS_API, fetchCouriers);
  const [draft, setDraft] = useState<NewCourierDraft | null>(null);
  const [sealsFor, setSealsFor] = useState<CourierRow | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run<T>(key: string, action: () => Promise<T>): Promise<T | null> {
    setBusy(key);
    setActionError(null);
    try {
      const result = await action();
      await mutate();
      return result;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo. Intenta de nuevo.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  return {
    board: data ?? null,
    isLoading,
    error: error instanceof Error ? error.message : null,
    busy,
    actionError,
    draft,
    startDraft: (application?: CourierApplication) => {
      setActionError(null);
      setDraft(blank(application));
    },
    editDraft: (patch: Partial<NewCourierInput>) => setDraft((current) => (current ? { ...current, ...patch } : current)),
    closeDraft: () => setDraft(null),
    create: async () => {
      if (!draft) return;
      const created = await run("crear", () => createCourier(draft));
      if (created) setDraft({ ...draft, created: { login: created.login, password: created.password } });
    },
    sealsFor,
    openSeals: (courier: CourierRow) => {
      setActionError(null);
      setSealsFor(courier);
    },
    closeSeals: () => setSealsFor(null),
    giveSeals: async (prefix: string, first: number, last: number) => {
      if (!sealsFor) return;
      const done = await run("sellos", () => giveSealRoll(sealsFor.userId, { prefix, first, last }));
      if (done) setSealsFor(null);
    },
    setStatus: (courier: CourierRow, status: CourierRow["status"]) => run(`estado:${courier.userId}`, () => setCourierStatus(courier.userId, status)),
    setApplication: (application: CourierApplication, status: ApplicationStatus) => run(`solicitud:${application.id}`, () => setApplicationStatus(application.id, status)),
  };
}
