import { notFound } from "next/navigation";

import { ZoneHome } from "@/features/domicilio/components/vecino/ZoneHome";
import { JsonLd } from "@/components/seo/JsonLd";

import { DOMICILIO_PATH, municipioPath, storePath, zonePath } from "@/features/domicilio/constants/routes";
import { breadcrumbJsonLd, businessListJsonLd } from "@/features/domicilio/helpers/neighborJsonLd";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { isZoneIndexable } from "@/features/domicilio/helpers/zoneReadiness";
import { getZonePage } from "@/features/domicilio/services/neighborhoodService";
import { getPublicAppUrl } from "@/lib/env/appUrl";

import type { Metadata } from "next";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ municipio: string; zona: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { municipio, zona } = await params;
  const page = await getZonePage(municipio, zona);
  if (!page) return {};
  const { zone, businesses } = page;
  const giros = page.giros.map((giro) => giro.label.toLowerCase()).slice(0, 4).join(", ");
  return neighborMetadata({
    title: `A domicilio en ${zone.name}, ${zone.municipio}`,
    description: `${businesses.length} negocios de ${zone.name} te entregan${giros ? `: ${giros}` : ""}. Arma una sola lista y paga el precio del mostrador. Envío $0 por lanzamiento.`,
    path: zonePath(zone.municipioSlug, zone.slug),
    index: isZoneIndexable(businesses.length),
    image: businesses.find((business) => business.coverUrl)?.coverUrl,
  });
}

export default async function ZonePageRoute({ params }: PageProps) {
  const { municipio, zona } = await params;
  const page = await getZonePage(municipio, zona);
  if (!page) notFound();
  const base = getPublicAppUrl();
  const { zone } = page;
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "A domicilio", url: `${base}${DOMICILIO_PATH}` },
          { name: zone.municipio, url: `${base}${municipioPath(zone.municipioSlug)}` },
          { name: zone.name, url: `${base}${zonePath(zone.municipioSlug, zone.slug)}` },
        ])}
      />
      <JsonLd data={businessListJsonLd(`Negocios a domicilio en ${zone.name}`, page.businesses, (business) => `${base}${storePath(business.siteSlug)}`)} />
      <ZoneHome page={page} />
    </>
  );
}
