import { apiFetch } from "@/services/apiFetch";
import { leadKey } from "@/features/growth/services/growthClient";

import type { VisitFormValues, VisitResult, VisitShowResult } from "@/features/growth/interfaces/visit";

export async function showVisitStore(leadId: string, values: VisitFormValues): Promise<VisitShowResult> {
  return (await apiFetch(`${leadKey(leadId)}/visit`, { method: "POST", body: JSON.stringify(values) })) as VisitShowResult;
}

export async function saveVisitResult(leadId: string, result: VisitResult): Promise<void> {
  await apiFetch(`${leadKey(leadId)}/visit/result`, { method: "POST", body: JSON.stringify({ result }) });
}
