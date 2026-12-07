import type { MetadataRoute } from "next";

import { SOLUTIONS } from "@/features/solutions/solutionCatalog";
import { getPublicAppUrl } from "@/lib/env/appUrl";
import { studioFlags } from "@/features/studio/services/studioFlags";
import { STUDIO_CONTENT_UPDATED_AT } from "@/features/studio/constants/studio";
import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { neighborSitemapPaths } from "@/features/domicilio/services/neighborhoodService";
import { storeCanonical } from "@/features/sitio/helpers/storeLinks";
import { listPublicStoreSlugs } from "@/features/sitio/services/storefrontService";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getPublicAppUrl();
  const now = new Date();
  // A database hiccup must not take the static pages out of the sitemap.
  const [stores, neighbor] = await Promise.all([
    listPublicStoreSlugs().catch(() => []),
    isDeliveryEnabled() ? neighborSitemapPaths().catch(() => []) : Promise.resolve([]),
  ]);
  return [
    { url: baseUrl, lastModified: now, changeFrequency: "weekly", priority: 1 },
    ...(studioFlags().public
      ? [
          {
            url: `${baseUrl}/studio`,
            lastModified: new Date(STUDIO_CONTENT_UPDATED_AT),
            changeFrequency: "monthly" as const,
            priority: 0.9,
          },
        ]
      : []),
    { url: `${baseUrl}/soluciones`, lastModified: now, changeFrequency: "monthly", priority: 0.7 },
    { url: `${baseUrl}/registro`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${baseUrl}/privacidad`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${baseUrl}/terminos`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    ...SOLUTIONS.map((solution) => ({
      url: `${baseUrl}/soluciones/${solution.path}`,
      lastModified: now,
      changeFrequency: "monthly" as const,
      priority: 0.9,
    })),
    ...neighbor.map((path) => ({ url: `${baseUrl}${path}`, lastModified: now, changeFrequency: "daily" as const, priority: 0.8 })),
    ...stores.map((slug) => ({ url: `${baseUrl}${storeCanonical(slug)}`, lastModified: now, changeFrequency: "weekly" as const, priority: 0.6 })),
  ];
}
