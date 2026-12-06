import type { useCourier } from "@/features/domicilio/hooks/useCourier";
import type { CourierRequest, CourierStop } from "@/features/domicilio/interfaces/courier";

export interface CourierJoinViewProps {
  zones: Array<{ id: string; name: string; municipio: string }>;
}

export interface CourierScreenProps {
  courier: ReturnType<typeof useCourier>;
}

export type ShiftStartProps = CourierScreenProps;

export interface CloseShiftSheetProps extends CourierScreenProps {
  isOpen: boolean;
  onClose: () => void;
}

export interface CourierRequestProps extends CourierScreenProps {
  request: CourierRequest;
}

export interface CourierStopProps extends CourierRequestProps {
  stop: CourierStop;
}
