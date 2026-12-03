"use client";

import { X } from "lucide-react";

import { StepBar } from "@/components/wizard/StepBar";

import type { ReactNode } from "react";

const footerAction = "inline-flex min-h-13 cursor-pointer items-center justify-center whitespace-nowrap rounded-xl px-4 text-base font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 sm:min-w-36";

interface WizardShellProps {
  titleId: string;
  step: number;
  total: number;
  canContinue: boolean;
  nextLabel: string;
  backLabel: string;
  closeLabel: string;
  onBack: () => void;
  onNext: () => void;
  onClose: () => void;
  /** Brand or context shown at the top left. */
  header: ReactNode;
  children: ReactNode;
}

/** Full-screen guided flow: brand bar with the progress, one step at a time, sticky back/next footer. */
export function WizardShell({
  titleId,
  step,
  total,
  canContinue,
  nextLabel,
  backLabel,
  closeLabel,
  onBack,
  onNext,
  onClose,
  header,
  children,
}: WizardShellProps) {
  return (
    <div
      className="fixed inset-0 z-80 overflow-y-auto bg-background text-foreground"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="mx-auto flex min-h-dvh w-full max-w-5xl flex-col px-5 pt-5 sm:px-8 sm:pt-7">
        <div className="grid gap-3.5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">{header}</div>
            <div className="flex shrink-0 items-center gap-3">
              <span className="whitespace-nowrap text-sm font-semibold tabular-nums text-muted-foreground">
                Paso {step + 1} de {total}
              </span>
              <button
                type="button"
                onClick={onClose}
                aria-label={closeLabel}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border text-muted-foreground transition-colors hover:bg-border-soft hover:text-foreground focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="h-5 w-5" aria-hidden />
              </button>
            </div>
          </div>
          <StepBar current={step} total={total} />
        </div>

        <div className="flex flex-1 items-start py-8 sm:items-center sm:py-12">
          <div key={step} className="animate-fade-in-up mx-auto w-full max-w-3xl sm:min-h-118">
            {children}
          </div>
        </div>

        <div className="sticky bottom-0 z-10 -mx-5 border-t border-border bg-surface px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5 sm:bg-background sm:-mx-8 sm:px-8">
          <div className="mx-auto grid max-w-3xl grid-cols-2 gap-2.5 sm:flex sm:justify-end">
            <button
              type="button"
              onClick={onBack}
              className={`${footerAction} border border-border bg-surface text-foreground hover:bg-border-soft/60`}
            >
              {backLabel}
            </button>
            <button
              type="button"
              onClick={onNext}
              disabled={!canContinue}
              className={`${footerAction} bg-accent-hover text-white hover:bg-accent-hover/90 dark:bg-accent disabled:cursor-not-allowed disabled:bg-border disabled:text-muted-foreground dark:disabled:bg-border`}
            >
              {nextLabel}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
