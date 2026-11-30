"use client";

import { Pencil } from "lucide-react";

import { AdPosterFrame } from "@/features/growth/components/ads/AdPosterFrame";

import { AD_KIND_LABEL } from "@/features/growth/constants/prospectAds";

import type { ParaAdTileProps } from "@/features/growth/interfaces/paraAds";

/** One of the four ads: tapping it opens its editor on a phone and selects it on a computer. */
export function ParaAdTile({ ad, selected, onPick }: ParaAdTileProps) {
  return (
    <button
      type="button"
      aria-pressed={selected}
      aria-label={`Cambiar anuncio: ${AD_KIND_LABEL[ad.kind]}`}
      data-para-item={AD_KIND_LABEL[ad.kind]}
      onClick={onPick}
      className={`relative cursor-pointer overflow-hidden rounded-2xl p-0 shadow-lg shadow-foreground/10 transition-shadow focus-visible:outline-none focus-visible:ring-3 focus-visible:ring-accent lg:rounded-3xl ${selected ? "lg:ring-3 lg:ring-accent lg:ring-offset-3 lg:ring-offset-background" : ""}`}
    >
      <AdPosterFrame ad={ad} mark />
      <span aria-hidden className="absolute bottom-5 right-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-white text-foreground shadow-sm lg:hidden">
        <Pencil className="h-3 w-3" />
      </span>
    </button>
  );
}
