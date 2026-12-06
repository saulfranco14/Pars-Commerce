"use client";

import { useState } from "react";

import { useZoneSearch } from "@/features/domicilio/hooks/useZoneSearch";

import type { PickedProduct } from "@/features/domicilio/interfaces/neighborComponents";
import type { ZonePage } from "@/features/domicilio/interfaces/neighborhood";

/** The zone home: what is open, the search and which product sheet is up. */
export function useZoneHome(page: ZonePage, giro: string | null) {
  const search = useZoneSearch(page.zone.id);
  const [openOnly, setOpenOnly] = useState(false);
  const [picked, setPicked] = useState<PickedProduct | null>(null);
  const inGiro = giro ? page.businesses.filter((business) => business.giro === giro) : page.businesses;
  const tenants = new Set(inGiro.map((business) => business.tenantId));
  return {
    search,
    openOnly,
    toggleOpenOnly: () => setOpenOnly((value) => !value),
    businesses: openOnly ? inGiro.filter((business) => business.status.open) : inGiro,
    popular: page.popular.filter((product) => tenants.has(product.tenantId)),
    picked,
    pick: setPicked,
    closeSheet: () => setPicked(null),
  };
}
