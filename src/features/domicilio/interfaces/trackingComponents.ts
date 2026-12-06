import type { TrackedCourier, TrackedRequest, RatingInput } from "@/features/domicilio/interfaces/tracking";

export interface TrackingSectionProps {
  request: TrackedRequest;
}

export type TrackingStepsProps = TrackingSectionProps;

export interface CourierCardProps {
  courier: Omit<TrackedCourier, "phone">;
  /** Replaces «Va en moto». */
  detail?: string;
  /** Only the neighbor sees it; the business never does. */
  phone?: string | null;
}

export interface PriceQuestionProps extends TrackingSectionProps {
  onAnswer: (itemId: string, accepts: boolean) => Promise<boolean>;
  busy: string | null;
}

export interface RatingCardProps extends TrackingSectionProps {
  rating: RatingInput;
  onChange: (rating: RatingInput) => void;
}

export interface CancelSheetProps extends TrackingSectionProps {
  isOpen: boolean;
  onClose: () => void;
  token: string;
  onDone: (result: { called: boolean }) => void;
}

export interface PaymentPanelProps extends TrackingSectionProps {
  proof: File | null;
  onProof: (file: File | null) => void;
}

export interface TrackingViewProps {
  token: string;
}
