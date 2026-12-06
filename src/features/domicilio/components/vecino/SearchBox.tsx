"use client";

import { Search, X } from "lucide-react";

import type { SearchBoxProps } from "@/features/domicilio/interfaces/neighborComponents";

/** The pill search of the top bar. */
export function SearchBox({ value, onChange, placeholder }: SearchBoxProps) {
  return (
    <label className="flex min-h-11 items-center gap-2 rounded-full bg-border-soft/70 px-4 focus-within:ring-2 focus-within:ring-accent/50">
      <Search className="h-4 w-4 shrink-0 text-muted-foreground" aria-hidden />
      <input
        type="search"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={placeholder}
        className="min-w-0 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground [&::-webkit-search-cancel-button]:hidden"
      />
      {value ? (
        <button type="button" onClick={() => onChange("")} aria-label="Borrar búsqueda" className="-mr-2 flex h-11 w-11 cursor-pointer items-center justify-center text-muted-foreground">
          <X className="h-4 w-4" aria-hidden />
        </button>
      ) : null}
    </label>
  );
}
