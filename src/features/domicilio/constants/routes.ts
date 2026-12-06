export const BUSINESSES_PATH = "/dashboard/plataforma/reparto/negocios";
export const businessPath = (tenantId: string, step?: string) => `${BUSINESSES_PATH}/${tenantId}${step ? `?paso=${step}` : ""}`;

const API = "/api/platform/reparto";
export const BUSINESSES_API = `${API}/negocios`;
export const businessApi = (tenantId: string) => `${BUSINESSES_API}/${tenantId}`;
export const businessProductsApi = (tenantId: string) => `${businessApi(tenantId)}/productos`;
export const bannerApi = (tenantId: string) => `${businessApi(tenantId)}/lona`;
export const zoneAtApi = (point: { lat: number; lng: number }) => `${API}/zonas?lat=${point.lat}&lng=${point.lng}`;
