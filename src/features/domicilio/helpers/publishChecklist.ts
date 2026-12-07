import type { BusinessHours } from "@/features/configuracion/interfaces/businessHours";
import type { MissingItem } from "@/features/domicilio/interfaces/business";

/** Products that make a business page look complete; fewer still publishes. */
export const SUGGESTED_PRODUCTS = 10;

/** What still blocks publishing, in the order the visit fills it. Permission is the last step and publishes. */
export function publishMissing(input: { hours: BusinessHours | null; productCount: number; permissionSigned: boolean }): MissingItem[] {
  const missing: MissingItem[] = [];
  if (!input.hours) missing.push({ key: "horario", label: "Horario", step: "como" });
  if (input.productCount === 0) missing.push({ key: "productos", label: "Al menos un producto con precio", step: "productos" });
  if (!input.permissionSigned) missing.push({ key: "permiso", label: "Permiso firmado", step: "permiso" });
  return missing;
}

/** Everything but the signature, which is what the permission step adds. */
export const blockingBeforePermission = (missing: MissingItem[]) => missing.filter((item) => item.key !== "permiso");
