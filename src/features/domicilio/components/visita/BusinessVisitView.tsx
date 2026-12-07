"use client";

import { useRouter, useSearchParams } from "next/navigation";

import { useDeliveryBusiness } from "@/features/domicilio/hooks/useDeliveryBusiness";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";
import { BusinessOverview } from "@/features/domicilio/components/visita/BusinessOverview";
import { VisitDone } from "@/features/domicilio/components/visita/VisitDone";
import { VisitHowForm } from "@/features/domicilio/components/visita/VisitHowForm";
import { VisitPermission } from "@/features/domicilio/components/visita/VisitPermission";
import { VisitProducts } from "@/features/domicilio/components/visita/VisitProducts";

import { businessPath } from "@/features/domicilio/constants/routes";

import type { BusinessVisitViewProps, VisitStep } from "@/features/domicilio/interfaces/visitComponents";

const STEPS: VisitStep[] = ["como", "productos", "permiso", "listo"];

/** Steps 2 to 5 of the visit, one per `?paso=`. Without one, a draft resumes where it stopped and a live business shows its summary. */
export function BusinessVisitView({ tenantId }: BusinessVisitViewProps) {
  const router = useRouter();
  const params = useSearchParams();
  const visit = useDeliveryBusiness(tenantId);
  const { business } = visit;

  if (visit.isLoading) return <LoadingBlock />;
  if (!business) return <Notification tone="error" message={visit.error ?? "No encontramos este negocio."} />;

  const asked = STEPS.find((step) => step === params.get("paso"));
  const step = asked ?? (business.status === "borrador" ? (business.missing[0]?.step ?? "permiso") : null);
  const advance = (next: VisitStep) => (saved: typeof business) => {
    void visit.setBusiness(saved);
    router.push(businessPath(tenantId, next));
  };

  if (step === "como") return <VisitHowForm business={business} onSaved={advance("productos")} />;
  if (step === "productos") return <VisitProducts business={business} products={visit.products} onSave={visit.saveProduct} />;
  if (step === "permiso" && !business.permission_signed_at) return <VisitPermission business={business} onSaved={advance("listo")} />;
  if (step === "permiso" || step === "listo") return <VisitDone business={business} />;
  return <BusinessOverview business={business} onStatus={visit.changeStatus} />;
}
