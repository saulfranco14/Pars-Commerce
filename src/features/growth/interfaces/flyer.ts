/** The three things a flyer asks before showing the business its store. */
export interface FlyerFormValues {
  businessName: string;
  giro: string;
  phone: string;
}

export interface FlyerStartInput extends FlyerFormValues {
  /** Who handed the flyer out, from the QR; empty when someone typed the short link. */
  code?: string | null;
}

export interface FlyerStartResult {
  /** Relative, so QA and production each stay on their own host. */
  path: string;
}

export interface FlyerStartViewProps {
  code: string | null;
}
