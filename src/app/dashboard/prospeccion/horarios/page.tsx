"use client";

import { PageHeader } from "@/components/admin/PageHeader";
import { VisitHoursView } from "@/features/growth/components/admin/VisitHoursView";

export default function HorariosPage() {
  return (
    <div className="grid grid-cols-1 gap-5">
      <PageHeader eyebrow="Prospección" title="Tus horarios de visita" description="De aquí salen los días y las horas que ve el negocio. Cada quien pone los suyos, y una hora con cita ya no se ofrece." />
      <VisitHoursView />
    </div>
  );
}
