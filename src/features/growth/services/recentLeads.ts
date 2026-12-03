import type { RecentLead } from "@/features/growth/interfaces/leadSearch";

const KEY = "tlaco_growth_recent";
const KEPT = 6;

/** «Últimos que abriste», kept on this device only. */
export function readRecentLeads(): RecentLead[] {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? "[]") as RecentLead[];
    return Array.isArray(saved) ? saved.filter((lead) => lead?.id && lead.name).slice(0, KEPT) : [];
  } catch {
    return [];
  }
}

export function rememberRecentLead(lead: Omit<RecentLead, "at">): void {
  try {
    const rest = readRecentLeads().filter((item) => item.id !== lead.id);
    localStorage.setItem(KEY, JSON.stringify([{ ...lead, at: new Date().toISOString() }, ...rest].slice(0, KEPT)));
  } catch {
    // Storage blocked: the search just has no recent list.
  }
}
