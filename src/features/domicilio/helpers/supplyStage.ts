import type { SupplyView } from "@/features/domicilio/interfaces/supply";

export type SupplyStage = "preguntar" | "preparar" | "listo" | "llego" | "cobrado" | "pagado" | "sin_producto" | "cancelado";

/** N01–N09: which screen the business sees, from what already happened. */
export function supplyStage(view: SupplyView): SupplyStage {
  if (view.status === "cancelado" || view.requestStatus === "cancelado") return "cancelado";
  if (view.status === "sin_producto") return "sin_producto";
  if (view.businessPaidAt) return "pagado";
  if (view.status === "comprado") return "cobrado";
  if (view.arrivedAt) return "llego";
  if (view.readyAt) return "listo";
  if (view.status === "aceptado") return "preparar";
  return "preguntar";
}
