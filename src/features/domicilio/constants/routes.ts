export const BUSINESSES_PATH = "/dashboard/plataforma/reparto/negocios";
export const businessPath = (tenantId: string, step?: string) => `${BUSINESSES_PATH}/${tenantId}${step ? `?paso=${step}` : ""}`;

const API = "/api/platform/reparto";
export const BUSINESSES_API = `${API}/negocios`;
export const businessApi = (tenantId: string) => `${BUSINESSES_API}/${tenantId}`;
export const businessProductsApi = (tenantId: string) => `${businessApi(tenantId)}/productos`;
export const bannerApi = (tenantId: string) => `${businessApi(tenantId)}/lona`;
export const ZONES_API = `${API}/zonas`;
export const zoneAtApi = (point: { lat: number; lng: number }) => `${ZONES_API}?lat=${point.lat}&lng=${point.lng}`;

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

export const CHECKOUT_PATH = `${LIST_PATH}/pedir`;
export const SAVED_LISTS_PATH = `${LIST_PATH}/listas`;
export const requestPath = (token: string) => `${LIST_PATH}/${token}`;
export const supplyPath = (token: string) => `/surtir/${token}`;
export const COURIER_JOIN_PATH = "/repartidores";
export const COURIER_PATH = "/reparto";
export const DISPATCH_PATH = "/dashboard/plataforma/reparto/pedidos";
export const COURIERS_PATH = "/dashboard/plataforma/reparto/repartidores";

export const CHECKOUT_API = "/api/domicilio/pedir";
export const PROFILE_API = "/api/domicilio/datos";
export const ADDRESSES_API = "/api/domicilio/direcciones";
export const EXTRAS_API = "/api/domicilio/mis";
export const trackingApi = (token: string) => `/api/domicilio/pedido/${token}`;
export const supplyApi = (token: string) => `/api/domicilio/surtir/${token}`;
export const COURIER_JOIN_API = "/api/repartidores";
export const COURIER_API = "/api/reparto";
export const COURIER_CLOSE_API = `${COURIER_API}/corte`;
export const courierRequestApi = (id: string) => `${COURIER_API}/pedidos/${id}`;
export const DISPATCH_API = `${API}/pedidos`;
export const dispatchRequestApi = (id: string) => `${DISPATCH_API}/${id}`;
export const COURIERS_API = `${API}/repartidores`;
export const courierAdminApi = (userId: string) => `${COURIERS_API}/${userId}`;
export const sealRollApi = (userId: string) => `${courierAdminApi(userId)}/sellos`;
export const applicationApi = (id: string) => `${API}/solicitudes/${id}`;
export const PAYMENTS_PATH = "/dashboard/plataforma/reparto/pagos";
export const CUTS_PATH = "/dashboard/plataforma/reparto/cortes";
export const SETTINGS_PATH = "/dashboard/plataforma/reparto/ajustes";
export const PAYMENTS_API = `${API}/pagos`;
export const paymentApi = (id: string) => `${PAYMENTS_API}/${id}`;
export const CREDIT_API = `${API}/saldo`;
export const CUTS_API = `${API}/cortes`;
export const cutApi = (id: string) => `${CUTS_API}/${id}`;
export const SETTINGS_API = `${API}/ajustes`;
export const zoneSettingsApi = (id: string) => `${SETTINGS_API}/${id}`;
