import Image from "next/image";

import { PARA_PHOTO_POSITION } from "@/features/growth/constants/paraStyles";

/** A giro photo filling its box. A local bucket is plain http, which the image optimizer does not fetch. */
export function GiroPhoto({ src, alt, priority = false, sizes = "(max-width: 640px) 100vw, 512px", className = "" }: { src: string; alt: string; priority?: boolean; sizes?: string; className?: string }) {
  return <Image src={src} alt={alt} fill priority={priority} sizes={sizes} unoptimized={src.startsWith("http://")} className={`${PARA_PHOTO_POSITION} ${className}`} />;
}
