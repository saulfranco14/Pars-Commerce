import { PRICE_TOLERANCE } from "@/features/domicilio/constants/delivery";

import type { DeliveryMode } from "@/features/domicilio/interfaces/request";
import type { DeliveryZone, PriceByStops } from "@/features/domicilio/interfaces/zone";

const round = (value: number) => Math.round(value * 100) / 100;

/** Four businesses or more cost the same as three, like fees[least(count, 3)] in SQL. */
export function priceForStops(prices: PriceByStops, stops: number): number {
  return Number(prices[Math.min(stops, prices.length) - 1] ?? 0);
}

export function deliveryFee(zone: Pick<DeliveryZone, "fees">, stops: number, mode: DeliveryMode): number {
  return mode === "recoger" ? 0 : priceForStops(zone.fees, stops);
}

export function priceLimit(unitPrice: number): number {
  return round(unitPrice * (1 + PRICE_TOLERANCE));
}

/** True when the courier has to ask the neighbor before paying. */
export function needsApproval(unitPrice: number, atCounter: number, approved: number | null = null): boolean {
  return atCounter > Math.max(priceLimit(unitPrice), approved ?? 0);
}

/** Change to carry; null when the neighbor did not say or pays the exact amount. */
export function changeToCarry(total: number, cashWith: number | null): number | null {
  if (cashWith === null || cashWith <= total) return null;
  return round(cashWith - total);
}
