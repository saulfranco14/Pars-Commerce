export type SoldBy = "pieza" | "kilo" | "litro" | "paquete";

/** A question the neighbor answers about a product: «Corte», «Piel». */
export interface SpecGroup {
  label: string;
  choices: string[];
  multiple: boolean;
}

export interface ChosenSpec {
  label: string;
  choice: string;
}

export interface SalePreset {
  gramOptions?: number[];
  byMoney?: boolean;
  weightG?: number;
  specs?: SpecGroup[];
}

export interface DeliveryGiro {
  key: string;
  /** Path segment of its public page: «pollerias». */
  slug: string;
  /** «Pollerías a domicilio en Xochitenco». */
  plural: string;
  label: string;
  businessType: string;
  catalogKey: string | null;
  servedHot: boolean;
}

/** Row of delivery_product_details. */
export interface ProductSale {
  product_id: string;
  tenant_id: string;
  sold_by: SoldBy;
  gram_options: number[];
  by_money: boolean;
  weight_g: number | null;
  specs: SpecGroup[];
  allow_note: boolean;
}
