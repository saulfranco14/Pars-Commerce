import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSWRConfig } from "swr";

import { isBoardKey, isLeadsListKey, leadKey } from "@/features/growth/services/growthClient";
import { readQueue } from "@/features/growth/services/leadQueue";
import { saveVisitResult } from "@/features/growth/services/visitClient";
import { leadPath, visitPath } from "@/features/growth/constants/routes";

import type { LeadQueueItem } from "@/features/growth/interfaces/leadQueue";
import type { VisitResult, VisitStep } from "@/features/growth/interfaces/visit";

/** The three visit screens: confirm the data, let the owner scan, say how it went; then the next stop. */
export function useVisit(leadId: string) {
  const router = useRouter();
  const { mutate } = useSWRConfig();
  const [step, setStep] = useState<VisitStep>("datos");
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [route, setRoute] = useState<{ label: string; position: number; total: number; next: LeadQueueItem | null } | null>(null);

  useEffect(() => {
    const queue = readQueue();
    const index = queue ? queue.items.findIndex((item) => item.id === leadId) : -1;
    setRoute(queue && index >= 0 ? { label: queue.label, position: index + 1, total: queue.items.length, next: queue.items[index + 1] ?? null } : null);
  }, [leadId]);

  function shown(link: string) {
    setUrl(link);
    setStep("ensenar");
  }

  async function finish(result: VisitResult) {
    setBusy(true);
    setError(null);
    try {
      await saveVisitResult(leadId, result);
      void mutate(leadKey(leadId));
      void mutate(isLeadsListKey);
      void mutate(isBoardKey);
      router.push(route?.next ? visitPath(route.next.id) : leadPath(leadId));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se guardó. Vuelve a intentarlo.");
      setBusy(false);
    }
  }

  return {
    step,
    url,
    busy,
    error,
    route,
    shown,
    toResult: () => setStep("resultado"),
    finish,
  };
}
