import { MissingBusinessForm } from "@/features/domicilio/components/vecino/MissingBusinessForm";

import { MISSING_PATH } from "@/features/domicilio/constants/routes";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { getZoneById } from "@/features/domicilio/services/neighborhoodService";

export const metadata = neighborMetadata({
  title: "¿Falta tu negocio?",
  description: "Dinos a quién le compras y lo vamos a visitar para que puedas pedirle a domicilio.",
  path: MISSING_PATH,
  index: false,
});

interface PageProps {
  searchParams: Promise<{ zona?: string }>;
}

export default async function MissingBusinessPage({ searchParams }: PageProps) {
  const { zona } = await searchParams;
  const zone = zona ? await getZoneById(zona) : null;
  return <MissingBusinessForm zone={zone} />;
}
