"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { BUSINESSES_PATH, COURIERS_PATH, CUTS_PATH, DISPATCH_PATH, PAYMENTS_PATH, SETTINGS_PATH } from "@/features/domicilio/constants/routes";

const TABS = [
  { href: DISPATCH_PATH, label: "Pedidos" },
  { href: PAYMENTS_PATH, label: "Pagos" },
  { href: CUTS_PATH, label: "Cortes" },
  { href: BUSINESSES_PATH, label: "Negocios" },
  { href: COURIERS_PATH, label: "Repartidores" },
  { href: SETTINGS_PATH, label: "Ajustes" },
];

/** The sections of «A domicilio» for the Tlaco team. */
export function RepartoTabs() {
  const pathname = usePathname();
  return (
    <nav aria-label="A domicilio" className="-mx-1 flex gap-1 overflow-x-auto px-1">
      {TABS.map((tab) => {
        const on = pathname.startsWith(tab.href);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            aria-current={on ? "page" : undefined}
            className={`inline-flex min-h-11 shrink-0 items-center rounded-xl px-4 text-sm font-semibold transition-colors ${on ? "bg-accent/10 text-accent" : "text-muted-foreground hover:bg-border-soft/60 hover:text-foreground"}`}
          >
            {tab.label}
          </Link>
        );
      })}
    </nav>
  );
}
