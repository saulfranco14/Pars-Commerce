import type { WHATSAPP_PAUSE_OPTIONS } from "@/features/growth/constants/whatsappPace";

/** What the server knows; the pace itself is computed on both sides so the countdown runs without asking again. */
export interface WhatsappPaceInput {
  dailyGoal: number;
  pausedUntil: string | null;
  pausedAt: string | null;
  sentToday: number;
  /** Sends in the last hour, newest first. */
  recent: string[];
}

export type WhatsappBlock = "pause" | "day" | "hour";

export interface WhatsappPace {
  dailyCap: number;
  sentToday: number;
  hourCap: number;
  sentLastHour: number;
  /** Why nothing can be sent now; null while sending is allowed (maybe after `waitUntil`). */
  blocked: WhatsappBlock | null;
  /** When sending opens again: end of the pause, of the hourly window or of the wait between sends. */
  waitUntil: Date | null;
  /** The daily cap is lowered because a long pause just ended. */
  returning: boolean;
}

export type WhatsappPauseChoice = (typeof WHATSAPP_PAUSE_OPTIONS)[number]["value"];

export interface WhatsappPauseState {
  pausedUntil: string | null;
}

export interface WhatsappPauseSheetProps {
  isOpen: boolean;
  pace: WhatsappPace | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  /** Resolves true when the pause was saved; `null` resumes. */
  onPick: (choice: WhatsappPauseChoice | null) => Promise<boolean>;
}

export interface WhatsappPaceBarProps {
  pace: WhatsappPace | null;
  onPause: () => void;
}
