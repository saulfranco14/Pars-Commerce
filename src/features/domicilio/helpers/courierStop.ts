import type { BoughtItemInput, CourierRequest, CourierStop, CourierStopItem } from "@/features/domicilio/interfaces/courier";

/** What the courier typed for one line: bought or not, and what the whole line cost. */
export interface LineEntry {
  bought: boolean;
  /** Pesos for the whole line, as typed. */
  paid: string;
}

const money = (value: string) => Number(value.replace(/[^\d.]/g, ""));
const round = (value: number) => Math.round(value * 100) / 100;

export function defaultEntry(item: CourierStopItem): LineEntry {
  const unit = item.approvedUnitPrice ?? item.unitPrice;
  return { bought: item.status !== "falta", paid: String(round(unit * item.quantity)) };
}

/** Price of a weighed line from what the scale says. */
export function priceFromGrams(grams: number, pricePerKilo: number): number {
  return round((grams / 1000) * pricePerKilo);
}

/** Lines bought above what the neighbor allowed: they are asked before paying. */
export function overLimit(items: CourierStopItem[], entries: Record<string, LineEntry>): CourierStopItem[] {
  return items.filter((item) => {
    const entry = entries[item.id];
    if (!entry?.bought) return false;
    const unit = money(entry.paid) / item.quantity;
    return unit > item.limit + 0.001;
  });
}

export function stopPaid(items: CourierStopItem[], entries: Record<string, LineEntry>): number {
  return round(items.reduce((sum, item) => sum + (entries[item.id]?.bought ? money(entries[item.id].paid) : 0), 0));
}

export function boughtLines(items: CourierStopItem[], entries: Record<string, LineEntry>): BoughtItemInput[] {
  return items.map((item) => {
    const entry = entries[item.id];
    return entry?.bought ? { id: item.id, status: "comprado", unitPrice: round(money(entry.paid) / item.quantity) } : { id: item.id, status: "falta", unitPrice: null };
  });
}

/** «$6 más, dentro del 10%.» or «Justo lo que debía costar.» */
export function priceNote(item: CourierStopItem, entry: LineEntry): string | null {
  if (!entry.bought) return null;
  const paid = money(entry.paid);
  const expected = round((item.approvedUnitPrice ?? item.unitPrice) * item.quantity);
  if (!Number.isFinite(paid) || paid <= 0) return "Escribe cuánto te cobraron.";
  if (Math.abs(paid - expected) < 0.01) return "Justo lo que debía costar.";
  if (paid < expected) return `$${round(expected - paid)} menos.`;
  return paid / item.quantity > item.limit + 0.001 ? `$${round(paid - expected)} más: le preguntamos antes de pagar.` : `$${round(paid - expected)} más, dentro del 10%.`;
}

const OPEN: CourierStop["status"][] = ["pendiente", "aceptado"];

/** The stop to work on now: the first in route order still open. */
export function currentStop(request: CourierRequest): CourierStop | null {
  return [...request.stops].sort((a, b) => a.position - b.position).find((stop) => OPEN.includes(stop.status)) ?? null;
}

/** Cash the shift needs for the stops paid in cash. */
export function cashNeeded(request: CourierRequest): number {
  return round(request.stops.filter((stop) => stop.payMethod === "efectivo" && OPEN.includes(stop.status)).reduce((sum, stop) => sum + stop.estimate, 0));
}

export function mapsLink(point: { lat: number; lng: number }): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${point.lat},${point.lng}`;
}

/** The first folio of the courier's rolls not used yet: what the next bag should carry. */
export function nextSealFolio(rolls: Array<{ prefix: string; first: number; last: number }>, used: string[]): string | null {
  const taken = new Set(used);
  for (const roll of rolls) {
    for (let number = roll.first; number <= roll.last; number += 1) {
      const folio = `${roll.prefix}-${number}`;
      if (!taken.has(folio)) return folio;
    }
  }
  return null;
}

/** At the door a prepaid request settles in cash: the rest is collected, any extra is given back. Same as delivery_complete. */
export function doorMoney(request: Pick<CourierRequest, "total" | "prepaid">): { collect: number; giveBack: number } {
  const gap = Math.round((request.total - request.prepaid) * 100) / 100;
  return { collect: Math.max(gap, 0), giveBack: Math.max(-gap, 0) };
}
