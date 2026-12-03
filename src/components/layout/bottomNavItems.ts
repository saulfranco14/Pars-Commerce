import type { BottomNavItem, BottomNavSection } from "@/types/navigation";

const LABELS: Record<BottomNavSection, string> = {
  inicio: "Inicio",
  operacion: "Mi trabajo",
  productos: "Productos",
  ordenes: "Órdenes",
  prestamos: "Préstamos",
};

/** Tabs of the phone bar for a role. «Mi trabajo» is the main screen only of who can't open the home. */
export function bottomNavItems(
  slug: string | null,
  pathname: string,
  canOpen: (section: string) => boolean,
): BottomNavItem[] {
  const base = slug ? `/dashboard/${slug}` : "/dashboard";
  const operates = canOpen("operacion");
  const sections: BottomNavSection[] = [];
  if (canOpen("inicio")) sections.push("inicio");
  if (slug) {
    if (operates && !canOpen("inicio")) sections.push("operacion");
    if (canOpen("productos")) sections.push("productos");
    if (canOpen("ordenes")) sections.push("ordenes");
    if (canOpen("prestamos") && !operates) sections.push("prestamos");
  }
  return sections.map((section) => {
    const href = section === "inicio" ? "/dashboard" : `${base}/${section}`;
    const active =
      section === "inicio"
        ? pathname === "/dashboard" || pathname === base
        : pathname === href || pathname.startsWith(`${href}/`);
    return { section, label: LABELS[section], href, active };
  });
}
