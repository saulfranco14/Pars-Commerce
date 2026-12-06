import type { useCouriersAdmin } from "@/features/domicilio/hooks/useCouriersAdmin";
import type { useDispatch } from "@/features/domicilio/hooks/useDispatch";

export interface DispatchSheetProps {
  dispatch: ReturnType<typeof useDispatch>;
}

export interface CouriersAdminProps {
  admin: ReturnType<typeof useCouriersAdmin>;
}
