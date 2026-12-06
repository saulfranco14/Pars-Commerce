"use client";

import Link from "next/link";
import { SearchX } from "lucide-react";

import { BusinessCard } from "@/features/domicilio/components/vecino/BusinessCard";
import { ProductTile } from "@/features/domicilio/components/vecino/ProductTile";
import { EmptyState } from "@/components/admin/EmptyState";
import { pageSecondaryAction } from "@/components/admin/actionButtonClasses";
import { LoadingBlock } from "@/components/ui/LoadingBlock";
import { Notification } from "@/components/ui/Notification";

import { neighborSectionTitle } from "@/features/domicilio/constants/neighborClasses";
import { MISSING_PATH } from "@/features/domicilio/constants/routes";

import type { ZoneSearchResultsProps } from "@/features/domicilio/interfaces/neighborComponents";

/** What the search found: products first, then shops. */
export function ZoneSearchResults({ results, isLoading, error, query, zoneId, onPick }: ZoneSearchResultsProps) {
  if (error) return <Notification tone="error" message={error} />;
  if (!results) return isLoading ? <LoadingBlock variant="skeleton" /> : null;
  if (results.products.length === 0 && results.businesses.length === 0) {
    return (
      <EmptyState
        icon={SearchX}
        title={`No encontramos «${query}»`}
        description="Prueba con otra palabra o dinos qué negocio te falta."
        action={
          <Link href={`${MISSING_PATH}?zona=${zoneId}`} className={pageSecondaryAction}>
            Avisar
          </Link>
        }
      />
    );
  }
  return (
    <div className={`grid gap-8 ${isLoading ? "opacity-60" : ""}`} aria-busy={isLoading}>
      {results.products.length ? (
        <section className="grid gap-3">
          <h2 className={neighborSectionTitle}>Productos</h2>
          <div className="grid grid-cols-2 gap-x-3 gap-y-5 sm:grid-cols-4 lg:grid-cols-6">
            {results.products.map((product) => (
              <ProductTile key={product.id} product={product} onPick={onPick} />
            ))}
          </div>
        </section>
      ) : null}
      {results.businesses.length ? (
        <section className="grid gap-3">
          <h2 className={neighborSectionTitle}>Negocios</h2>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {results.businesses.map((business) => (
              <BusinessCard key={business.tenantId} business={business} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
