"use client";

import { useParams } from "next/navigation";

import { useActiveTenant } from "@/stores/useTenantStore";
import { WeekReportPanel } from "@/features/ventas/components/weekReport/WeekReportPanel";

/** «Reporte del lunes» on its own, from the side menu; Ventas shows the same panel. */
export default function ReportePage() {
  const params = useParams();
  const tenantSlug = params.tenantSlug as string;
  const activeTenant = useActiveTenant();

  if (!activeTenant) return <div className="text-sm text-muted-foreground">Selecciona un negocio para continuar.</div>;
  return (
    <div className="flex min-h-0 flex-1 flex-col overflow-auto">
      <div className="mx-auto w-full max-w-3xl pb-8 sm:pb-10">
        <WeekReportPanel tenantId={activeTenant.id} tenantSlug={tenantSlug} />
      </div>
    </div>
  );
}
