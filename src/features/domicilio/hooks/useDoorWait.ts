"use client";

import { useEffect, useState } from "react";

import { DOOR_WAIT_MS } from "@/features/domicilio/constants/delivery";

const keyOf = (requestId: string) => `tlaco-puerta:${requestId}`;

/** G71: five minutes at the door, counted from the first time the door screen opened on this phone. */
export function useDoorWait(requestId: string) {
  const [since, setSince] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const stored = Number(window.localStorage.getItem(keyOf(requestId)));
    const start = Number.isFinite(stored) && stored > 0 ? stored : Date.now();
    window.localStorage.setItem(keyOf(requestId), String(start));
    setSince(start);
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [requestId]);

  const left = since === null ? DOOR_WAIT_MS : Math.max(0, DOOR_WAIT_MS - (now - since));
  const minutes = Math.floor(left / 60_000);
  const seconds = Math.floor((left % 60_000) / 1000);
  return { done: since !== null && left === 0, label: `${minutes}:${String(seconds).padStart(2, "0")}` };
}
