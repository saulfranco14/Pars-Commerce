import Image from "next/image";

import { PARA_PHOTO_POSITION } from "@/features/growth/constants/paraStyles";

import type { GiroPhotoProps } from "@/features/growth/interfaces/paraStore";

/** A giro photo filling its box. A local bucket is plain http, which the image optimizer does not fetch. */
export function GiroPhoto({ src, alt, subject = "shop", priority = false, sizes = "(max-width: 640px) 100vw, 512px", className = "" }: GiroPhotoProps) {
  return <Image src={src} alt={alt} fill priority={priority} sizes={sizes} unoptimized={src.startsWith("http://")} className={`${PARA_PHOTO_POSITION[subject]} ${className}`} />;
}
