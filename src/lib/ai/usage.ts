import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

/** Google list prices used to estimate each call (checked 2026-11-29). */
export const AI_PRICES_USD = {
  flashLiteInputPerToken: 0.3 / 1_000_000,
  flashLiteOutputPerToken: 2.5 / 1_000_000,
  searchQuery: 14 / 1000,
  mapsGroundedPrompt: 14 / 1000,
  nearbySearchPro: 32 / 1000,
  placeDetailsEnterprise: 20 / 1000,
  /** One gemini-nano-banana-2.1 image; the 28 Nov 2026 bill came to about 0.82 MXN each. */
  image: 0.045,
} as const;

/** Above this daily spend the AI pauses until tomorrow: reports keep their numbers, backgrounds wait. About 18 MXN. */
const DAILY_BUDGET_USD = Number(process.env.AI_DAILY_BUDGET_USD ?? 1);

export interface AiUsageEvent {
  tenantId: string | null;
  operation: string;
  provider: "gemini" | "gemini_search" | "gemini_maps" | "gemini_image" | "places_nearby" | "places_details";
  units?: number;
  inputTokens?: number;
  outputTokens?: number;
}

export function estimateCostUsd(event: AiUsageEvent): number {
  const tokens = (event.inputTokens ?? 0) * AI_PRICES_USD.flashLiteInputPerToken + (event.outputTokens ?? 0) * AI_PRICES_USD.flashLiteOutputPerToken;
  const units = event.units ?? 1;
  // Search and Maps grounding are free for the first 5,000 a month, far above our use; only tokens are billed.
  if (event.provider === "gemini_search" || event.provider === "gemini_maps") return tokens;
  if (event.provider === "places_nearby") return units * AI_PRICES_USD.nearbySearchPro;
  if (event.provider === "places_details") return units * AI_PRICES_USD.placeDetailsEnterprise;
  if (event.provider === "gemini_image") return units * AI_PRICES_USD.image;
  return tokens;
}

/** Never throws: a failed log must not break the report that paid for the call. */
export async function recordAiUsage(admin: SupabaseClient, event: AiUsageEvent): Promise<void> {
  const { error } = await admin.from("ai_usage_events").insert({
    tenant_id: event.tenantId,
    operation: event.operation,
    provider: event.provider,
    units: event.units ?? 1,
    input_tokens: event.inputTokens ?? 0,
    output_tokens: event.outputTokens ?? 0,
    cost_usd: Number(estimateCostUsd(event).toFixed(6)),
  });
  if (error) console.error("[ai-usage] insert failed:", error.message);
}

/** Providers paid from the Gemini prepaid credit; Google Maps is billed apart and stays in its free tier. */
const GEMINI_PROVIDERS = ["gemini", "gemini_search", "gemini_maps", "gemini_image"];

/** True while today's estimated Gemini spend (UTC day) is under the budget. */
export async function withinAiBudget(admin: SupabaseClient): Promise<boolean> {
  const since = new Date();
  since.setUTCHours(0, 0, 0, 0);
  const { data, error } = await admin.from("ai_usage_events").select("cost_usd").in("provider", GEMINI_PROVIDERS).gte("created_at", since.toISOString()).limit(20000);
  if (error) return true;
  const spent = (data ?? []).reduce((sum, row) => sum + Number((row as { cost_usd: number | string }).cost_usd), 0);
  return spent < DAILY_BUDGET_USD;
}
