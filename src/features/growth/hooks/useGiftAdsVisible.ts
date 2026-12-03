"use client";

import { useGrowthMe } from "@/features/growth/hooks/useGrowthMe";

import type { ParaPage } from "@/features/growth/interfaces/paraPages";

/** The four gift ads go along only with the message that leads to them; the other pages are about something else. */
export function useGiftAdsVisible(page: ParaPage | null | undefined): boolean {
  const { actor } = useGrowthMe();
  return Boolean(actor && !actor.tenantId && page === "anuncios");
}
