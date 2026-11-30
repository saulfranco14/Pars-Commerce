"use client";

import { CheckCircle2, Download, Share2 } from "lucide-react";

import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { Notification } from "@/components/ui/Notification";

import { STUDIO_GIFT_TLACOS } from "@/features/studio/constants/studio";

import type { ParaAdsActionsProps } from "@/features/growth/interfaces/paraAds";

/** Compartir + Descargar; once the ads are on the phone, Descargar becomes «Guardar» (the account). */
export function ParaAdsActions({ page, placement, onSave }: ParaAdsActionsProps) {
  const bar = placement === "bar";
  const busy = Boolean(page.busy);

  return (
    <div className={`grid gap-3 ${bar ? "" : "justify-items-end text-right"}`}>
      {page.saved ? (
        <div className={`flex items-start gap-2.5 ${bar ? "" : "max-w-sm flex-row-reverse"}`}>
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <div className="grid gap-0.5">
            <p className="text-base font-bold text-foreground">
              {page.saved === "photos" ? "Listo, ya tiene sus 4 anuncios." : "Listo, se descargaron sus 4 anuncios."}
            </p>
            {bar && page.saved === "downloads" ? (
              <p className="text-sm text-muted-foreground">Si su celular le preguntó, toque «Permitir» para que bajen los 4.</p>
            ) : null}
            <p className="text-sm text-muted-foreground">Guárdelos en Tlaco y le regalamos {STUDIO_GIFT_TLACOS} Tlacos para hacer uno con la foto de su producto.</p>
          </div>
        </div>
      ) : bar ? (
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
        {page.saved ? (
          <button type="button" data-para-action="claim:final" onClick={onSave} className={`${adminActionButtonPrimary} min-h-12`}>
            Guardar
          </button>
        ) : (
          <button type="button" disabled={busy} onClick={() => void page.download()} className={`${adminActionButtonPrimary} min-h-12`}>
            <Download className="h-4 w-4" aria-hidden />
            {page.busy === "download" ? "Descargando…" : "Descargar"}
          </button>
        )}
      </div>

      {!bar && !page.saved ? (
        <p className="text-sm text-muted-foreground">
          Se descargan los <span className="font-semibold text-foreground">4 anuncios</span>.
        </p>
      ) : null}
    </div>
  );
}
