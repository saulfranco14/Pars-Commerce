import { Suspense } from "react";

import { VisitStartForm } from "@/features/domicilio/components/visita/VisitStartForm";

export default function NuevoNegocioRepartoPage() {
  return (
    <Suspense>
      <VisitStartForm />
    </Suspense>
  );
}
