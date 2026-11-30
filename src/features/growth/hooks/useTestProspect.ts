"use client";

import { useState } from "react";

import { openTestProspect } from "@/features/growth/services/growthClient";

/** Opens a fresh «Prueba de prospecto» page in this tab; the error stays here if it can't. */
export function useTestProspect() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function open(giro: string) {
    setBusy(true);
    setError(null);
    try {
      const { url } = await openTestProspect(giro);
      window.location.assign(url);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "No pudimos abrir la prueba.",
      );
      setBusy(false);
    }
  }

  return { busy, error, open, clearError: () => setError(null) };
}
