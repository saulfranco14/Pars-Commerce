import { useCallback, useEffect, useState } from "react";

import { ROUTE_CHANGED_EVENT, addToRoute, clearRoute, readRoute, removeFromRoute } from "@/features/growth/services/todayRoute";

import type { RouteStop } from "@/features/growth/interfaces/todayRoute";

/** Today's route on this phone, kept in step across tabs and components. */
export function useTodayRoute() {
  const [stops, setStops] = useState<RouteStop[]>([]);

  useEffect(() => {
    const sync = () => setStops(readRoute());
    sync();
    window.addEventListener(ROUTE_CHANGED_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(ROUTE_CHANGED_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const has = useCallback((id: string) => stops.some((stop) => stop.id === id), [stops]);
  const toggle = useCallback((stop: RouteStop) => (readRoute().some((item) => item.id === stop.id) ? removeFromRoute(stop.id) : addToRoute(stop)), []);

  return { stops, has, toggle, clear: clearRoute };
}
