"use client";

import { use } from "react";

import { VisitView } from "@/features/growth/components/admin/visit/VisitView";

export default function VisitaPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  return <VisitView leadId={id} />;
}
