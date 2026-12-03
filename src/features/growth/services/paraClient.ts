import { apiFetch } from "@/services/apiFetch";

import type { ParaEventInput, ParaLinkEvent } from "@/features/growth/interfaces/para";
import type { VisitBookingInput } from "@/features/growth/interfaces/visitHours";

const PROSPECT_KEY = "tlaco_prospect";

/** Beacons survive the page closing, which is when the time-on-page event fires. */
export function sendParaEvent(token: string, event: ParaLinkEvent, input: ParaEventInput = {}): void {
  const url = `/api/growth/para/${encodeURIComponent(token)}/event`;
  const body = JSON.stringify({ event, ...input });
  try {
    if (navigator.sendBeacon?.(url, new Blob([body], { type: "application/json" }))) return;
  } catch {
    // Fall through to fetch.
  }
  void fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body, keepalive: true }).catch(() => undefined);
}

const paraBase = (token: string) => `/api/growth/para/${encodeURIComponent(token)}`;

export async function saveParaColor(token: string, color: string): Promise<void> {
  await apiFetch(`${paraBase(token)}/store`, { method: "PATCH", body: JSON.stringify({ color }) });
}

export async function bookParaVisit(token: string, input: VisitBookingInput): Promise<{ at: string }> {
  return (await apiFetch(`${paraBase(token)}/visit`, { method: "POST", body: JSON.stringify(input) })) as { at: string };
}

export const paraVisitCalendarUrl = (token: string) => `${paraBase(token)}/visit/calendario`;

/** Backup for attribution when the ?prospecto= query gets lost on the way to /registro. */
export function rememberProspect(token: string): void {
  try {
    window.localStorage.setItem(PROSPECT_KEY, JSON.stringify({ token, at: Date.now() }));
  } catch {
    // Private mode: the query string still carries the token.
  }
}

export function recallProspect(maxAgeDays = 30): string | null {
  try {
    const raw = window.localStorage.getItem(PROSPECT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as { token?: string; at?: number };
    if (!parsed.token || !parsed.at || Date.now() - parsed.at > maxAgeDays * 86_400_000) return null;
    return parsed.token;
  } catch {
    return null;
  }
}
