import Link from "next/link";
import { ChevronRight, Store } from "lucide-react";

import { MISSING_PATH } from "@/features/domicilio/constants/routes";

import type { MissingBusinessCardProps } from "@/features/domicilio/interfaces/neighborComponents";

/** «¿Falta tu negocio?»: the neighbor says which, the team visits it. */
export function MissingBusinessCard({ zoneId }: MissingBusinessCardProps) {
  return (
    <Link href={`${MISSING_PATH}?zona=${zoneId}`} className="flex min-h-20 items-center gap-3 rounded-2xl bg-coin/10 p-4 transition-colors hover:bg-coin/15">
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-surface text-coin-ink">
        <Store className="h-5 w-5" aria-hidden />
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="text-base font-bold text-foreground">¿Falta tu negocio?</span>
        <span className="text-sm text-muted-foreground">Dinos cuál y lo vamos a visitar.</span>
      </span>
      <ChevronRight className="h-5 w-5 shrink-0 text-muted-foreground" aria-hidden />
    </Link>
  );
}
