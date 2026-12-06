import Image from "next/image";

import { canOptimize } from "@/features/domicilio/helpers/photo";

import type { NeighborPhotoProps } from "@/features/domicilio/interfaces/neighborComponents";

/** A product or shop photo that fills its box. */
export function NeighborPhoto({ src, alt, sizes, className = "", priority = false }: NeighborPhotoProps) {
  return <Image src={src} alt={alt} fill sizes={sizes} priority={priority} unoptimized={!canOptimize(src)} className={`object-cover ${className}`} />;
}
