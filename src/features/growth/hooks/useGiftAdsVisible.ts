"use client";

import { useGrowthMe } from "@/features/growth/hooks/useGrowthMe";

import { AD_STEPS } from "@/features/growth/constants/templateVariables";

import type { WhatsappStep } from "@/features/growth/interfaces/whatsapp";

/** Gift ads are Tlaco's prospecting; a business prospecting with its own offer sends its page. */
export function useGiftAdsVisible(step: WhatsappStep | null | undefined): boolean {
  const { actor } = useGrowthMe();
  return Boolean(actor && !actor.tenantId && step && AD_STEPS.includes(step));
}
