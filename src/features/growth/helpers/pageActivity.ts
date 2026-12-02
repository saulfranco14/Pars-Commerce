import type { GrowthLead } from "@/features/growth/interfaces/lead";

/** «La abrió 8 veces y descargó sus anuncios»: why this business is worth a call now; null if it never opened it. */
export function pageActivityPhrase(lead: Pick<GrowthLead, "page_opens" | "ads_downloads">): string | null {
  const opens = lead.page_opens ?? 0;
  const downloads = lead.ads_downloads ?? 0;
  if (!opens && !downloads) return null;
  const opened = opens ? `La abrió ${opens === 1 ? "1 vez" : `${opens} veces`}` : "Abrió su página";
  return downloads ? `${opened} y descargó sus anuncios` : opened;
}
