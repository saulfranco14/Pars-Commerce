import type { AdContent, AdKind, LeadAdsSource } from "@/features/growth/interfaces/prospectAds";
import type { ParaSender } from "@/features/growth/interfaces/para";
import type { ParaStoreData } from "@/features/growth/interfaces/paraStore";
import type { useParaAds } from "@/features/growth/hooks/useParaAds";

export interface ParaZoneTeaser {
  within500: number;
  /** «cafeterías», «tiendas»… */
  plural: string;
}

/** What the four pages of a prospect share; the lead id never leaves the server. */
export interface ParaProspectData {
  kind: "ads";
  /** Drawn in the browser too, so typing changes the ad at once. */
  source: LeadAdsSource;
  /** The name to greet with, or null when DENUE has none worth printing. */
  displayName: string | null;
  giroLabel: string;
  zone: ParaZoneTeaser | null;
  sender: ParaSender | null;
  helpUrl: string | null;
  store: ParaStoreData;
  /** Whether the team visits its municipio. */
  visits: boolean;
  /** It already saved its store: the pages stop offering it. */
  registered: boolean;
  prefill: {
    businessName: string;
    /** 10 digits, or empty when the prospect has no phone. */
    phone: string;
    businessType: string;
    catalogKey: string | null;
  };
}

export interface ParaNoticeProps {
  title: string;
  text: string;
  action: { href: string; label: string };
  helpUrl: string | null;
}

export interface ParaViewProps {
  token: string;
  data: ParaProspectData;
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
}

export interface ParaAdsDoneProps {
  page: ParaAdsState;
  token: string;
  data: ParaProspectData;
  onBack: () => void;
}

export interface ParaZoneCardProps {
  zone: ParaZoneTeaser;
  href: string;
  onOpen: () => void;
}

/** The business right after saving its store. */
export interface SavedStore {
  tenantId: string;
  slug: string;
  name: string;
  /** tlaco.app/sitio/… without the protocol. */
  storeUrl: string;
}

export interface ParaSavedViewProps {
  saved: SavedStore;
  data: ParaProspectData;
}

export interface ParaSignupValues {
  businessName: string;
  phone: string;
  email: string;
  password: string;
}


/** The welcome card of a business that came from its gift ads. */
export interface ProspectWelcome {
  displayName: string | null;
  kinds: AdKind[];
  zone: ParaZoneTeaser | null;
}
