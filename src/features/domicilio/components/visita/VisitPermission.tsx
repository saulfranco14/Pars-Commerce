"use client";

import Link from "next/link";
import { Check, Eraser, PenLine, Volume2 } from "lucide-react";

import { usePermissionStep } from "@/features/domicilio/hooks/usePermissionStep";
import { adminActionButtonText } from "@/components/admin/actionButtonClasses";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";
import { VisitHeader } from "@/features/domicilio/components/visita/VisitHeader";

import { businessPath } from "@/features/domicilio/constants/routes";
import { blockingBeforePermission } from "@/features/domicilio/helpers/publishChecklist";
import { visitCard, visitFooter, visitLabel, visitNext } from "@/features/domicilio/constants/visitClasses";

import type { VisitStepProps } from "@/features/domicilio/interfaces/visitComponents";

// Draft wording: the lawyer reviews it before launch (DOMICILIO_DESIGN.md §8).
const TERMS = [
  "Muestre su negocio, sus productos y sus precios.",
  "Reciba pedidos de los vecinos y le compre por ellos.",
  "Ponga una lona con su código.",
];
const FREE = "No paga nada y puede salirse cuando quiera.";

/** A04: what the owner accepts, read aloud if they want, and their signature. Signing publishes the business. */
export function VisitPermission({ business, onSaved }: VisitStepProps) {
  const step = usePermissionStep(business, onSaved);
  const owner = step.signedBy.trim() || "El dueño";
  const blocking = blockingBeforePermission(business.missing);
  const script = `${owner} acepta que Tlaco: ${TERMS.join(" ")} ${FREE}`;

  return (
    <div className="mx-auto grid w-full max-w-lg gap-5">
      <VisitHeader step={4} title="Su permiso" backHref={businessPath(business.tenant_id, "productos")} />

      {blocking.length ? (
        <Notification
          tone="warning"
          title="Antes de firmar falta"
          message={
            <span className="grid gap-1">
              {blocking.map((item) => (
                <Link key={item.key} href={businessPath(business.tenant_id, item.step)} className="font-semibold underline">
                  {item.label}
                </Link>
              ))}
            </span>
          }
        />
      ) : null}

      <section className={`${visitCard} grid gap-3`}>
        <h2 className="text-lg font-bold text-foreground">{owner} acepta que Tlaco:</h2>
        {TERMS.map((term) => (
          <p key={term} className="flex items-start gap-3 text-foreground">
            <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
            {term}
          </p>
        ))}
        <p className="flex items-start gap-3 text-foreground">
          <Check className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" aria-hidden />
          <span>
            <b>No paga nada</b> y puede salirse cuando quiera.
          </span>
        </p>
      </section>

      <FormInput label="Quién firma" icon={PenLine} autoComplete="off" value={step.signedBy} onChange={(event) => step.setSignedBy(event.target.value)} />

      <div>
        <span className={visitLabel}>Firma</span>
        <canvas
          ref={step.pad.canvasRef}
          {...step.pad.handlers}
          aria-label="Recuadro para firmar con el dedo"
          className="h-44 w-full touch-none rounded-2xl border-2 border-dashed border-border bg-white"
        />
        <div className="mt-1 flex items-center justify-between">
          <button type="button" onClick={step.pad.clear} className={adminActionButtonText}>
            <Eraser className="h-4 w-4" aria-hidden />
            Borrar
          </button>
          <button type="button" onClick={() => step.readAloud(script)} className={adminActionButtonText}>
            <Volume2 className="h-4 w-4" aria-hidden />
            Escuchar
          </button>
        </div>
      </div>
      <p className="text-xs text-muted-foreground">Texto por revisar con el abogado.</p>

      {step.error ? <Notification tone="error" message={step.error} onDismiss={step.clearError} /> : null}
      <div className={visitFooter}>
        <button type="button" onClick={() => void step.sign()} disabled={step.saving || blocking.length > 0} className={visitNext}>
          {step.saving ? "Guardando…" : "Guardar"}
        </button>
      </div>
    </div>
  );
}
