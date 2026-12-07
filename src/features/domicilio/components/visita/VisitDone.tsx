import Link from "next/link";
import { CheckCircle2, Eye, Printer } from "lucide-react";

import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";

import { BUSINESSES_PATH, bannerApi } from "@/features/domicilio/constants/routes";
import { visitCard } from "@/features/domicilio/constants/visitClasses";

import type { VisitDoneProps } from "@/features/domicilio/interfaces/visitComponents";

/** A05: the business is live. Before leaving: download its banner and show the owner their page. */
export function VisitDone({ business }: VisitDoneProps) {
  return (
    <div className="mx-auto grid w-full max-w-lg gap-5">
      <header className="grid gap-2">
        <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-sm font-semibold text-emerald-700">
          <CheckCircle2 className="h-4 w-4" aria-hidden />
          Publicado
        </span>
        <h1 className="text-3xl font-bold tracking-tight text-foreground">¡Ya abrió en Tlaco!</h1>
        <p className="text-muted-foreground">
          {business.askedBy > 0
            ? `Les avisaremos a ${business.askedBy === 1 ? "el vecino que lo pidió" : `los ${business.askedBy} vecinos que lo pidieron`}.`
            : `Ya aparece para los vecinos de ${business.zoneName}.`}
        </p>
      </header>

      <ul className={`${visitCard} grid divide-y divide-border-soft p-0`}>
        <li className="flex items-center gap-3 p-4">
          <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
            <Printer className="h-5 w-5" aria-hidden />
          </span>
          <span className="grid min-w-0 flex-1 gap-0.5">
            <span className="font-semibold text-foreground">Su lona</span>
            <span className="text-sm text-muted-foreground">2 × 1 metros, con su código</span>
          </span>
          <a href={bannerApi(business.tenant_id)} download className={adminActionButtonSecondary}>
            Bajar
          </a>
        </li>
        {business.siteSlug ? (
          <li className="flex items-center gap-3 p-4">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-accent/10 text-accent">
              <Eye className="h-5 w-5" aria-hidden />
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className="font-semibold text-foreground">Su página</span>
              <span className="text-sm text-muted-foreground">Enséñasela antes de irte</span>
            </span>
            <a href={`/sitio/${business.siteSlug}`} target="_blank" rel="noreferrer" className={adminActionButtonSecondary}>
              Ver
            </a>
          </li>
        ) : null}
      </ul>

      <div className={actionPair}>
        <Link href={BUSINESSES_PATH} className={adminActionButtonSecondary}>
          Negocios
        </Link>
        <Link href={`${BUSINESSES_PATH}/nuevo`} className={adminActionButtonPrimary}>
          Siguiente
        </Link>
      </div>
    </div>
  );
}
