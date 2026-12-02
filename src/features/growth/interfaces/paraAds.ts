import type { AdContent, AdKind, LeadAdsSource } from "@/features/growth/interfaces/prospectAds";
import type { ParaSender } from "@/features/growth/interfaces/para";
import type { useParaAds } from "@/features/growth/hooks/useParaAds";

export interface ParaZoneTeaser {
  within500: number;
  /** «cafeterías», «tiendas»… */
  plural: string;
}

/** The store a flyer scan opens with: its link and the first products of its giro's starter catalog. */
export interface ParaStorePreview {
  slug: string;
  items: Array<{ name: string; price: number }>;
}

export interface ParaStoreCardProps {
  name: string;
  store: ParaStorePreview;
}

/** Everything the «Sus anuncios» page needs; the lead id never leaves the server. */
export interface ParaAdsPageData {
  kind: "ads";
  /** Drawn in the browser too, so typing changes the ad at once. */
  source: LeadAdsSource;
  /** The name to greet with, or null when DENUE has none worth printing. */
  displayName: string | null;
  giroLabel: string;
  zone: ParaZoneTeaser | null;
  sender: ParaSender | null;
  helpUrl: string | null;
  /** Only for a business that came from a flyer: its page leads with the store, the ads come as a gift. */
  store: ParaStorePreview | null;
  prefill: {
    businessName: string;
    /** 10 digits, or empty when the prospect has no phone. */
    phone: string;
    businessType: string;
    catalogKey: string | null;
  };
}

export interface ParaAdsViewProps {
  token: string;
  data: ParaAdsPageData;
}

/** Where the four ads ended up: Fotos through the iPhone share sheet, or the downloads folder. */
export type ParaSaved = "photos" | "downloads";

export type ParaAdsState = ReturnType<typeof useParaAds>;

export interface ParaAdTileProps {
  ad: AdContent;
  selected: boolean;
  onPick: () => void;
}

export interface ParaAdFieldsProps {
  page: ParaAdsState;
}

export interface ParaAdEditSheetProps {
  page: ParaAdsState;
  isOpen: boolean;
  onClose: () => void;
}

export interface ParaAdsActionsProps {
  page: ParaAdsState;
  /** The bottom bar on phones, or beside the title on a computer. */
  placement: "bar" | "header";
  onSave: () => void;
}

export interface ParaZoneCardProps {
  zone: ParaZoneTeaser;
  onOpen: () => void;
}

export interface ParaSignupValues {
  businessName: string;
  phone: string;
  email: string;
  password: string;
}

export type ParaAdsEvent = "ad_edited" | "ads_downloaded" | "ads_shared" | "zone_opened" | "signup_started";

/** The welcome card of a business that came from its gift ads. */
export interface ProspectWelcome {
  displayName: string | null;
  kinds: AdKind[];
  zone: ParaZoneTeaser | null;
}
