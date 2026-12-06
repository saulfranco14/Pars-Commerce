import { notFound } from "next/navigation";

import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { PRIVATE_PAGE_METADATA } from "@/lib/seo/privatePage";

import type { Metadata } from "next";

export const metadata: Metadata = { ...PRIVATE_PAGE_METADATA, title: "Pedido de Tlaco" };

export default function SurtirLayout({ children }: { children: React.ReactNode }) {
  if (!isDeliveryEnabled()) notFound();
  return <div className="min-h-dvh bg-background">{children}</div>;
}
