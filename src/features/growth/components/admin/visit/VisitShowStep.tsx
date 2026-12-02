"use client";

import { QRCodeSVG } from "qrcode.react";
import { Award } from "lucide-react";

import { adminActionButtonPrimary } from "@/components/admin/actionButtonClasses";

import type { VisitShowStepProps } from "@/features/growth/interfaces/visit";

/** The owner scans the prospector's screen: their store opens on their own phone, already set up. */
export function VisitShowStep({ businessName, url, onDone }: VisitShowStepProps) {
  return (
    <div className="grid gap-5">
      <div className="grid gap-1 text-center">
        <p className="text-sm font-semibold text-muted-foreground">{businessName}</p>
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Que lo escanee con su cámara</h1>
      </div>

      <div className="mx-auto rounded-3xl border border-border bg-white p-5 shadow-sm">
        <QRCodeSVG value={url} size={240} level="M" marginSize={0} fgColor="#0f1c33" aria-label={`Código QR de la tienda de ${businessName}`} />
      </div>

      <p className="mx-auto max-w-sm text-center text-sm leading-relaxed text-muted-foreground">
        En su celular se abre su tienda ya armada, con los datos que llenaste. Solo le falta poner su correo y contraseña.
      </p>
      <p className="mx-auto inline-flex items-center gap-1.5 rounded-full bg-accent/10 px-3 py-1.5 text-sm font-semibold text-accent">
        <Award className="h-4 w-4" aria-hidden />Si se registra, cuenta para ti
      </p>

      <div className="sticky bottom-0 -mx-4 border-t border-border-soft bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0">
        <button type="button" onClick={onDone} className={`${adminActionButtonPrimary} w-full sm:ml-auto sm:flex sm:w-auto`}>Listo</button>
      </div>
    </div>
  );
}
