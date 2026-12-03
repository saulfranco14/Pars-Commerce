"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Banknote,
  ClipboardList,
  Home,
  ListChecks,
  MoreHorizontal,
  Package,
} from "lucide-react";

import { useActiveTenant, useCanOpenSection } from "@/stores/useTenantStore";

import { bottomNavItems } from "@/components/layout/bottomNavItems";

import type { BottomNavProps, BottomNavSection } from "@/types/navigation";
import type { LucideIcon } from "lucide-react";

const ICONS: Record<BottomNavSection, LucideIcon> = {
  inicio: Home,
  operacion: ListChecks,
  productos: Package,
  ordenes: ClipboardList,
  prestamos: Banknote,
};

const itemClass =
  "flex min-w-0 flex-1 flex-col items-center justify-center gap-1.5 px-2 py-3 text-xs font-medium leading-tight transition-colors";
const iconBox = "relative inline-flex transition-transform duration-150 active:scale-90";

export function BottomNav({ onMoreClick, ordersBadgeCount = 0 }: BottomNavProps) {
  const pathname = usePathname();
  const slug = useActiveTenant()?.slug ?? null;
  const canOpen = useCanOpenSection();

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-30 flex rounded-t-2xl border-t border-border bg-surface shadow-[0_-2px_12px_rgba(0,0,0,0.06)] md:hidden"
      style={{
        paddingBottom: "max(0.5rem, env(safe-area-inset-bottom))",
        paddingLeft: "max(1rem, env(safe-area-inset-left))",
        paddingRight: "max(1rem, env(safe-area-inset-right))",
      }}
      aria-label="Navegación principal"
    >
      {bottomNavItems(slug, pathname, canOpen).map(({ section, label, href, active }) => {
        const Icon = ICONS[section];
        const badge = section === "ordenes" ? ordersBadgeCount : 0;
        return (
          <Link
            key={section}
            href={href}
            className={`${itemClass} ${active ? "text-accent" : "text-muted-foreground"}`}
            aria-current={active ? "page" : undefined}
          >
            <span className={iconBox}>
              <Icon className="h-6 w-6 shrink-0" aria-hidden />
              {badge > 0 && (
                <span
                  className="absolute -right-1.5 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[10px] font-bold text-accent-foreground"
                  aria-label={`${badge} pendientes`}
                >
                  {badge > 99 ? "99+" : badge}
                </span>
              )}
            </span>
            {label}
          </Link>
        );
      })}
      <button
        type="button"
        onClick={onMoreClick}
        className={`${itemClass} cursor-pointer text-muted-foreground`}
        aria-label="Más opciones"
      >
        <span className={iconBox}>
          <MoreHorizontal className="h-6 w-6 shrink-0" aria-hidden />
        </span>
        Más
      </button>
    </nav>
  );
}
