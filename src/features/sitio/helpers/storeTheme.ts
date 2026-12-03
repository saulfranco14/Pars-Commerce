import type { CSSProperties } from "react";

import {
  DEFAULT_STORE_THEME,
  STORE_THEMES,
} from "@/features/sitio/constants/storeThemes";
import { readableForeground } from "@/lib/readableForeground";

import type { StoreTheme } from "@/features/sitio/interfaces/storefront";

export function resolveStoreTheme(layoutVariant: string | null | undefined): StoreTheme {
  return (layoutVariant && STORE_THEMES[layoutVariant]) || DEFAULT_STORE_THEME;
}

export function buildStoreThemeStyle(theme: StoreTheme, accent: string): CSSProperties {
  return {
    ["--store-canvas" as string]: theme.canvas,
    ["--store-surface" as string]: theme.surface,
    ["--store-well" as string]: theme.well,
    ["--store-ink" as string]: theme.ink,
    ["--store-ink-2" as string]: theme.ink2,
    ["--store-hairline" as string]: theme.hairline,
    ["--store-radius" as string]: theme.radius,
    ["--store-display" as string]: theme.display,
    ["--accent" as string]: accent,
    ["--accent-foreground" as string]: readableForeground(accent),
    colorScheme: theme.dark ? "dark" : "light",
  };
}
