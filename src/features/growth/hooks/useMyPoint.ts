"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";

import { currentPoint } from "@/features/growth/helpers/geolocate";

import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";

interface PointState {
  point: GeoPoint | null;
  status: "idle" | "locating" | "denied";
}

// One reading shared by the search, the lead page and the sheets; a fresh one replaces it after a while.
const FRESH_MS = 2 * 60_000;
const IDLE: PointState = { point: null, status: "idle" };
let state: PointState = IDLE;
let readAt = 0;
const listeners = new Set<() => void>();

function set(next: PointState) {
  state = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

async function locate(): Promise<GeoPoint | null> {
  set({ ...state, status: "locating" });
  try {
    const point = await currentPoint();
    readAt = Date.now();
    set({ point, status: "idle" });
    return point;
  } catch {
    set({ ...state, status: "denied" });
    return null;
  }
}

/** Where the person is. It never asks on its own: only reads it when the browser already had permission. */
export function useMyPoint() {
  const current = useSyncExternalStore(subscribe, () => state, () => IDLE);

  useEffect(() => {
    if (state.status === "locating" || (state.point && Date.now() - readAt < FRESH_MS)) return;
    navigator.permissions
      ?.query({ name: "geolocation" })
      .then((permission) => (permission.state === "granted" ? locate() : null))
      .catch(() => undefined);
  }, []);

  return { ...current, locate: useCallback(locate, []) };
}
