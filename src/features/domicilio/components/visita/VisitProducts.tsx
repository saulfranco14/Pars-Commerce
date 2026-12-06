"use client";

import { useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ListChecks, Package, Pencil, Plus, Search } from "lucide-react";

import { adminActionButtonIcon, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { FormInput } from "@/components/ui/FormInput";
import { ProductSaleSheet } from "@/features/domicilio/components/visita/ProductSaleSheet";
import { VisitHeader } from "@/features/domicilio/components/visita/VisitHeader";

import { businessPath } from "@/features/domicilio/constants/routes";
import { visitCard, visitFooter, visitNext } from "@/features/domicilio/constants/visitClasses";
import { SUGGESTED_PRODUCTS } from "@/features/domicilio/helpers/publishChecklist";
import { formatCurrency } from "@/features/qr/helpers/format";

import type { BusinessProduct } from "@/features/domicilio/interfaces/business";
import type { VisitProductsProps } from "@/features/domicilio/interfaces/visitComponents";

const SEARCH_FROM = 15;

/** A03: the starter catalog corrected with the owner, price by price. */
export function VisitProducts({ business, products, onSave }: VisitProductsProps) {
  const [editing, setEditing] = useState<BusinessProduct | "nuevo" | null>(null);
  const [query, setQuery] = useState("");
  const forSale = products.filter((product) => product.isPublic && product.price > 0).length;
  const shown = useMemo(() => {
    const needle = query.trim().toLowerCase();
    return needle ? products.filter((product) => product.name.toLowerCase().includes(needle)) : products;
  }, [products, query]);

  return (
    <div className="mx-auto grid w-full max-w-lg gap-5">
      <VisitHeader step={3} title="¿Qué vende?" backHref={businessPath(business.tenant_id, "como")} />
      <p className="text-sm text-muted-foreground">Revisa con el dueño el precio de lo que más pide la gente. Apaga lo que no tiene.</p>

      {products.length >= SEARCH_FROM ? <FormInput label="Buscar" icon={Search} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Nombre del producto" /> : null}

      <ul className="grid divide-y divide-border-soft rounded-2xl border border-border bg-surface">
        {shown.map((product) => (
          <li key={product.id} className="flex items-center gap-3 p-3">
            <span className="relative flex h-13 w-13 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-border-soft">
              {product.imageUrl ? <Image src={product.imageUrl} alt="" fill sizes="52px" className="object-cover" /> : <Package className="h-6 w-6 text-muted-foreground" aria-hidden />}
            </span>
            <span className="grid min-w-0 flex-1 gap-0.5">
              <span className={`truncate font-semibold ${product.isPublic ? "text-foreground" : "text-muted-foreground line-through"}`}>{product.name}</span>
              <span className="truncate text-xs text-muted-foreground">{product.sale.specs.map((group) => group.label).join(" · ") || (product.isPublic ? "" : "No está a la venta")}</span>
            </span>
            <span className="whitespace-nowrap text-sm font-bold tabular-nums text-foreground">
              {formatCurrency(product.price)}
              {product.sale.sold_by === "kilo" ? <span className="font-medium text-muted-foreground"> kg</span> : null}
            </span>
            <button type="button" onClick={() => setEditing(product)} aria-label={`Editar ${product.name}`} className={adminActionButtonIcon}>
              <Pencil className="h-4 w-4" aria-hidden />
            </button>
          </li>
        ))}
        {shown.length === 0 ? <li className="p-4 text-sm text-muted-foreground">{query ? "Ningún producto se llama así." : "Todavía no tiene productos."}</li> : null}
      </ul>

      <button type="button" onClick={() => setEditing("nuevo")} className={`${adminActionButtonSecondary} w-full`}>
        <Plus className="h-4 w-4" aria-hidden />
        Agregar
      </button>

      <div className={`${visitCard} flex items-center gap-3`}>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
          <ListChecks className="h-5 w-5" aria-hidden />
        </span>
        <span className="grid gap-0.5">
          <span className="font-semibold text-foreground">
            {forSale} de {SUGGESTED_PRODUCTS} productos
          </span>
          <span className="text-sm text-muted-foreground">Con {SUGGESTED_PRODUCTS} ya se ve completo.</span>
        </span>
      </div>

      <div className={visitFooter}>
        {forSale > 0 ? (
          <Link href={businessPath(business.tenant_id, "permiso")} className={visitNext}>
            Siguiente
          </Link>
        ) : (
          <button type="button" disabled className={visitNext}>
            Siguiente
          </button>
        )}
      </div>

      <ProductSaleSheet tenantId={business.tenant_id} product={editing === "nuevo" ? null : editing} isOpen={editing !== null} onClose={() => setEditing(null)} onSave={onSave} />
    </div>
  );
}
