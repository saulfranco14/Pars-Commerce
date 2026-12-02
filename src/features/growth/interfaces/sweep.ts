import type { GrowthLead } from "@/features/growth/interfaces/lead";
import type { SentWhatsapp } from "@/features/growth/interfaces/whatsapp";
import type { WhatsappPace, WhatsappPaceInput } from "@/features/growth/interfaces/whatsappPace";

/** Same kinds as growth_reserve_batch, so Telegram /lote and the sweep share reservations. */
export type SweepKind = "whatsapp" | "seguimiento";

export type SweepOutcome = "whatsapp_sent" | "no_whatsapp" | "wrong_number";

export type SweepLead = Pick<
  GrowthLead,
  "id" | "business_name" | "giro" | "municipio" | "colonia" | "address" | "phone_e164" | "lat" | "lng" | "stage" | "whatsapp_attempts" | "last_whatsapp_at"
>;

export interface SweepFilters {
  kind: SweepKind;
  municipio?: string;
  giro?: string;
}

export interface SweepToday {
  sent: number;
  noWhatsapp: number;
  wrongNumber: number;
}

export interface SweepBatch {
  queue: SweepLead[];
  remaining: number;
  today: SweepToday;
  pace: WhatsappPaceInput;
}

export interface SweepLastAction {
  lead: SweepLead;
  label: string;
}

/** The last WhatsApp marked as sent, kept so a wrong guess can be corrected after coming back. */
export interface LastSent {
  leadId: string;
  name: string;
  /** The message promised gift ads, so the banner offers to share them. */
  withAds?: boolean;
}

export interface SweepCardProps {
  lead: SweepLead;
  next: SweepLead | null;
  /** Tapping «Enviar por WhatsApp» counts as sent (it almost always is) and moves on. */
  onSend: (sent?: SentWhatsapp, withAds?: boolean) => void;
  onSkip: () => void;
  onPhoneChanged: (lead: SweepLead) => void;
  /** Sending waits for the gap between messages and stops at a cap or a pause. */
  pace: WhatsappPace;
}

export interface SweepAsideProps {
  /** The next cards set aside, so the person sees what comes after this one. */
  upcoming: SweepLead[];
  /** Phones get one line above the card; wide screens the full column beside it. */
  variant: "banner" | "column";
}
