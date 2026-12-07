import type { BusinessHours } from "@/features/configuracion/interfaces/businessHours";
import type { SaleSettings } from "@/features/domicilio/interfaces/business";

export interface OpenStatus {
  open: boolean;
  label: "Abierto" | "Cerrado";
  /** «hasta 21:00», «Abre mañana a las 7:00». */
  detail: string | null;
}

export interface WeekRow {
  label: string;
  text: string;
  today: boolean;
}

export interface ZoneRef {
  id: string;
  name: string;
  slug: string;
  municipio: string;
  municipioSlug: string;
  status: "armando" | "abierta" | "pausada";
  pauseMessage: string | null;
  maxListStops: number;
  center: { lat: number; lng: number };
  /** «De 5:00 a 23:00». */
  deliveryHours: string | null;
}

export interface NeighborBusiness {
  tenantId: string;
  name: string;
  siteSlug: string;
  logoUrl: string | null;
  color: string | null;
  giro: string;
  giroLabel: string;
  coverUrl: string | null;
  addressText: string;
  reference: string | null;
  lat: number;
  lng: number;
  prepMinutes: number;
  status: OpenStatus;
  since: string;
}

export interface StoreProduct {
  id: string;
  tenantId: string;
  name: string;
  description: string | null;
  price: number;
  imageUrl: string | null;
  subcatalogId: string | null;
  sale: SaleSettings;
}

export interface PopularProduct extends StoreProduct {
  businessName: string;
  businessLogoUrl: string | null;
  businessColor: string | null;
  siteSlug: string;
}

export interface GiroTile {
  key: string;
  slug: string;
  label: string;
  imageUrl: string | null;
  count: number;
}

export interface ZonePage {
  zone: ZoneRef;
  businesses: NeighborBusiness[];
  popular: PopularProduct[];
  giros: GiroTile[];
}

export interface StorePage {
  business: NeighborBusiness;
  zone: ZoneRef;
  products: StoreProduct[];
  subcatalogs: Array<{ id: string; name: string }>;
  hours: BusinessHours | null;
  week: WeekRow[];
  photos: string[];
}

export interface ZoneSummary extends ZoneRef {
  businessCount: number;
}

export interface ZoneSearchResult {
  products: PopularProduct[];
  businesses: NeighborBusiness[];
}

/** «¿Falta tu negocio?». */
export interface MissingBusinessValues {
  name: string;
  giro: string;
  placeText: string;
  phone: string;
}

export interface MissingBusinessInput extends MissingBusinessValues {
  lat: number | null;
  lng: number | null;
}
