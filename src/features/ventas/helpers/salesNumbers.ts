import { addDays } from "@/features/ventas/helpers/commercialCalendar";
import { buildWeekReport } from "@/features/ventas/helpers/weekReport";

import type { HourDrop, ProductMove, SalesNumbers, SoldOutProduct } from "@/features/ventas/interfaces/weekReport";

export interface PaidOrderRow {
  id: string;
  total: number;
  /** Mexico City date and hour of the sale. */
  date: string;
  hour: number;
}

export interface ItemRow {
  orderId: string;
  productId: string;
  quantity: number;
}

export interface ZeroStockRow {
  productId: string;
  date: string;
}

export interface SalesInput {
  orders: PaidOrderRow[];
  items: ItemRow[];
  productNames: Record<string, string>;
  zeroStock: ZeroStockRow[];
  unpaid: { count: number; total: number };
  /** Last day of the week being reported. */
  end: string;
  /** The day still selling (today on a refresh), or null when the week is closed. */
  openDay: string | null;
  context: { giroLabel: string; place: string | null };
}

const WINDOW = 2;
const MIN_PRODUCT_UNITS = 3;
/** A two-hour window has to lose at least this many sales to be worth naming. */
const MIN_HOUR_DROP = 3;

export interface StockMovementRow {
  productId: string;
  /** Signed change: a sale is negative, a delivery positive. */
  delta: number;
  /** Mexico City date. */
  date: string;
  at: string;
}

/**
 * First day in [from, to] each tracked product reached zero, rebuilt backwards from today's stock:
 * the stock right after a movement is today's minus every later change.
 */
export function stockOutDates(current: Record<string, number>, movements: StockMovementRow[], from: string, to: string): ZeroStockRow[] {
  const byProduct = new Map<string, StockMovementRow[]>();
  for (const movement of movements) byProduct.set(movement.productId, [...(byProduct.get(movement.productId) ?? []), movement]);
  const rows: ZeroStockRow[] = [];
  for (const [productId, list] of byProduct) {
    if (current[productId] == null) continue;
    const sorted = [...list].sort((a, b) => a.at.localeCompare(b.at));
    let after = current[productId];
    let first: string | null = null;
    for (let index = sorted.length - 1; index >= 0; index--) {
      const movement = sorted[index];
      if (after <= 0 && movement.delta < 0 && inRange(movement.date, from, to)) first = movement.date;
      after -= movement.delta;
    }
    if (first) rows.push({ productId, date: first });
  }
  return rows;
}

function inRange(date: string, from: string, to: string): boolean {
  return date >= from && date <= to;
}

function hourCounts(orders: PaidOrderRow[]): number[] {
  const counts = Array.from({ length: 24 }, () => 0);
  for (const order of orders) counts[order.hour] += 1;
  return counts;
}

function windowSum(counts: number[], start: number): number {
  return counts.slice(start, start + WINDOW).reduce((sum, value) => sum + value, 0);
}

function bestHours(counts: number[]): { fromHour: number; toHour: number } | null {
  let best = -1, at = 0;
  for (let start = 0; start <= 24 - WINDOW; start++) {
    const sum = windowSum(counts, start);
    if (sum > best) { best = sum; at = start; }
  }
  return best > 0 ? { fromHour: at, toHour: at + WINDOW } : null;
}

function hourDrop(current: number[], previous: number[]): HourDrop | null {
  let drop: HourDrop | null = null;
  for (let start = 0; start <= 24 - WINDOW; start++) {
    const now = windowSum(current, start), before = windowSum(previous, start);
    if (before - now >= MIN_HOUR_DROP && (!drop || before - now > drop.previousOrders - drop.orders)) {
      drop = { fromHour: start, toHour: start + WINDOW, orders: now, previousOrders: before };
    }
  }
  return drop;
}

function units(items: ItemRow[], orderIds: Set<string>): Map<string, number> {
  const totals = new Map<string, number>();
  for (const item of items) if (orderIds.has(item.orderId)) totals.set(item.productId, (totals.get(item.productId) ?? 0) + item.quantity);
  return totals;
}

/** Last 7 days against the 7 before: money, sales, ticket, hours, products, stock-outs and unpaid orders. */
export function buildSalesNumbers(input: SalesInput): SalesNumbers {
  const from = addDays(input.end, -6), previousFrom = addDays(input.end, -13), previousTo = addDays(input.end, -7);
  const totals: Record<string, number> = {};
  for (const order of input.orders) totals[order.date] = (totals[order.date] ?? 0) + order.total;
  const week = buildWeekReport(totals, input.end, input.context, input.openDay);

  const current = input.orders.filter((order) => inRange(order.date, from, input.end));
  const previous = input.orders.filter((order) => inRange(order.date, previousFrom, previousTo));
  const currentUnits = units(input.items, new Set(current.map((order) => order.id)));
  const previousUnits = units(input.items, new Set(previous.map((order) => order.id)));

  const products: ProductMove[] = [...new Set([...currentUnits.keys(), ...previousUnits.keys()])]
    .map((productId) => ({ productId, name: input.productNames[productId] ?? "Producto", units: currentUnits.get(productId) ?? 0, previousUnits: previousUnits.get(productId) ?? 0 }))
    .filter((move) => Math.max(move.units, move.previousUnits) >= MIN_PRODUCT_UNITS && move.units !== move.previousUnits)
    .sort((a, b) => Math.abs(b.units - b.previousUnits) - Math.abs(a.units - a.previousUnits))
    .slice(0, 6);

  const firstZero = new Map<string, string>();
  for (const row of [...input.zeroStock].sort((a, b) => a.date.localeCompare(b.date))) {
    if (inRange(row.date, from, input.end) && !firstZero.has(row.productId)) firstZero.set(row.productId, row.date);
  }
  const soldOut: SoldOutProduct[] = [...firstZero]
    .map(([productId, date]) => ({ productId, name: input.productNames[productId] ?? "Producto", date, units: currentUnits.get(productId) ?? 0, previousUnits: previousUnits.get(productId) ?? 0 }))
    .sort((a, b) => b.previousUnits - a.previousUnits)
    .slice(0, 4);

  const bestDay = week.days.slice(7).reduce<{ date: string; total: number } | null>((best, day) => (day.total > (best?.total ?? 0) ? { date: day.date, total: day.total } : best), null);
  const recordedDays = new Set(current.map((order) => order.date)).size;

  return {
    ...week,
    orders: current.length,
    previousOrders: previous.length,
    ticket: current.length ? Math.round(week.total / current.length) : null,
    previousTicket: previous.length ? Math.round(week.previousTotal / previous.length) : null,
    bestDay,
    bestHours: bestHours(hourCounts(current)),
    hourDrop: hourDrop(hourCounts(current), hourCounts(previous)),
    recordedDays,
    elapsedDays: 7,
    products,
    soldOut,
    unpaid: input.unpaid,
  };
}
