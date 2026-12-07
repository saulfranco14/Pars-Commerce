"use client";

import { Plus } from "lucide-react";

import { BusinessLogo } from "@/features/domicilio/components/vecino/BusinessLogo";
import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";

import { plusOnPhoto } from "@/features/domicilio/constants/neighborClasses";
import { formatPesos } from "@/features/qr/helpers/format";

import type { ProductTileProps } from "@/features/domicilio/interfaces/neighborComponents";

/** «Lo más pedido»: photo, price and whose it is. */
export function ProductTile({ product, onPick }: ProductTileProps) {
  const pick = () => onPick({ product, businessName: product.businessName });
  return (
    <article className="grid gap-1.5">
      <div className="relative aspect-square overflow-hidden rounded-2xl bg-border-soft">
        <button type="button" onClick={pick} className="absolute inset-0 cursor-pointer" aria-label={`Ver ${product.name}`}>
          {product.imageUrl ? <NeighborPhoto src={product.imageUrl} alt={product.name} sizes="(max-width: 640px) 50vw, 200px" /> : null}
        </button>
        <button type="button" onClick={pick} className={plusOnPhoto} aria-label={`Agregar ${product.name}`}>
          <Plus className="h-5 w-5" aria-hidden />
        </button>
      </div>
      <p className="text-base font-bold tabular-nums text-foreground">{formatPesos(product.price)}</p>
      <p className="line-clamp-2 text-sm text-foreground">
        {product.name}
        {product.sale.sold_by === "kilo" ? ", el kilo" : ""}
      </p>
      <p className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
        <BusinessLogo name={product.businessName} logoUrl={product.businessLogoUrl} color={product.businessColor} className="h-5 w-5 border text-[7px]" />
        <span className="truncate">{product.businessName}</span>
      </p>
    </article>
  );
}
