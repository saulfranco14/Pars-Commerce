import { notFound } from "next/navigation";

import { StoreView } from "@/features/domicilio/components/vecino/StoreView";
import { JsonLd } from "@/components/seo/JsonLd";

import { DOMICILIO_PATH, storePath, zonePath } from "@/features/domicilio/constants/routes";
import { breadcrumbJsonLd } from "@/features/domicilio/helpers/neighborJsonLd";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { getStorePage } from "@/features/domicilio/services/neighborhoodService";
import { getPublicAppUrl } from "@/lib/env/appUrl";

import type { Metadata } from "next";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ siteSlug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const page = await getStorePage((await params).siteSlug);
  if (!page) return {};
  const { business, zone } = page;
  const metadata = neighborMetadata({
    title: `${business.name} a domicilio en ${zone.name}`,
    description: `Pide a ${business.name} (${business.giroLabel.toLowerCase()}, ${business.addressText}) y recíbelo en tu casa en ${zone.name}. Precio de mostrador, envío $0 por lanzamiento.`,
    path: storePath(business.siteSlug),
    index: true,
    image: business.coverUrl,
  });
  // The shop's own store is the page that represents it in search.
  return { ...metadata, alternates: { canonical: `/sitio/${business.siteSlug}/inicio` } };
}

export default async function StorePageRoute({ params }: PageProps) {
  const page = await getStorePage((await params).siteSlug);
  if (!page) notFound();
  const base = getPublicAppUrl();
  const { business, zone } = page;
  return (
    <>
      <JsonLd
        data={breadcrumbJsonLd([
          { name: "A domicilio", url: `${base}${DOMICILIO_PATH}` },
          { name: zone.name, url: `${base}${zonePath(zone.municipioSlug, zone.slug)}` },
          { name: business.name, url: `${base}${storePath(business.siteSlug)}` },
        ])}
      />
      <StoreView page={page} />
    </>
  );
}
