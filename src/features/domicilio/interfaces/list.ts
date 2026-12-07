import type { ChosenSpec, SoldBy } from "@/features/domicilio/interfaces/productSale";

/** What the neighbor picked in the product sheet. */
export interface ListLineInput {
  tenantId: string;
  productId: string;
  quantity?: number;
  grams?: number | null;
  /** «$20 de tortilla». */
  money?: number | null;
  specs?: ChosenSpec[];
  note?: string | null;
}

export interface PricedLine {
  grams: number | null;
  money: number | null;
  /** Price of one line: the grams asked, the money said, or one piece. */
  unitPrice: number;
  specs: ChosenSpec[];
  note: string | null;
}

export interface ListLine {
  id: string;
  productId: string;
  name: string;
  imageUrl: string | null;
  soldBy: SoldBy;
  quantity: number;
  grams: number | null;
  money: number | null;
  specs: ChosenSpec[];
  note: string | null;
  total: number;
}

export interface ListBusiness {
  tenantId: string;
  cartId: string;
  name: string;
  siteSlug: string | null;
  logoUrl: string | null;
  color: string | null;
  lines: ListLine[];
  subtotal: number;
}

export interface NeighborList {
  businesses: ListBusiness[];
  count: number;
  total: number;
}
