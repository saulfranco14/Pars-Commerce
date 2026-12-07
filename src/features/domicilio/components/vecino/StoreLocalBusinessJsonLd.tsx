import { JsonLd } from "@/components/seo/JsonLd";

import { businessJsonLd } from "@/features/domicilio/helpers/neighborJsonLd";
import { isDeliveryEnabled } from "@/features/domicilio/services/deliveryDb";
import { getStorePage } from "@/features/domicilio/services/neighborhoodService";
import { getPublicAppUrl } from "@/lib/env/appUrl";

/** On a store's home: address, point and hours of a business Tlaco delivers from, which it agreed to show. */
export async function StoreLocalBusinessJsonLd({ slug }: { slug: string }) {
  if (!isDeliveryEnabled()) return null;
  const page = await getStorePage(slug);
  if (!page) return null;
  const base = getPublicAppUrl();
  return <JsonLd data={businessJsonLd(page.business, page.zone, page.hours, `${base}/sitio/${slug}/inicio`, base)} />;
}
