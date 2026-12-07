import { notFound } from "next/navigation";

import { ZoneHome } from "@/features/domicilio/components/vecino/ZoneHome";
import { JsonLd } from "@/components/seo/JsonLd";

import { giroBySlug } from "@/features/domicilio/constants/deliveryGiros";
import { DOMICILIO_PATH, giroPath, municipioPath, storePath, zonePath } from "@/features/domicilio/constants/routes";
import { breadcrumbJsonLd, businessListJsonLd } from "@/features/domicilio/helpers/neighborJsonLd";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { isGiroIndexable } from "@/features/domicilio/helpers/zoneReadiness";
import { getZonePage } from "@/features/domicilio/services/neighborhoodService";
import { getPublicAppUrl } from "@/lib/env/appUrl";

import type { Metadata } from "next";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ municipio: string; zona: string; giro: string }>;
}

async function load(params: PageProps["params"]) {
  const { municipio, zona, giro: slug } = await params;
  const giro = giroBySlug(slug);
  const page = giro ? await getZonePage(municipio, zona) : null;
  if (!giro || !page) return null;
  return { giro, page, businesses: page.businesses.filter((business) => business.giro === giro.key) };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const found = await load(params);
  if (!found) return {};
  const { giro, page, businesses } = found;
  const { zone } = page;
  return neighborMetadata({
    title: `${giro.plural} a domicilio en ${zone.name}, ${zone.municipio}`,
    description: `${businesses.length === 1 ? "1 negocio" : `${businesses.length} negocios`} de ${zone.name} con sus precios de mostrador: ${businesses.map((business) => business.name).slice(0, 3).join(", ")}. Envío $0 por lanzamiento.`,
    path: giroPath(zone.municipioSlug, zone.slug, giro.slug),
    index: isGiroIndexable(businesses.length),
    image: businesses.find((business) => business.coverUrl)?.coverUrl,
  });
}

export default async function GiroPage({ params }: PageProps) {
  const found = await load(params);
  if (!found || found.businesses.length === 0) notFound();
  const { giro, page, businesses } = found;
  const { zone } = page;
  const base = getPublicAppUrl();
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "A domicilio", url: `${base}${DOMICILIO_PATH}` },
          { name: zone.municipio, url: `${base}${municipioPath(zone.municipioSlug)}` },
          { name: zone.name, url: `${base}${zonePath(zone.municipioSlug, zone.slug)}` },
          { name: giro.plural, url: `${base}${giroPath(zone.municipioSlug, zone.slug, giro.slug)}` },
        ])}
      />
      <JsonLd data={businessListJsonLd(`${giro.plural} a domicilio en ${zone.name}`, businesses, (business) => `${base}${storePath(business.siteSlug)}`)} />
      <ZoneHome page={page} giro={giro} />
    </>
  );
}
