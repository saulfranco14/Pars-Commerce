export interface OpeningColors {
  /** Fills the screen: the store's own color. */
  color: string;
  /** Text on top of it. */
  ink: string;
}

export interface ShopSign {
  lines: string[];
  size: number;
}

export interface ShopFrontProps {
  name: string;
  color: string;
  /** With its inauguration ribbon, or already lit with the open sign. */
  open?: boolean;
  className?: string;
}

export interface PlanWelcomeSheetProps {
  isOpen: boolean;
  enterHref: string;
  onClose: () => void;
}

export interface StoreOpenScreenProps {
  name: string;
  themeColor: string | null;
  sitePath: string;
  enterHref: string;
  /** Shows what the Free plan includes before going in. */
  showPlan: boolean;
}

export interface LegalCongratsProps {
  titleId: string;
  name: string;
  themeColor: string | null;
  /** Where the signed agreement can be read again. */
  agreementHref: string | null;
  /** Continuing opens the orders right away. */
  opensOrders: boolean;
  onContinue: () => void;
}
