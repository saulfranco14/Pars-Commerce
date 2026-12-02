"use client";

import { use } from "react";

import { StarProductView } from "@/features/productos/components/StarProductView";

export default function ProductoFotoPage({ params }: { params: Promise<{ tenantSlug: string }> }) {
  const { tenantSlug } = use(params);
  return <StarProductView tenantSlug={tenantSlug} />;
}
