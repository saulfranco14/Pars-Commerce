import type { Metadata } from "next";

import { PassThroughLayout } from "@/lib/seo/privatePage";

export const metadata: Metadata = {
  title: "Iniciar sesión",
  description:
    "Entra a tu cuenta de Tlaco para ver tus pedidos, cobros y ventas.",
  alternates: { canonical: "/login" },
};
export default PassThroughLayout;
