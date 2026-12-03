import type { GrowthLead } from "@/features/growth/interfaces/lead";

/** `closed` comes from «No lo encontré»; the rest are the answers to «¿Cómo te fue?». */
export type VisitResult = "registered" | "thinking" | "flyer_left" | "absent" | "closed" | "not_interested";

export type VisitStep = "datos" | "ensenar" | "resultado";

export interface VisitFormValues {
  businessName: string;
  giro: string;
  phone: string;
}

export interface VisitShowResult {
  /** The prospect's page with their store already set up: the QR on the prospector's screen. */
  url: string;
}

export interface VisitResultInput {
  result: VisitResult;
}

export interface VisitViewProps {
  leadId: string;
}

export interface VisitDataStepProps {
  lead: GrowthLead;
  speakerName: string;
  routeLabel: string | null;
  onShown: (url: string) => void;
  onSkipToResult: () => void;
}

export interface VisitShowStepProps {
  businessName: string;
  url: string;
  onDone: () => void;
}

export interface VisitResultStepProps {
  businessName: string;
  busy: boolean;
  error: string | null;
  nextName: string | null;
  onSubmit: (result: VisitResult) => void;
}
