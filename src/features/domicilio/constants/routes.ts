export const BUSINESSES_PATH = "/dashboard/plataforma/reparto/negocios";
export const businessPath = (tenantId: string, step?: string) => `${BUSINESSES_PATH}/${tenantId}${step ? `?paso=${step}` : ""}`;

const API = "/api/platform/reparto";
export const BUSINESSES_API = `${API}/negocios`;
export const businessApi = (tenantId: string) => `${BUSINESSES_API}/${tenantId}`;
export const businessProductsApi = (tenantId: string) => `${businessApi(tenantId)}/productos`;
export const bannerApi = (tenantId: string) => `${businessApi(tenantId)}/lona`;
export const zoneAtApi = (point: { lat: number; lng: number }) => `${API}/zonas?lat=${point.lat}&lng=${point.lng}`;

export const DOMICILIO_PATH = "/a-domicilio";
export const municipioPath = (municipio: string) => `${DOMICILIO_PATH}/${municipio}`;
export const zonePath = (municipio: string, zone: string) => `${municipioPath(municipio)}/${zone}`;
export const giroPath = (municipio: string, zone: string, giro: string) => `${zonePath(municipio, zone)}/${giro}`;
export const storePath = (siteSlug: string) => `${DOMICILIO_PATH}/negocio/${siteSlug}`;
export const storeInfoPath = (siteSlug: string) => `${storePath(siteSlug)}/info`;
export const MISSING_PATH = `${DOMICILIO_PATH}/falta`;
export const LIST_PATH = "/mandado";

export const LIST_API = "/api/domicilio/lista";
export const MISSING_API = "/api/domicilio/falta";
export const searchApi = (zoneId: string, query: string) => `/api/domicilio/buscar?zona=${zoneId}&q=${encodeURIComponent(query)}`;
