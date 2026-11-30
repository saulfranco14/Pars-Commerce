"use client";

import { Pencil } from "lucide-react";

import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";
import { FormSheet } from "@/components/ui/FormSheet";
import { AdPosterFrame } from "@/features/growth/components/ads/AdPosterFrame";
import { ParaAdFields } from "@/features/growth/components/para/ParaAdFields";

import { AD_KIND_LABEL } from "@/features/growth/constants/prospectAds";

import type { ParaAdEditSheetProps } from "@/features/growth/interfaces/paraAds";

/** Phones edit one ad at a time: the ad on top, its two fields below, and «Listo». */
export function ParaAdEditSheet({ page, isOpen, onClose }: ParaAdEditSheetProps) {
  return (
    <FormSheet
      isOpen={isOpen}
      onClose={onClose}
      title={AD_KIND_LABEL[page.selected]}
      description="El anuncio cambia mientras escribe."
      icon={Pencil}
      footer={
        <button type="button" onClick={onClose} className={`${adminActionButtonPrimary} min-h-12 w-full`}>
          Listo
        </button>
      }
    >
      <div className="grid gap-4">
        <div className="mx-auto w-54 max-w-full">
          <AdPosterFrame ad={page.selectedAd} mark className="rounded-2xl shadow-lg shadow-foreground/15" />
        </div>
        <ParaAdFields page={page} />
      </div>
    </FormSheet>
  );
}
