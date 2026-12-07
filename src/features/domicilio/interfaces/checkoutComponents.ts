import type { useCheckout } from "@/features/domicilio/hooks/useCheckout";
import type { SavedAddress } from "@/features/domicilio/interfaces/checkout";
import type { GeoPoint } from "@/features/growth/interfaces/leadPlace";

export interface AddressSheetProps {
  isOpen: boolean;
  onClose: () => void;
  center: GeoPoint | null;
  recipient: { name: string; phone: string };
  onSaved: (saved: SavedAddress) => void;
}

/** Every step of «Pedir» reads and writes the same form. */
export interface CheckoutStepProps {
  checkout: ReturnType<typeof useCheckout>;
}
