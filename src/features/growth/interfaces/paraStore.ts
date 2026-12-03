/** What the owner or the team chose for the sample store. */
export interface StorePrefs {
  color?: string;
  /** False: no giro photo fits this business, so it goes with its color. */
  photos?: boolean;
}

export interface StoreColor {
  value: string;
  label: string;
}

/** What a giro's sample store sells and how its example order reads. */
export interface GiroStore {
  color: string;
  /** The starter catalog item the star product stands for; null when the catalog has none and it is added. */
  starItem: string | null;
  /** Starter catalog items listed under the star product. */
  items: string[];
  /** Appointments instead of pickups. */
  services?: boolean;
  /** What the example customer writes on the order. */
  note?: string;
}

export interface StoreItem {
  name: string;
  price: number;
}

/** The store as the prospect sees it before saving it. */
export interface ParaStoreData {
  name: string;
  place: string;
  color: string;
  colors: StoreColor[];
  /** Photo of a shop like theirs; null uses the color alone. */
  heroUrl: string | null;
  /** Photo of the star product; null asks what they sell the most. */
  photoUrl: string | null;
  star: StoreItem;
  /** Whether the star product is still the giro's example. */
  starIsExample: boolean;
  items: StoreItem[];
  services: boolean;
  note: string | null;
}

export interface GiroPhotoProps {
  src: string;
  alt: string;
  subject?: "shop" | "product";
  priority?: boolean;
  sizes?: string;
  className?: string;
}

export interface OrderLine {
  name: string;
  quantity: number;
  total: number;
}

export interface StoreOrder {
  lines: OrderLine[];
  total: number;
}
