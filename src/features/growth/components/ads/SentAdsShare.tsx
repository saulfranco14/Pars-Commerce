"use client";

import { Images } from "lucide-react";

import { useAdImages } from "@/features/growth/hooks/useAdImages";
import { adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { Notification } from "@/components/ui/Notification";

import { leadAdImageUrl } from "@/features/growth/services/adsClient";

/** After the sweep sent the message: the gift ads still have to go to that same chat. */
export function SentAdsShare({ leadId }: { leadId: string }) {
  const images = useAdImages((kind, version) => leadAdImageUrl(leadId, kind, version));
  return (
    <div className="grid gap-1.5">
      <button type="button" disabled={Boolean(images.busy)} onClick={() => void images.share()} className={`${adminActionButtonSecondary} w-full sm:w-auto sm:justify-self-start`}>
        <Images className="h-4 w-4" aria-hidden />
        {images.busy === "share" ? "Preparando…" : "Imágenes"}
      </button>
      <p className="text-xs text-muted-foreground">Ahora manda sus 4 anuncios: toca Imágenes y elige su chat, que sale primero.</p>
      {images.notice ? <Notification tone={images.notice.tone} message={images.notice.message} onDismiss={images.clearNotice} /> : null}
    </div>
  );
}
