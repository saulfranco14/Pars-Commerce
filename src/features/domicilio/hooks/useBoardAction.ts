"use client";

import { useState } from "react";

/** One action at a time on an operator board: which one runs, its error, and a refresh after it. */
export function useBoardAction(refresh: () => Promise<unknown>) {
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  async function run<T>(key: string, action: () => Promise<T>): Promise<T | null> {
    setBusy(key);
    setActionError(null);
    try {
      const result = await action();
      await refresh();
      return result;
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "No se pudo. Intenta de nuevo.");
      return null;
    } finally {
      setBusy(null);
    }
  }

  return { busy, actionError, clearError: () => setActionError(null), run };
}
