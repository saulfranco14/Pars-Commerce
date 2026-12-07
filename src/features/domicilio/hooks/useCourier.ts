"use client";

import { useState } from "react";
import useSWR from "swr";

import { LIVE_REFRESH_MS } from "@/features/domicilio/constants/delivery";
import { COURIER_API } from "@/features/domicilio/constants/routes";
import { doorMoney } from "@/features/domicilio/helpers/courierStop";
import { closeShift, courierAct, courierActWithPhoto, fetchCourierHome, openShift, resumeShift } from "@/features/domicilio/services/courierApi";

import type { CourierJsonAction, CourierPhotoAction } from "@/features/domicilio/services/courierApi";
import type { CourierActionResult, CourierRequest } from "@/features/domicilio/interfaces/courier";

/** R10 stays on screen after the request leaves the list: it is the receipt of the door. */
export interface Collecting {
  request: CourierRequest;
  collect: number;
  giveBack: number;
}

/** R11 after closing: the shift is gone from the server, the receipt stays. */
export interface ClosedShift {
  expected: number;
  handedIn: number;
  difference: number;
  tips: number;
  delivered: number;
}

/** The courier's phone: shift, requests in hand and every step, refreshed while on shift. */
export function useCourier() {
  const { data, error, isLoading, mutate } = useSWR(COURIER_API, fetchCourierHome, { refreshInterval: LIVE_REFRESH_MS });
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [collecting, setCollecting] = useState<Collecting | null>(null);
  const [closed, setClosed] = useState<ClosedShift | null>(null);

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
    home: data ?? null,
    isLoading,
    error: error instanceof Error ? error.message : null,
    busy,
    actionError,
    clearError: () => setActionError(null),
    collecting,
    startShift: (input: { zoneId: string; float: number; selfie: File }) => run("turno", () => openShift(input)),
    resume: () => run("seguir", resumeShift),
    closed,
    clearClosed: () => setClosed(null),
    closeShift: async (handedIn: number, reason: string | null) => {
      const shift = data?.shift;
      const result = await run("corte", () => closeShift(handedIn, reason));
      if (result) setClosed({ ...result, tips: shift?.tips ?? 0, delivered: shift?.delivered ?? 0 });
      return result;
    },
    act: (requestId: string, input: CourierJsonAction) => run<CourierActionResult>(input.action, () => courierAct(requestId, input)),
    actWithPhoto: (requestId: string, input: CourierPhotoAction) => run<CourierActionResult>(input.action, () => courierActWithPhoto(requestId, input)),
    deliver: async (request: CourierRequest, code: string) => {
      const result = await run<CourierActionResult>("entregar", () => courierAct(request.id, { action: "entregar", code, tip: null }));
      if (result?.ok) {
        const expected = doorMoney(request);
        setCollecting({ request, collect: result.collect ?? expected.collect, giveBack: result.giveBack ?? expected.giveBack });
      }
      return result;
    },
    finishCollect: async (tip: number) => {
      if (collecting && tip > 0) {
        const done = await run("propina", () => courierAct(collecting.request.id, { action: "propina", tip }));
        if (done === null) return;
      }
      setCollecting(null);
    },
  };
}
