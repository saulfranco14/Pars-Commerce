export interface SavedListBusiness {
  tenantId: string;
  name: string;
  logoUrl: string | null;
  color: string | null;
}

/** V21: a list the neighbor kept after a delivery. */
export interface SavedList {
  id: string;
  name: string;
  summary: string;
  businesses: SavedListBusiness[];
  products: number;
  /** Products still for sale today. */
  available: number;
  total: number;
  /** «El huevo subió de $48 a $50.» */
  changes: string[];
}

/** What the zone home adds for this device: its businesses and its lists. */
export interface NeighborExtras {
  favorites: string[];
  lists: SavedList[];
  activeToken: string | null;
}
