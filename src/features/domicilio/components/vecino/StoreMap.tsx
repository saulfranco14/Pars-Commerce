"use client";

import dynamic from "next/dynamic";

import type { StoreMapProps } from "@/features/domicilio/interfaces/neighborComponents";

const PlaceMap = dynamic(() => import("@/features/growth/components/PlaceMap"), { ssr: false, loading: () => <div className="h-full w-full animate-pulse bg-border-soft/60" /> });

/** Where the business is, without moving the pin. */
export function StoreMap({ lat, lng, label }: StoreMapProps) {
  return <PlaceMap pins={[{ id: "negocio", lat, lng, active: true }]} ariaLabel={label} className="h-48 rounded-2xl lg:h-64" />;
}
