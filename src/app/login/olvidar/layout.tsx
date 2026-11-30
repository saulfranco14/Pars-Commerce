import type { Metadata } from "next";

import {
  PRIVATE_PAGE_METADATA,
  PassThroughLayout,
} from "@/lib/seo/privatePage";

export const metadata: Metadata = {
  ...PRIVATE_PAGE_METADATA,
  title: "Recupera tu contraseña",
  alternates: { canonical: "/login/olvidar" },
};
export default PassThroughLayout;
