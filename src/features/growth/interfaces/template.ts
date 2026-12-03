export type TemplateChannel = "whatsapp" | "email";
import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { WhatsappStep } from "@/features/growth/interfaces/whatsapp";

export type TemplateStep = WhatsappStep | "d0" | "d3" | "d7";
export type TemplateVariant = "A" | "B" | "C";
export type TemplateStatus = "active" | "paused" | "archived";

export interface GrowthTemplate {
  id: string;
  channel: TemplateChannel;
  giro: string | null;
  step: TemplateStep;
  variant: TemplateVariant;
  version: number;
  subject: string | null;
  body: string;
  /** Page its link opens; null keeps the step's own (STEP_PAGE). */
  page: ParaPage | null;
  status: TemplateStatus;
  created_at: string;
}

export interface TemplateDraft {
  channel: TemplateChannel;
  giro: string | null;
  step: TemplateStep;
  variant: TemplateVariant;
  subject: string | null;
  body: string;
  page?: ParaPage | null;
}

export type TemplateVars = Record<string, string>;

export interface RenderedMessage {
  templateId: string | null;
  subject: string | null;
  body: string;
}

export interface TemplatePreview {
  subject: string | null;
  body: string;
  leadName: string;
}

export interface TemplatePagesCardProps {
  templates: GrowthTemplate[];
  busy: boolean;
  /** Every active variant of the message changes together. */
  onPage: (ids: string[], page: ParaPage) => void;
  onEdit: (step: TemplateStep) => void;
}

/** How a variant did as the first send of its step (growth_variant_stats). */
export interface VariantStats {
  variant: TemplateVariant;
  sent: number;
  opened: number;
  replied: number;
  claimed: number;
}
