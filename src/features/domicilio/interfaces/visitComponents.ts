import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import type { BusinessDetail, BusinessProduct, ProductFormValues, ZoneAtPoint } from "@/features/domicilio/interfaces/business";

export type VisitStep = "como" | "productos" | "permiso" | "listo";

export interface ZoneLineProps {
  point: boolean;
  loading: boolean;
  zone: ZoneAtPoint | null | undefined;
  denied: boolean;
}

export interface VisitHeaderProps {
  step: number;
  title: string;
  backHref: string;
}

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

export interface VisitStepProps {
  business: BusinessDetail;
  onSaved: (next: BusinessDetail) => void;
}

export interface VisitProductsProps {
  business: BusinessDetail;
  products: BusinessProduct[];
  onSave: (productId: string | null, values: ProductFormValues) => Promise<unknown>;
}

export interface ProductSaleSheetProps {
  tenantId: string;
  product: BusinessProduct | null;
  isOpen: boolean;
  onClose: () => void;
  onSave: (productId: string | null, values: ProductFormValues) => Promise<unknown>;
}

export interface SpecGroupEditorProps {
  label: string;
  choices: string[];
  multiple: boolean;
  onAddChoice: (choice: string) => void;
  onRemoveChoice: (choice: string) => void;
  onToggleMultiple: () => void;
  onRemove: () => void;
}

export interface VisitDoneProps {
  business: BusinessDetail;
}

export interface BusinessOverviewProps {
  business: BusinessDetail;
  onStatus: (status: "publicado" | "pausado" | "baja") => Promise<void>;
}

export interface BusinessVisitViewProps {
  tenantId: string;
}
