"use client";

import Link from "next/link";
import { ChevronRight, ShoppingBasket } from "lucide-react";

import { useNeighborList } from "@/features/domicilio/hooks/useNeighborList";

import { neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { LIST_PATH } from "@/features/domicilio/constants/routes";
import { formatPesos } from "@/features/qr/helpers/format";

/** «Mi lista · 3 negocios $246», pinned at the bottom while the list has something. */
export function ListBar() {
  const { list } = useNeighborList();
  if (list.count === 0) return null;
  const shops = list.businesses.length;
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
      <div className={`${neighborPage} max-w-xl`}>
        <Link
          href={LIST_PATH}
          className="pointer-events-auto flex min-h-14 items-center gap-3 rounded-2xl bg-accent px-4 text-accent-foreground shadow-lg shadow-accent/25 transition-transform active:scale-[0.99]"
        >
          <ShoppingBasket className="h-5 w-5 shrink-0" aria-hidden />
          <span className="flex-1 text-sm font-bold">
            Mi lista · {shops} {shops === 1 ? "negocio" : "negocios"}
          </span>
          <span className="text-lg font-bold tabular-nums">{formatPesos(list.total)}</span>
          <ChevronRight className="h-5 w-5 shrink-0" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
