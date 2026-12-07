"use client";

import { useState } from "react";

import { useNeighborExtras } from "@/features/domicilio/hooks/useNeighborExtras";
import { useZoneSearch } from "@/features/domicilio/hooks/useZoneSearch";

import type { PickedProduct } from "@/features/domicilio/interfaces/neighborComponents";
import type { ZonePage } from "@/features/domicilio/interfaces/neighborhood";

/** The zone home: what is open, the search and which product sheet is up. */
export function useZoneHome(page: ZonePage, giro: string | null) {
  const search = useZoneSearch(page.zone.id);
  const extras = useNeighborExtras();
  const [openOnly, setOpenOnly] = useState(false);
  const [mineOnly, setMineOnly] = useState(false);
  const [picked, setPicked] = useState<PickedProduct | null>(null);
  const inGiro = giro ? page.businesses.filter((business) => business.giro === giro) : page.businesses;
  const tenants = new Set(inGiro.map((business) => business.tenantId));
  const mine = mineOnly ? inGiro.filter((business) => extras.favorites.includes(business.tenantId)) : inGiro;
  return {
    search,
    openOnly,
    toggleOpenOnly: () => setOpenOnly((value) => !value),
    extras,
    hasFavorites: inGiro.some((business) => extras.favorites.includes(business.tenantId)),
    mineOnly,
    toggleMineOnly: () => setMineOnly((value) => !value),
    businesses: openOnly ? mine.filter((business) => business.status.open) : mine,
    popular: page.popular.filter((product) => tenants.has(product.tenantId)),
    picked,
    pick: setPicked,
    closeSheet: () => setPicked(null),
  };
}
