import type { CheckoutValues } from "@/features/domicilio/interfaces/checkout";

const money = (value: string) => Number(value.replace(/[^\d.]/g, "")) || 0;

/** What the neighbor pays with in cash; null when they pay exact or not in cash. */
export function cashWithOf(values: Pick<CheckoutValues, "paymentMethod" | "cashChoice" | "cashOther">, total: number): number | null {
  if (values.paymentMethod !== "efectivo" || values.cashChoice === "exacto") return null;
  const amount = values.cashChoice === "otro" ? money(values.cashOther) : Number(values.cashChoice);
  return amount > total ? amount : null;
}

export function changeOf(cashWith: number | null, total: number): number {
  return cashWith === null ? 0 : Math.max(0, Math.round((cashWith - total) * 100) / 100);
}

/** «Otro» wins over the preset chips once typed. */
export function tipOf(values: Pick<CheckoutValues, "tip" | "tipOther">): number {
  return values.tipOther.trim() ? money(values.tipOther) : values.tip;
}

/** Cash presets worth offering: only bills that cover the total. */
export function cashPresetsFor(presets: readonly number[], total: number): number[] {
  return presets.filter((preset) => preset > total);
}
