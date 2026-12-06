import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

export interface ChoiceCardProps {
  icon: LucideIcon;
  title: string;
  description: string;
  selected: boolean;
  onSelect: () => void;
}

export interface ToggleRowProps {
  title: string;
  description?: ReactNode;
  checked: boolean;
  onChange: (checked: boolean) => void;
}

export interface StepBarProps {
  step: number;
  of: number;
}

export interface StickyFooterProps {
  /** A label and an amount shown above the actions, like «Total con envío $246». */
  summary?: { label: string; amount: number } | null;
  children: ReactNode;
}

export interface PhotoInputProps {
  title: string;
  hint?: string;
  /** «user» opens the front camera (selfie); «environment» the back one; left out, the gallery too. */
  capture?: "user" | "environment";
  file: File | null;
  onChange: (file: File | null) => void;
}
