import { notFound } from "next/navigation";

import { StoreInfo } from "@/features/domicilio/components/vecino/StoreInfo";

import { storeInfoPath } from "@/features/domicilio/constants/routes";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { getStorePage } from "@/features/domicilio/services/neighborhoodService";

import type { Metadata } from "next";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ siteSlug: string }>;
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const page = await getStorePage((await params).siteSlug);
  if (!page) return {};
  return neighborMetadata({
    title: `Horario y dirección de ${page.business.name}`,
    description: `${page.business.addressText}, ${page.zone.name}. Horario, fotos y cómo pedirle a domicilio.`,
    path: storeInfoPath(page.business.siteSlug),
    index: false,
    image: page.business.coverUrl,
  });
}

export default async function StoreInfoPage({ params }: PageProps) {
  const page = await getStorePage((await params).siteSlug);
  if (!page) notFound();
  return <StoreInfo page={page} />;
}
