"use client";

import { useState } from "react";
import useSWR from "swr";

import { useBoardAction } from "@/features/domicilio/hooks/useBoardAction";

import { CUTS_API } from "@/features/domicilio/constants/routes";
import { fetchCuts, reviewCut } from "@/features/domicilio/services/paymentsApi";

import type { CutRow } from "@/features/domicilio/interfaces/payments";

/** T08: every shift's cash and the seals each person has left. */
export function useCutsAdmin() {
  const { data, error, isLoading, mutate } = useSWR(CUTS_API, fetchCuts);
  const action = useBoardAction(mutate);
  const [reviewing, setReviewing] = useState<CutRow | null>(null);
  const [note, setNote] = useState("");

  return {
    board: data ?? null,
    isLoading,
    error: error instanceof Error ? error.message : null,
    ...action,
    reviewing,
    note,
    setNote,
    openReview: (cut: CutRow) => {
      action.clearError();
      setNote("");
      setReviewing(cut);
    },
    closeReview: () => setReviewing(null),
    sendReview: async () => {
      if (!reviewing) return;
      const done = await action.run("revisar", () => reviewCut(reviewing.id, note.trim() || null));
      if (done !== null) setReviewing(null);
    },
  };
}
