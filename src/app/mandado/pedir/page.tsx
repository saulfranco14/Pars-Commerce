import { CheckoutView } from "@/features/domicilio/components/pedir/CheckoutView";

import type { Metadata } from "next";

export const metadata: Metadata = { title: "Pedir" };

export default function PedirPage() {
  return <CheckoutView />;
}
