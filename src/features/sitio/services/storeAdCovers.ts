import "server-only";

import { resolveStudioArtworkBatch } from "@/features/studio/services/studioPlacementService";

/**
 * The Studio ad each product shows as its picture in the public store (cards, categories, cart), by product id.
 * Wide ads published before the square slot would be cropped in those squares, so they keep the photo.
 */
export async function storeAdCovers(
  tenantId: string,
  productIds: string[],
): Promise<Map<string, string>> {
  const covers = new Map<string, string>();
  if (productIds.length === 0) return covers;
  const ads = await resolveStudioArtworkBatch(
    tenantId,
    "public_store",
    "product_campaign",
    productIds,
  );
  for (const [id, ad] of ads) {
    if (Math.abs(ad.width / ad.height - 1) <= 0.05) covers.set(id, ad.url);
  }
  return covers;
}
