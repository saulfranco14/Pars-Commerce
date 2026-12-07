"use client";

import Link from "next/link";
import { ShoppingBasket } from "lucide-react";

import { useNeighborList } from "@/features/domicilio/hooks/useNeighborList";
import { adminActionButtonIcon } from "@/components/admin/actionButtonClasses";

import { LIST_PATH } from "@/features/domicilio/constants/routes";

/** The basket in the top bar, with how many products the list has. */
export function ListButton() {
  const { list } = useNeighborList();
  return (
    <Link href={LIST_PATH} aria-label={`Mi lista, ${list.count} productos`} className={`${adminActionButtonIcon} relative rounded-full`}>
      <ShoppingBasket className="h-5 w-5" aria-hidden />
      {list.count > 0 ? (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent px-1 text-[11px] font-bold text-accent-foreground tabular-nums">{list.count}</span>
      ) : null}
    </Link>
  );
}
