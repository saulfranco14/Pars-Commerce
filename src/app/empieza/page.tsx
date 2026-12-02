import type { Metadata } from "next";

import { FlyerStartView } from "@/features/growth/components/flyer/FlyerStartView";

import { parseFlyerCode } from "@/features/growth/helpers/flyer";
import { PRIVATE_PAGE_METADATA } from "@/lib/seo/privatePage";

export const metadata: Metadata = {
  ...PRIVATE_PAGE_METADATA,
  title: "Su tienda, lista en un minuto · Tlaco",
  description: "Escriba el nombre de su negocio y vea su tienda en línea armada, con 4 anuncios de regalo.",
};

type EmpiezaProps = { searchParams: Promise<{ v?: string }> };

/** The flyer's QR and short link land here; `?v=` credits whoever handed the flyer out. */
export default async function EmpiezaPage({ searchParams }: EmpiezaProps) {
  const { v } = await searchParams;
  return <FlyerStartView code={parseFlyerCode(v)} />;
}
