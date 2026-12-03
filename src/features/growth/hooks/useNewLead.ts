import { useCallback, useState } from "react";
import { useSWRConfig } from "swr";

import { currentPoint } from "@/features/growth/helpers/geolocate";
import { createLead, isBoardKey, isLeadsListKey, searchKey } from "@/features/growth/services/growthClient";
import { swrFetcher } from "@/lib/swrFetcher";

import type { ContactConflict, NewLeadInput } from "@/features/growth/interfaces/lead";
import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";
import type { LeadSearchResult } from "@/features/growth/interfaces/leadSearch";

/** «Nuevo prospecto»: returns the new id, or keeps the conflict so the sheet can say who already works it. */
export function useNewLead() {
  const { mutate } = useSWRConfig();
  const [busy, setBusy] = useState(false);
  const [conflict, setConflict] = useState<ContactConflict | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [point, setPoint] = useState<GeoPoint | null>(null);
  const [locating, setLocating] = useState(false);

  const clear = useCallback(() => {
    setConflict(null);
    setError(null);
  }, []);
  const reset = useCallback(() => {
    clear();
    setPoint(null);
  }, [clear]);

  /** «Estoy ahí»: saves the point, and the closest known business tells the municipio and the colonia. */
  async function locate(): Promise<{ municipio: string | null; colonia: string } | null> {
    setLocating(true);
    setError(null);
    try {
      const here = await currentPoint();
      setPoint(here);
      const near = (await swrFetcher(searchKey({ q: "", point: here, contacted: null })).catch(() => null)) as LeadSearchResult | null;
      const closest = near?.hits[0];
      return { municipio: closest?.municipio ?? null, colonia: closest?.colonia ?? "" };
    } catch {
      setError("No pudimos leer tu ubicación. Revisa el permiso del navegador.");
      return null;
    } finally {
      setLocating(false);
    }
  }

  async function submit(input: NewLeadInput): Promise<string | null> {
    setBusy(true);
    clear();
    try {
      const result = await createLead({ ...input, ...(point ?? {}) });
      if (result.status === "conflict") {
        setConflict(result.conflict);
        return null;
      }
      if (result.status === "suppressed") {
        setError("Ese teléfono o correo pidió no recibir mensajes. No se puede volver a agregar.");
        return null;
      }
      await Promise.all([mutate(isLeadsListKey), mutate(isBoardKey)]);
      return result.leadId;
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar el prospecto.");
      return null;
    } finally {
      setBusy(false);
    }
  }

  return { busy, conflict, error, submit, reset, point, locating, locate };
}
