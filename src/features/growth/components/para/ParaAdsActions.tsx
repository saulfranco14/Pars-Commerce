"use client";

import { Download, Share2 } from "lucide-react";

import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { Notification } from "@/components/ui/Notification";

import type { ParaAdsActionsProps } from "@/features/growth/interfaces/paraAds";

/** Compartir + Descargar; once the ads are on the phone the page moves on to their store. */
export function ParaAdsActions({ page, placement }: ParaAdsActionsProps) {
  const bar = placement === "bar";
  const busy = Boolean(page.busy);

  return (
    <div className={`grid gap-3 ${bar ? "" : "justify-items-end text-right"}`}>
      {bar ? (
        <p className="text-center text-sm text-muted-foreground">
          Se guardan los <span className="font-semibold text-foreground">4 anuncios</span> en su celular.
        </p>
      ) : null}

      {page.notice ? <Notification tone={page.notice.tone} message={page.notice.message} onDismiss={page.clearNotice} /> : null}

      <div className={`${actionPair} w-full`}>
        <button type="button" disabled={busy} onClick={() => void page.share()} className={`${adminActionButtonSecondary} min-h-12`}>
          <Share2 className="h-4 w-4" aria-hidden />
          {page.busy === "share" ? "Abriendo…" : "Compartir"}
        </button>
        <button type="button" disabled={busy} onClick={() => void page.download()} className={`${adminActionButtonPrimary} min-h-12`}>
          <Download className="h-4 w-4" aria-hidden />
          {page.busy === "download" ? "Descargando…" : "Descargar"}
        </button>
      </div>

      {!bar ? (
        <p className="text-sm text-muted-foreground">
          Se descargan los <span className="font-semibold text-foreground">4 anuncios</span>.
        </p>
      ) : null}
    </div>
  );
}
