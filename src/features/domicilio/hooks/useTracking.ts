"use client";

import { useEffect, useRef, useState } from "react";
import useSWR from "swr";

import { useFingerprint } from "@/hooks/useFingerprint";

import { LIVE_REFRESH_MS } from "@/features/domicilio/constants/delivery";
import { trackingApi } from "@/features/domicilio/constants/routes";
import { isFinal } from "@/features/domicilio/helpers/trackingCopy";
import { answerPrice, confirmCardReturn, fetchTracking, rateRequest, saveRequestAsList, sendTransferProof, startCardPayment } from "@/features/domicilio/services/checkoutApi";

import type { RatingInput } from "@/features/domicilio/interfaces/tracking";

/** The neighbor's request, refreshed every few seconds until it ends. */
export function useTracking(token: string) {
  const fingerprint = useFingerprint();
  const { data, error, isLoading, mutate } = useSWR(trackingApi(token), () => fetchTracking(token), {
    refreshInterval: (latest) => (latest && isFinal(latest.status) ? 0 : LIVE_REFRESH_MS),
  });
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [saved, setSaved] = useState<"no" | "si" | "omitida">("no");
  const [proof, setProof] = useState<File | null>(null);
  const returned = useRef(false);

  const run = async (key: string, action: () => Promise<unknown>) => {
    setBusy(key);
    setActionError(null);
    try {
      await action();
      await mutate();
      return true;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No pudimos hacerlo. Intenta de nuevo.");
      return false;
    } finally {
      setBusy(null);
    }
  };

  // Back from Mercado Pago: MP's own answer is checked on the server before the webhook arrives.
  useEffect(() => {
    if (returned.current) return;
    returned.current = true;
    const params = new URLSearchParams(window.location.search);
    const paymentId = params.get("payment_id") ?? params.get("collection_id");
    if (!paymentId || paymentId === "null") return;
    window.history.replaceState(null, "", window.location.pathname);
    void run("tarjeta", () => confirmCardReturn(token, paymentId));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, on the page MP sends the neighbor back to
  }, []);

  const payByCard = async () => {
    setBusy("tarjeta");
    setActionError(null);
    try {
      const { url } = await startCardPayment(token);
      window.location.assign(url);
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No pudimos abrir Mercado Pago. Intenta de nuevo.");
      setBusy(null);
    }
  };

  return {
    request: data ?? null,
    isLoading,
    error: error instanceof Error ? error.message : null,
    busy,
    actionError,
    refresh: () => mutate(),
    answerPrice: (itemId: string, accepts: boolean) => run(`precio:${itemId}`, () => answerPrice(token, itemId, accepts)),
    rate: (input: RatingInput) => run("calificar", () => rateRequest(token, input)),
    saved,
    saveList: () => run("guardar", () => saveRequestAsList(fingerprint, token)).then((ok) => ok && setSaved("si")),
    skipSave: () => setSaved("omitida"),
    proof,
    setProof,
    sendProof: () => (proof ? run("comprobante", () => sendTransferProof(token, proof)).then((ok) => ok && setProof(null)) : Promise.resolve()),
    payByCard,
  };
}
