import { CalendarDays, Percent, Wallet } from "lucide-react";

import type { FieldSchema } from "@/lib/forms/fieldSchema";

/** «Gastos del mes»: enough to know what the business must sell a day not to lose. */
export const expensesFields: FieldSchema[] = [
  {
    name: "monthlyFixed",
    label: "Gastos fijos del mes",
    type: "number",
    icon: Wallet,
    placeholder: "Ej. 13000",
    hint: "Renta, luz, agua, gas, sueldos, internet y lo que paga cada mes aunque no venda.",
    required: true,
    yupNumber: (base) => base.min(0, "No puede ser negativo").max(10_000_000, "Revise la cantidad"),
  },
  {
    name: "costPercent",
    label: "De cada $100 que vende, ¿cuánto se va en el producto?",
    type: "number",
    icon: Percent,
    placeholder: "Ej. 60",
    hint: "Ingredientes, mercancía o material. Si no lo sabe, 50 es un buen punto de partida.",
    required: true,
    yupNumber: (base) => base.min(0, "Mínimo 0").max(95, "Máximo 95"),
  },
  {
    name: "openDays",
    label: "Días que abre al mes",
    type: "number",
    icon: CalendarDays,
    placeholder: "Ej. 26",
    required: true,
    yupNumber: (base) => base.integer("Solo días completos").min(1, "Mínimo 1").max(31, "Máximo 31"),
  },
];

export interface ExpensesFormValues {
  monthlyFixed: number;
  costPercent: number;
  openDays: number;
}
