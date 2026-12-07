import { notFound } from "next/navigation";

import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";

export default function DomicilioLayout({ children }: { children: React.ReactNode }) {
  if (!isDeliveryEnabled()) notFound();
  return <div className="min-h-dvh bg-background">{children}</div>;
}
