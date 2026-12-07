import type { useCouriersAdmin } from "@/features/domicilio/hooks/useCouriersAdmin";
import type { useCutsAdmin } from "@/features/domicilio/hooks/useCutsAdmin";
import type { useDispatch } from "@/features/domicilio/hooks/useDispatch";
import type { usePaymentsAdmin } from "@/features/domicilio/hooks/usePaymentsAdmin";
import type { useZoneSettings } from "@/features/domicilio/hooks/useZoneSettings";
import type { useNewZone } from "@/features/domicilio/hooks/useNewZone";

export interface NewZoneProps {
  zone: ReturnType<typeof useNewZone>;
}

export interface DispatchSheetProps {
  dispatch: ReturnType<typeof useDispatch>;
}

export interface CouriersAdminProps {
  admin: ReturnType<typeof useCouriersAdmin>;
}

export interface PaymentsAdminProps {
  admin: ReturnType<typeof usePaymentsAdmin>;
}

export interface CutsAdminProps {
  admin: ReturnType<typeof useCutsAdmin>;
}

export interface ZoneSettingsProps {
  admin: ReturnType<typeof useZoneSettings>;
}
