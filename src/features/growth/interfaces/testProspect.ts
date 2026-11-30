export interface TestProspect {
  url: string;
  businessName: string;
}

export interface TestProspectSheetProps {
  isOpen: boolean;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onSubmit: (giro: string) => void;
}
