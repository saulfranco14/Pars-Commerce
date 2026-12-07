import Image from "next/image";
import Link from "next/link";
import { ChevronDown, ChevronLeft } from "lucide-react";

import { ListButton } from "@/features/domicilio/components/vecino/ListButton";
import { adminActionButtonIcon } from "@/components/admin/actionButtonClasses";

import { neighborPage } from "@/features/domicilio/constants/neighborClasses";
import { DOMICILIO_PATH } from "@/features/domicilio/constants/routes";

import type { NeighborHeaderProps } from "@/features/domicilio/interfaces/neighborComponents";

/** White top bar: where it delivers or a back arrow, the search when there is one, and the list. */
export function NeighborHeader({ zone, backHref, onBack, title, hideList, action, children }: NeighborHeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-border-soft bg-surface/95 backdrop-blur">
      <div className={`${neighborPage} flex flex-wrap items-center gap-x-3 gap-y-2 py-2`}>
        {onBack ? (
          <button type="button" onClick={onBack} aria-label="Atrás" className={`${adminActionButtonIcon} rounded-full`}>
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </button>
        ) : backHref ? (
          <Link href={backHref} aria-label="Atrás" className={`${adminActionButtonIcon} rounded-full`}>
            <ChevronLeft className="h-5 w-5" aria-hidden />
          </Link>
        ) : (
          <Link href={DOMICILIO_PATH} className="hidden shrink-0 lg:block" aria-label="Tlaco a domicilio">
            <Image src="/tlaco-logo.svg" alt="" width={84} height={28} priority />
          </Link>
        )}
        {zone ? (
          <Link href={DOMICILIO_PATH} className="flex min-h-11 min-w-0 flex-1 flex-col justify-center lg:flex-none">
            <span className="text-xs text-muted-foreground">Entregar en</span>
            <span className="flex items-center gap-1 truncate text-base font-bold text-foreground">
              {zone.name}
              <ChevronDown className="h-4 w-4 shrink-0" aria-hidden />
            </span>
          </Link>
        ) : (
          <p className="min-w-0 flex-1 truncate text-center text-base font-bold text-foreground">{title}</p>
        )}
        {children ? <div className="order-last w-full lg:order-none lg:w-auto lg:flex-1">{children}</div> : null}
        {action ? (
          <div className="ml-auto">{action}</div>
        ) : hideList ? (
          <span className="w-11 shrink-0" aria-hidden />
        ) : (
          <div className="ml-auto">
            <ListButton />
          </div>
        )}
      </div>
    </header>
  );
}
