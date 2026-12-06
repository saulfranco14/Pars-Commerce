import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { adminActionButtonIcon } from "@/components/admin/actionButtonClasses";

import type { VisitHeaderProps } from "@/features/domicilio/interfaces/visitComponents";

export const VISIT_STEPS = 5;

/** Back, the step's question and how far the visit is: five short steps in front of the owner. */
export function VisitHeader({ step, title, backHref }: VisitHeaderProps) {
  return (
    <header className="grid gap-3">
      <div className="flex items-center gap-3">
        <Link href={backHref} aria-label="Atrás" className={adminActionButtonIcon}>
          <ChevronLeft className="h-5 w-5" aria-hidden />
        </Link>
        <h1 className="min-w-0 flex-1 truncate text-center text-lg font-bold tracking-tight text-foreground">{title}</h1>
        <span className="whitespace-nowrap text-sm text-muted-foreground">
          {step} de {VISIT_STEPS}
        </span>
      </div>
      <div className="flex gap-1.5" aria-hidden>
        {Array.from({ length: VISIT_STEPS }, (_, index) => (
          <span key={index} className={`h-1.5 flex-1 rounded-full ${index < step ? "bg-accent" : "bg-border"}`} />
        ))}
      </div>
    </header>
  );
}
