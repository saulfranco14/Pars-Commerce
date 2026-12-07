import type { BusinessHours } from "@/features/configuracion/interfaces/businessHours";
import type { NeighborBusiness, ZoneRef } from "@/features/domicilio/interfaces/neighborhood";

const SCHEMA_DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
const SCHEMA_TYPE: Record<string, string> = { tienda: "GroceryStore", panaderia: "Bakery", comida: "Restaurant" };

export interface Crumb {
  name: string;
  url: string;
}

export function breadcrumbJsonLd(crumbs: Crumb[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: crumbs.map((crumb, index) => ({ "@type": "ListItem", position: index + 1, name: crumb.name, item: crumb.url })),
  };
}

export function businessListJsonLd(name: string, businesses: NeighborBusiness[], urlOf: (business: NeighborBusiness) => string) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: businesses.map((business, index) => ({ "@type": "ListItem", position: index + 1, name: business.name, url: urlOf(business) })),
  };
}

function openingHours(hours: BusinessHours | null) {
  if (!hours) return undefined;
  if (hours.mode === "always") return [{ "@type": "OpeningHoursSpecification", dayOfWeek: SCHEMA_DAYS, opens: "00:00", closes: "23:59" }];
  return hours.days.flatMap((day, weekday) =>
    day.closed ? [] : day.ranges.map((range) => ({ "@type": "OpeningHoursSpecification", dayOfWeek: SCHEMA_DAYS[weekday], opens: range.open, closes: range.close })),
  );
}

/** Only what the business agreed to show: name, address, point and hours. No ratings. */
export function businessJsonLd(business: NeighborBusiness, zone: ZoneRef, hours: BusinessHours | null, url: string, baseUrl: string) {
  const image = business.coverUrl ?? business.logoUrl;
  return {
    "@context": "https://schema.org",
    "@type": SCHEMA_TYPE[business.giro] ?? "Store",
    name: business.name,
    url,
    ...(image ? { image: image.startsWith("/") ? `${baseUrl}${image}` : image } : {}),
    address: { "@type": "PostalAddress", streetAddress: business.addressText, addressLocality: `${zone.name}, ${zone.municipio}`, addressCountry: "MX" },
    geo: { "@type": "GeoCoordinates", latitude: business.lat, longitude: business.lng },
    openingHoursSpecification: openingHours(hours),
  };
}
