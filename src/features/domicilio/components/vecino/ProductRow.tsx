"use client";

import { Plus } from "lucide-react";

import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";

import { plusOnPhoto } from "@/features/domicilio/constants/neighborClasses";
import { priceTag } from "@/features/domicilio/helpers/listLine";
import { choicesPhrase } from "@/features/domicilio/helpers/productSale";

import type { ProductRowProps } from "@/features/domicilio/interfaces/neighborComponents";

/** One product of a business page: name, price, how it comes, and its photo with «+». */
export function ProductRow({ product, onPick }: ProductRowProps) {
  const detail = product.description || choicesPhrase(product.sale);
  return (
    <article className="relative flex min-h-28 items-center gap-3 py-3">
      <button type="button" onClick={() => onPick(product)} className="absolute inset-0 cursor-pointer" aria-label={`Ver ${product.name}`} />
      <div className="grid min-w-0 flex-1 gap-0.5">
        <h3 className="text-base font-bold text-foreground">{product.name}</h3>
        <p className="text-sm font-semibold tabular-nums text-foreground">{priceTag(product.price, product.sale)}</p>
        {detail ? <p className="line-clamp-2 text-xs text-muted-foreground">{detail}</p> : null}
      </div>
      <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-border-soft">
        {product.imageUrl ? <NeighborPhoto src={product.imageUrl} alt="" sizes="96px" /> : null}
        <button type="button" onClick={() => onPick(product)} className={`${plusOnPhoto} bottom-1 right-1`} aria-label={`Agregar ${product.name}`}>
          <Plus className="h-4 w-4" aria-hidden />
        </button>
      </div>
    </article>
  );
}
