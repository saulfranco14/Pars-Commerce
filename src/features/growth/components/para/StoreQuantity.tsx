"use client";

import { Minus, Plus } from "lucide-react";

const round = "flex shrink-0 cursor-pointer items-center justify-center rounded-full transition active:scale-95 focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-(--shop)";

/** «+» like any store; once there is one, also «−» and how many. */
export function StoreQuantity({ name, quantity, big = false, onChange }: { name: string; quantity: number; big?: boolean; onChange: (by: 1 | -1) => void }) {
  return (
    <div className="flex shrink-0 items-center gap-2">
      {quantity > 0 ? (
        <>
          <button type="button" onClick={() => onChange(-1)} aria-label={`Quitar ${name}`} className={`${round} h-11 w-11 bg-[#f0f0f3] text-[#1d1d1f]`}>
            <Minus className="h-5 w-5" strokeWidth={2.5} aria-hidden />
          </button>
          <span aria-live="polite" className="min-w-6 text-center text-xl font-extrabold tabular-nums">{quantity}</span>
        </>
      ) : null}
      <button type="button" onClick={() => onChange(1)} aria-label={`Agregar ${name}`} className={`${round} ${big ? "h-13 w-13" : "h-11 w-11"} bg-(--shop) text-white`}>
        <Plus className={big ? "h-6 w-6" : "h-5 w-5"} strokeWidth={2.5} aria-hidden />
      </button>
    </div>
  );
}
