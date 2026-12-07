import { Suspense } from "react";

import { BusinessVisitView } from "@/features/domicilio/components/visita/BusinessVisitView";

export default async function NegocioRepartoPage({ params }: { params: Promise<{ tenantId: string }> }) {
  const { tenantId } = await params;
  return (
    <Suspense>
      <BusinessVisitView tenantId={tenantId} />
    </Suspense>
  );
}
