import { readableForeground } from "@/lib/readableForeground";

import type { OpeningColors } from "@/types/opening";

const BRAND_BLUE = "#1f4fb8";
// The default accent is too light for white text over a whole screen.
const DEFAULT_ACCENT = "#3483fa";

/** Colors of the opening screens, from the store's own one. */
export function openingColors(themeColor: string | null | undefined): OpeningColors {
  const own = themeColor?.trim().toLowerCase();
  const color = own && /^#[0-9a-f]{6}$/.test(own) && own !== DEFAULT_ACCENT ? own : BRAND_BLUE;
  return { color, ink: readableForeground(color) };
}
