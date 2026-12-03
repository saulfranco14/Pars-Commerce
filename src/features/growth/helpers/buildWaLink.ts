/** wa.me wants the number without "+"; Mexican mobiles keep the 52 prefix. */
export function buildWaLink(phoneE164: string, text?: string): string {
  const digits = phoneE164.replace(/\D/g, "");
  return text ? `https://wa.me/${digits}?text=${encodeURIComponent(text)}` : `https://wa.me/${digits}`;
}

/** The route from where the phone is, not just a pin to look at. */
export function buildDirectionsLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/dir/?api=1&destination=${lat},${lng}`;
}

/** Street View at the business's point, to recognize the front before getting there. */
export function buildStreetViewLink(lat: number, lng: number): string {
  return `https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${lat},${lng}`;
}

/** Looks the name up around the point, where Google may have the exact spot and a newer phone. */
export function buildMapsNearbyLink(name: string, lat: number, lng: number): string {
  return `https://www.google.com/maps/search/${encodeURIComponent(name)}/@${lat},${lng},18z`;
}

/** Opens the business's own Maps listing, where the phone is often more current than DENUE's. */
export function buildMapsSearchLink(lead: { business_name: string; address: string | null; colonia: string | null; municipio: string }): string {
  const query = [lead.business_name, lead.address, lead.colonia, lead.municipio, "Estado de México"].filter(Boolean).join(", ");
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}`;
}
