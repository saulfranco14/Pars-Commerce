"use client";

import { useState } from "react";

import type { CutReason } from "@/features/domicilio/constants/delivery";

/** R11 and G72: what the courier hands in and, if it does not add up, what happened. */
export function useCloseShift(expected: number) {
  const [exact, setExact] = useState(true);
  const [other, setOther] = useState("");
  const [why, setWhy] = useState<CutReason | null>(null);
  const [order, setOrder] = useState("");

  const handedIn = exact ? expected : Number(other.replace(/[^\d.]/g, ""));
  const typed = exact || other.trim() !== "";
  const gap = typed && Number.isFinite(handedIn) ? Math.round((handedIn - expected) * 100) / 100 : 0;
  const differs = Math.abs(gap) >= 0.01;
  const number = order.replace(/\D/g, "");
  const reason = differs && why ? `${why}${number ? ` · Pedido ${number}` : ""}` : null;

  return {
    exact,
    setExact,
    other,
    setOther,
    why,
    setWhy,
    order,
    setOrder,
    handedIn,
    gap,
    differs,
    reason,
    valid: typed && Number.isFinite(handedIn) && handedIn >= 0 && (!differs || reason !== null),
  };
}
