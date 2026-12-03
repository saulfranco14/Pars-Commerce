import type { useReviewedDocuments } from "@/features/legal/hooks/useReviewedDocuments";

export interface LegalDocumentVersion {
  id: string;
  title: string;
  version: string;
  content: string;
}

export interface LegalAgreementStepProps {
  titleId: string;
  tenantId: string;
  /** Null while they load. */
  documents: LegalDocumentVersion[] | null;
  review: ReturnType<typeof useReviewedDocuments>;
  declaration: string;
  accepted: boolean;
  onAcceptedChange: (accepted: boolean) => void;
}
