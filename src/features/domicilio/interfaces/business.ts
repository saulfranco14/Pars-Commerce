import type { BusinessHours } from "@/features/configuracion/interfaces/businessHours";
import type { ProductSale } from "@/features/domicilio/interfaces/productSale";
import type { BusinessLevel } from "@/features/domicilio/interfaces/request";
import type { ZoneReadiness } from "@/features/domicilio/interfaces/zone";

export type BusinessStatus = "borrador" | "publicado" | "pausado" | "baja";
export type BusinessPayMethod = "efectivo" | "transferencia";
export type SaleSettings = Omit<ProductSale, "product_id" | "tenant_id">;

/** Step 1 of the visit: who it is and where it stands. */
export interface NewBusinessValues {
  name: string;
  giro: string;
  contactName: string;
  contactPhone: string;
  addressText: string;
  reference: string;
}

export interface NewBusinessInput extends NewBusinessValues {
  lat: number;
  lng: number;
  /** «¿Falta tu negocio?» request the visit answers. */
  requestId?: string | null;
}

/** Step 2: how it hears about a request and when it opens. */
export interface BusinessHowValues {
  level: BusinessLevel;
  payMethod: BusinessPayMethod;
  prepMinutes: number;
  servedHot: boolean;
  days: number[];
  opens: string;
  closes: string;
}

export interface BusinessHowInput extends Omit<BusinessHowValues, "days" | "opens" | "closes"> {
  hours: BusinessHours;
}

export interface BusinessProductValues {
  name: string;
  price: number;
  isPublic: boolean;
  sale: SaleSettings;
}

export interface ProductFormValues extends BusinessProductValues {
  imageUrl: string | null;
}

export interface BusinessProduct extends BusinessProductValues {
  id: string;
  imageUrl: string | null;
}

export interface PermissionInput {
  signedBy: string;
  /** PNG of the signature as a data URL. */
  signature: string;
}

export interface DeliveryBusinessRow {
  tenant_id: string;
  zone_id: string;
  giro: string;
  level: BusinessLevel;
  status: BusinessStatus;
  paused_until: string | null;
  lat: number;
  lng: number;
  address_text: string;
  reference: string | null;
  contact_name: string | null;
  contact_phone: string | null;
  prep_minutes: number;
  served_hot: boolean;
  pay_method: BusinessPayMethod;
  permission_signed_by: string | null;
  permission_signed_at: string | null;
}

export interface BusinessDetail extends DeliveryBusinessRow {
  name: string;
  slug: string;
  siteSlug: string | null;
  zoneName: string;
  hours: BusinessHours | null;
  productCount: number;
  /** Neighbors who asked for it through «¿Falta tu negocio?». */
  askedBy: number;
  missing: MissingItem[];
}

export interface MissingItem {
  key: "horario" | "productos" | "permiso";
  label: string;
  step: "como" | "productos" | "permiso";
}

export interface BusinessListItem {
  tenantId: string;
  name: string;
  giro: string;
  level: BusinessLevel;
  status: BusinessStatus;
  zoneId: string;
  productCount: number;
}

export interface ZoneBusinesses {
  zoneId: string;
  zoneName: string;
  readiness: ZoneReadiness;
  businesses: BusinessListItem[];
}

export interface StartedBusiness {
  tenantId: string;
  productCount: number;
}

export interface ZoneAtPoint {
  id: string;
  name: string;
  municipio: string;
}
