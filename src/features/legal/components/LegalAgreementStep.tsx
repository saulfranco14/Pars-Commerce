"use client";

import { useRef } from "react";
import { ArrowDown, Check } from "lucide-react";

import { Notification } from "@/components/ui/Notification";
import { Skeleton } from "@/components/ui/Skeleton";
import { WizardStepHeading } from "@/components/wizard/WizardStepHeading";
import { LegalDocumentBody } from "@/features/legal/components/LegalDocumentBody";

import type { LegalAgreementStepProps } from "@/features/legal/interfaces/legalOpening";

// Edge to edge on a phone, so the contract gets the whole width.
const bleed = "-mx-5 px-6 sm:mx-0 sm:px-8";

export function LegalAgreementStep({ titleId, tenantId, documents, review, declaration, accepted, onAcceptedChange }: LegalAgreementStepProps) {
  const acceptanceRef = useRef<HTMLDivElement | null>(null);

  function goToEnd() {
    review.markAll();
    requestAnimationFrame(() => acceptanceRef.current?.scrollIntoView({ behavior: "smooth", block: "end" }));
  }

  const heading = <WizardStepHeading titleId={titleId} title="Lee el acuerdo" subtitle="Son 5 documentos. Se marcan solos cuando llegas al final de cada uno." />;

  if (documents === null)
    return (
      <section aria-busy="true" aria-label="Cargando tus documentos">
        {heading}
        <Skeleton className="mt-7 h-16 rounded-2xl" />
        <Skeleton className="mt-6 h-80 rounded-2xl" />
      </section>
    );
  if (!review.ready)
    return (
      <section>
        {heading}
        <Notification className="mt-7" tone="error" message="El paquete legal está incompleto. No puedes aceptar hasta que Tlaco cargue el contrato y todos sus anexos." />
      </section>
    );

  const pending = documents.length - review.reviewedIds.size;

  return (
    <section className="-mb-8 sm:mb-0">
      {heading}
      <div className={`${bleed} sticky top-0 z-10 mt-6 grid gap-2.5 border-y border-border bg-surface py-3.5 sm:rounded-t-3xl sm:border-x`}>
        <div className="flex min-h-8 items-center justify-between gap-3 whitespace-nowrap text-[15px] font-bold">
          <p className="tabular-nums text-foreground" aria-live="polite">{review.reviewedIds.size} de {documents.length} leídos</p>
          {review.allReviewed ? (
            <p className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-300"><Check className="h-4.5 w-4.5" strokeWidth={2.6} aria-hidden />Completo</p>
          ) : (
            <button type="button" onClick={goToEnd} aria-label="Ir al final y marcar los documentos como leídos" className="-my-1.5 inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-lg text-accent-hover focus-visible:outline-2 focus-visible:outline-accent dark:text-accent">
              Ir al final
              <ArrowDown className="h-4 w-4" strokeWidth={2.4} aria-hidden />
            </button>
          )}
        </div>
        <div className="flex gap-1.5" aria-hidden>
          {documents.map((document) => (
            <span key={document.id} className={`h-1.25 flex-1 rounded-full transition-colors ${review.reviewedIds.has(document.id) ? "bg-emerald-700 dark:bg-emerald-400" : "bg-border"}`} />
          ))}
        </div>
      </div>

      <div ref={review.readerRef} className={`${bleed} divide-y divide-border bg-surface sm:border-x sm:border-border`}>
        {documents.map((document, index) => {
          const reviewed = review.reviewedIds.has(document.id);
          return (
            <article key={document.id} className="py-8 sm:py-10">
              <p className="text-sm font-bold text-accent-hover dark:text-accent">Documento {index + 1} de {documents.length}</p>
              <h2 className="mt-1.5 text-xl font-extrabold leading-tight tracking-tight text-balance text-foreground">{document.title}</h2>
              <p className="mt-1.5 text-sm text-muted-foreground">Versión {document.version}</p>
              <div className="mt-6"><LegalDocumentBody content={document.content} /></div>
              <div data-legal-document-end={document.id} className="mt-7 flex min-h-12 items-center justify-between gap-3 whitespace-nowrap border-t border-border pt-2 text-base">
                <span className={`inline-flex items-center gap-2 font-semibold ${reviewed ? "text-emerald-700 dark:text-emerald-300" : "text-muted-foreground"}`}>
                  {reviewed ? <Check className="h-5 w-5" strokeWidth={2.6} aria-hidden /> : null}
                  {reviewed ? "Leído" : "Por leer"}
                </span>
                <a className="inline-flex min-h-11 items-center font-bold text-accent-hover underline underline-offset-4 dark:text-accent" href={`/api/legal/documents/${document.id}?tenant_id=${encodeURIComponent(tenantId)}`} target="_blank" rel="noreferrer">Ver PDF</a>
              </div>
            </article>
          );
        })}
      </div>

      <div ref={acceptanceRef} className={`${bleed} scroll-mb-26 grid gap-4.5 bg-[#eef4ff] pb-8 pt-7 dark:bg-accent/10 sm:rounded-b-3xl sm:border sm:border-border`}>
        <h2 className="text-2xl font-extrabold tracking-tight text-foreground">Último toque</h2>
        <label className={`flex items-start gap-3.5 rounded-2xl border-2 bg-surface p-4.5 text-[17px] font-semibold leading-normal ${review.allReviewed ? "cursor-pointer border-accent text-foreground" : "border-border text-muted-foreground"}`}>
          <input disabled={!review.allReviewed} type="checkbox" checked={accepted} onChange={(event) => onAcceptedChange(event.target.checked)} className="h-6.5 w-6.5 shrink-0 accent-accent-hover disabled:opacity-50" />
          {review.allReviewed ? declaration : `Aún falta leer ${pending} ${pending === 1 ? "documento" : "documentos"}.`}
        </label>
      </div>
    </section>
  );
}
