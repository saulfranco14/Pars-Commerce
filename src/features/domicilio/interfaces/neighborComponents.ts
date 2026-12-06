import type { NeighborBusiness, PopularProduct, StorePage, StoreProduct, ZonePage, ZoneRef, ZoneSearchResult, ZoneSummary } from "@/features/domicilio/interfaces/neighborhood";
import type { DeliveryGiro } from "@/features/domicilio/interfaces/productSale";
import type { SavedList } from "@/features/domicilio/interfaces/savedList";

export type PickMode = "peso" | "dinero";

/** A product with the business it belongs to, as the sheet needs it. */
export interface PickedProduct {
  product: StoreProduct;
  businessName: string;
}

export interface NeighborHeaderProps {
  /** «Entregar en Xochitenco»: the home of a zone. */
  zone?: ZoneRef;
  /** A detail page: back arrow and a centered title. */
  backHref?: string;
  /** A step inside a flow: the arrow goes back a step instead of leaving. */
  onBack?: () => void;
  title?: string;
  /** Hide the list button where the list is the subject (checkout, tracking). */
  hideList?: boolean;
  /** Takes the place of the list button, like «Ayuda» on a request. */
  action?: React.ReactNode;
  children?: React.ReactNode;
}

export interface NeighborPhotoProps {
  src: string;
  alt: string;
  sizes: string;
  className?: string;
  priority?: boolean;
}

export interface BusinessLogoProps {
  name: string;
  logoUrl: string | null;
  color: string | null;
  className?: string;
}

export interface LaunchBannerProps {
  imageUrl: string | null;
  maxStops: number;
}

export interface MissingBusinessCardProps {
  zoneId: string;
}

export interface GiroCirclesProps {
  zone: ZoneRef;
  giros: ZonePage["giros"];
  activeSlug?: string;
}

export interface ProductTileProps {
  product: PopularProduct;
  onPick: (picked: PickedProduct) => void;
}

export interface BusinessCardProps {
  business: NeighborBusiness;
}

export interface ProductRowProps {
  product: StoreProduct;
  onPick: (product: StoreProduct) => void;
}

export interface ProductSheetProps {
  picked: PickedProduct | null;
  onClose: () => void;
}

export interface ProductPickProps {
  picked: PickedProduct;
  onClose: () => void;
}

export interface ZoneHomeProps {
  page: ZonePage;
  /** The giro page shows only that giro, without the zone extras. */
  giro?: Pick<DeliveryGiro, "key" | "slug" | "plural">;
}

export interface ZoneSearchResultsProps {
  results: ZoneSearchResult | null;
  isLoading: boolean;
  error: string | null;
  query: string;
  zoneId: string;
  onPick: (picked: PickedProduct) => void;
}

export interface StoreViewProps {
  page: StorePage;
}

export interface StoreInfoProps {
  page: StorePage;
}

export interface StoreMapProps {
  lat: number;
  lng: number;
  label: string;
}

export interface MissingBusinessFormProps {
  zone: ZoneRef | null;
}

export interface ZoneDirectoryProps {
  zones: ZoneSummary[];
}

export interface SearchBoxProps {
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
}

export interface FavoriteChipProps {
  tenantId: string;
}

export interface SavedListsProps {
  lists: SavedList[];
  busy: string | null;
  onRepeat: (listId: string) => void;
}
