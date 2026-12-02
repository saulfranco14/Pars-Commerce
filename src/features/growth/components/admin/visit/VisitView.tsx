"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";

import { useGrowthLead } from "@/features/growth/hooks/useGrowthLead";
import { useGrowthMe } from "@/features/growth/hooks/useGrowthMe";
import { useVisit } from "@/features/growth/hooks/useVisit";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { VisitDataStep } from "@/features/growth/components/admin/visit/VisitDataStep";
import { VisitResultStep } from "@/features/growth/components/admin/visit/VisitResultStep";
import { VisitShowStep } from "@/features/growth/components/admin/visit/VisitShowStep";

import { formatBusinessName } from "@/features/growth/helpers/formatBusinessName";
import { senderFromSignature } from "@/features/growth/helpers/paraSender";
import { leadPath } from "@/features/growth/constants/routes";

import type { VisitViewProps } from "@/features/growth/interfaces/visit";

/** Modo visita: in the business, from the prospector's phone. */
export function VisitView({ leadId }: VisitViewProps) {
  const { detail, error } = useGrowthLead(leadId);
  const { actor } = useGrowthMe();
  const visit = useVisit(leadId);
  const lead = detail?.lead;
  const speaker = senderFromSignature(actor?.displayName)?.firstName ?? actor?.displayName ?? "su asesor";
  const routeLabel = visit.route ? `${visit.route.label} · ${visit.route.position} de ${visit.route.total}` : null;

  return (
    <div className="mx-auto grid w-full max-w-xl gap-4">
      <Link href={leadPath(leadId)} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-2 px-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />Su ficha
      </Link>

      {error ? <Notification tone="error" message={error instanceof Error ? error.message : "No pudimos abrir el prospecto."} /> : null}
      {!lead ? (
        error ? null : <LoadingBlock message="Abriendo la visita…" variant="skeleton" />
      ) : visit.step === "datos" ? (
        <VisitDataStep lead={lead} speakerName={speaker} routeLabel={routeLabel} onShown={visit.shown} onSkipToResult={visit.toResult} />
      ) : visit.step === "ensenar" && visit.url ? (
        <VisitShowStep businessName={formatBusinessName(lead.business_name)} url={visit.url} onDone={visit.toResult} />
      ) : (
        <VisitResultStep businessName={formatBusinessName(lead.business_name)} busy={visit.busy} error={visit.error} nextName={visit.route?.next?.name ?? null} onSubmit={(result) => void visit.finish(result)} />
      )}
    </div>
  );
}
