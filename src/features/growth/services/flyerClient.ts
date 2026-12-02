import { apiFetch } from "@/services/apiFetch";

import type { FlyerStartInput, FlyerStartResult } from "@/features/growth/interfaces/flyer";

export async function startFlyerStore(input: FlyerStartInput): Promise<FlyerStartResult> {
  return (await apiFetch("/api/growth/empieza", { method: "POST", body: JSON.stringify(input) })) as FlyerStartResult;
}
