import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";

import type { BusinessLogoProps } from "@/features/domicilio/interfaces/neighborComponents";

/** «Pollería Doña Leti» → «Leti». */
const shortName = (name: string) => name.trim().split(/\s+/).pop()?.slice(0, 6) ?? name.slice(0, 6);

/** Round logo, or the shop's short name on its own color. */
export function BusinessLogo({ name, logoUrl, color, className = "h-10 w-10 text-xs" }: BusinessLogoProps) {
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-surface font-bold text-white shadow-sm ${className}`}
      style={{ backgroundColor: color?.trim() || "#0f1c33" }}
      aria-hidden
    >
      {logoUrl ? <NeighborPhoto src={logoUrl} alt="" sizes="64px" /> : shortName(name)}
    </span>
  );
}
