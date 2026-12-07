"use client";

import { Heart } from "lucide-react";

import { useNeighborExtras } from "@/features/domicilio/hooks/useNeighborExtras";

import { neighborChip } from "@/features/domicilio/constants/neighborClasses";

import type { FavoriteChipProps } from "@/features/domicilio/interfaces/neighborComponents";

/** «Mis negocios»: the businesses this neighbor buys from, first on their home. */
export function FavoriteChip({ tenantId }: FavoriteChipProps) {
  const extras = useNeighborExtras();
  const on = extras.isFavorite(tenantId);
  return (
    <button type="button" aria-pressed={on} onClick={() => void extras.toggleFavorite(tenantId)} className={`${neighborChip(on)} w-fit`}>
      <Heart className={`h-4 w-4 ${on ? "fill-current" : ""}`} aria-hidden />
      Mis negocios
    </button>
  );
}
