import type { Metadata } from "next";

import { PassThroughLayout } from "@/lib/seo/privatePage";

export const metadata: Metadata = {
  title: "Crea tu cuenta gratis",
  description:
    "Abre la cuenta de tu negocio en Tlaco: catálogo, pedidos con QR, tienda en línea y cobros en un solo lugar. Sin costo para empezar.",
  alternates: { canonical: "/registro" },
};
export default PassThroughLayout;
