"use client";

import { useEffect, useState } from "react";
import { Search } from "lucide-react";

import { adminActionButtonIcon } from "@/components/admin/actionButtonClasses";
import { NewLeadSheet } from "@/features/growth/components/admin/NewLeadSheet";
import { LeadSearchPanel } from "@/features/growth/components/admin/search/LeadSearchPanel";

import type { LeadSearchProps } from "@/features/growth/interfaces/leadSearch";

function isTyping(target: EventTarget | null): boolean {
  return target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName));
}

/** Finds any business from any prospecting screen; «/» opens it on a computer. */
export function LeadSearch({ compactOnPhone = false, placeholder = "Busca un negocio: nombre, calle, colonia o teléfono", className = "" }: LeadSearchProps) {
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState<string | null>(null);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey || isTyping(event.target)) return;
      event.preventDefault();
      setOpen(true);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <div className={className}>
      {compactOnPhone ? (
        <button type="button" onClick={() => setOpen(true)} aria-label="Buscar otro negocio" className={`${adminActionButtonIcon} md:hidden`}><Search className="h-4.5 w-4.5" aria-hidden /></button>
      ) : null}
      <button
        type="button"
        onClick={() => setOpen(true)}
        className={`${compactOnPhone ? "hidden md:flex" : "flex"} min-h-12 w-full cursor-text items-center gap-2.5 rounded-2xl border border-border bg-surface px-3.5 text-left text-[15px] text-muted-foreground transition-colors hover:border-accent/50 focus-visible:outline-2 focus-visible:outline-accent`}
      >
        <Search className="h-4.5 w-4.5 shrink-0" aria-hidden />
        <span className="min-w-0 flex-1 truncate">{placeholder}</span>
        <kbd aria-hidden className="hidden rounded-md border border-border px-2 py-0.5 text-xs font-semibold lg:inline">/</kbd>
      </button>
      {open ? <LeadSearchPanel onClose={() => setOpen(false)} onAdd={(name) => { setOpen(false); setAdding(name); }} /> : null}
      <NewLeadSheet isOpen={adding !== null} initialName={adding ?? ""} onClose={() => setAdding(null)} />
    </div>
  );
}
