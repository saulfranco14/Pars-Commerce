import { BRAND_SHARE_IMAGE, BRAND_TWITTER_IMAGE } from "@/lib/seo/brandShareImage";

import type { Metadata } from "next";

interface NeighborMetadataInput {
  title: string;
  description: string;
  path: string;
  /** Below the minimum of businesses the page works but stays out of search. */
  index: boolean;
  image?: string | null;
}

/** Title, canonical and share card of a public neighbor page. */
export function neighborMetadata({ title, description, path, index, image }: NeighborMetadataInput): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    ...(index ? {} : { robots: { index: false, follow: true } }),
    openGraph: { title, description, url: path, siteName: "Tlaco", locale: "es_MX", type: "website", images: [image ? { url: image, alt: title } : BRAND_SHARE_IMAGE] },
    twitter: { card: "summary_large_image", title, description, images: [image ?? BRAND_TWITTER_IMAGE] },
  };
}
