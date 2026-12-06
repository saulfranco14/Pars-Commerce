import { notFound } from "next/navigation";

import { NeighborHeader } from "@/features/domicilio/components/vecino/NeighborHeader";
import { ZoneDirectory } from "@/features/domicilio/components/vecino/ZoneDirectory";
import { JsonLd } from "@/components/seo/JsonLd";

import { neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { DOMICILIO_PATH, municipioPath } from "@/features/domicilio/constants/routes";
import { breadcrumbJsonLd } from "@/features/domicilio/helpers/neighborJsonLd";
import { neighborMetadata } from "@/features/domicilio/helpers/neighborMetadata";
import { isZoneIndexable } from "@/features/domicilio/helpers/zoneReadiness";
import { listZones } from "@/features/domicilio/services/neighborhoodService";
import { getPublicAppUrl } from "@/lib/env/appUrl";

import type { Metadata } from "next";

export const revalidate = 300;

interface PageProps {
  params: Promise<{ municipio: string }>;
}

async function zonesOf(slug: string) {
  return (await listZones()).filter((zone) => zone.municipioSlug === slug);
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const zones = await zonesOf((await params).municipio);
  if (zones.length === 0) return {};
  const municipio = zones[0].municipio;
  return neighborMetadata({
    title: `A domicilio en ${municipio}`,
    description: `Pide a los negocios de tu colonia en ${municipio}: ${zones.map((zone) => zone.name).join(", ")}. Un solo viaje, al precio del mostrador.`,
    path: municipioPath(zones[0].municipioSlug),
    index: zones.some((zone) => isZoneIndexable(zone.businessCount)),
  });
}

export default async function MunicipioPage({ params }: PageProps) {
  const zones = await zonesOf((await params).municipio);
  if (zones.length === 0) notFound();
  const base = getPublicAppUrl();
  const municipio = zones[0].municipio;
  return (
    <>
      <JsonLd data={breadcrumbJsonLd([{ name: "A domicilio", url: `${base}${DOMICILIO_PATH}` }, { name: municipio, url: `${base}${municipioPath(zones[0].municipioSlug)}` }])} />
      <NeighborHeader backHref={DOMICILIO_PATH} title={municipio} />
      <main className={`${neighborPage} grid max-w-3xl gap-6 pb-16 pt-6`}>
        <div className="grid gap-2">
          <h1 className="text-3xl font-bold tracking-tight text-foreground">A domicilio en {municipio}</h1>
          <p className="text-base text-muted-foreground">Elige tu colonia para ver los negocios que te entregan.</p>
        </div>
        <ZoneDirectory zones={zones} />
      </main>
    </>
  );
}
