"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ListChecks, Lightbulb } from "lucide-react";

import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import type { GuideStep, ReportAction } from "@/features/ventas/interfaces/weekReport";

interface WeekReportGuideProps {
  steps: GuideStep[];
  action: ReportAction | null;
  onComplete: () => void;
}

/** The report read one question per screen, each ending in what to do with it. */
export function WeekReportGuide({ steps, action, onComplete }: WeekReportGuideProps) {
  const [index, setIndex] = useState(0);
  const step = steps[index];
  if (!step) return null;
  const last = index === steps.length - 1;

  return (
    <section aria-label="Su reporte, paso a paso" className="grid gap-4 rounded-3xl border border-border bg-surface p-4 shadow-sm sm:p-6">
      <div className="flex gap-1.5" role="progressbar" aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={index + 1} aria-label={`Paso ${index + 1} de ${steps.length}`}>
        {steps.map((item, position) => (
          <span key={item.key} className={`h-1.5 flex-1 rounded-full ${position <= index ? "bg-accent" : "bg-border"}`} />
        ))}
      </div>
      <p className="text-xs font-bold uppercase tracking-wider text-accent">{index + 1} de {steps.length} · {step.label}</p>
      <h2 className="text-2xl font-bold tracking-tight text-balance text-foreground sm:text-3xl">{step.title}</h2>
      {step.line ? <p className="max-w-prose text-base text-foreground">{step.line}</p> : null}
      {step.points?.length ? (
        <ol className="grid gap-2">
          {step.points.map((point, position) => (
            <li key={point} className="grid grid-cols-[1.5rem_minmax(0,1fr)] gap-2 text-base text-foreground">
              <span className="flex h-6 w-6 items-center justify-center rounded-full bg-border-soft text-xs font-bold text-muted-foreground">{position + 1}</span>
              {point}
            </li>
          ))}
        </ol>
      ) : null}
      <div className="grid gap-1 rounded-2xl bg-accent/5 p-4 text-sm text-foreground">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-accent">
          <Lightbulb className="h-3.5 w-3.5" aria-hidden />
          ¿Qué hago con esto?
        </span>
        {step.so}
      </div>
      <div className={actionPair}>
        {index > 0 ? (
          <button type="button" onClick={() => setIndex(index - 1)} className={adminActionButtonSecondary}>
            <ArrowLeft className="h-4 w-4" aria-hidden />
            Atrás
          </button>
        ) : (
          <button type="button" onClick={onComplete} className={adminActionButtonSecondary}>
            <ListChecks className="h-4 w-4" aria-hidden />
            Completo
          </button>
        )}
        {!last ? (
          <button type="button" onClick={() => setIndex(index + 1)} className={adminActionButtonPrimary}>
            Siguiente
            <ArrowRight className="h-4 w-4" aria-hidden />
          </button>
        ) : action ? (
          <Link href={action.href} className={adminActionButtonPrimary}>
            {action.label}
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        ) : (
          <button type="button" onClick={onComplete} className={adminActionButtonPrimary}>
            <ListChecks className="h-4 w-4" aria-hidden />
            Completo
          </button>
        )}
      </div>
      {last && action ? (
        <button type="button" onClick={onComplete} className="justify-self-center text-sm font-semibold text-muted-foreground underline underline-offset-2 hover:text-foreground">
          Ver el reporte completo
        </button>
      ) : null}
    </section>
  );
}
