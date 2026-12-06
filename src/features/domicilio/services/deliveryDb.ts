/* eslint-disable @typescript-eslint/no-explicit-any -- delivery tables are not in the generated Supabase types yet. */
import type { ServiceError, ServiceResult } from "@/features/qr/services/tablePaymentService";

export type DeliveryDb = {
  from: (table: string) => any;
  rpc: (fn: string, args?: Record<string, unknown>) => any;
  storage: { from: (bucket: string) => any };
};

export function deliveryDb(admin: unknown): DeliveryDb {
  return admin as DeliveryDb;
}

/** Master switch: without it nobody sees a page or places a request. */
export function isDeliveryEnabled(): boolean {
  return process.env.DELIVERY_ENABLED === "true";
}

const MESSAGES: Record<string, [ServiceError["code"], string]> = {
  DELIVERY_NOT_FOUND: ["not_found", "No encontramos este pedido."],
  DELIVERY_WRONG_STATE: ["conflict", "Este pedido ya cambió. Actualiza la pantalla."],
  DELIVERY_FORBIDDEN: ["forbidden", "No puedes hacer esto."],
  DELIVERY_ZONE_CLOSED: ["conflict", "Ahora no estamos entregando en esta colonia."],
  DELIVERY_OUT_OF_ZONE: ["conflict", "Aún no llegamos a esa dirección."],
  DELIVERY_PAYMENT_OFF: ["conflict", "Esa forma de pago no está disponible."],
  DELIVERY_PHONE_BLOCKED: ["forbidden", "No podemos recibir pedidos de este teléfono. Llámanos."],
  DELIVERY_CART_NOT_FOUND: ["not_found", "Tu lista ya no está. Vuelve a armarla."],
  DELIVERY_CART_HAS_PLAN: ["conflict", "Las suscripciones se contratan en la tienda del negocio."],
  DELIVERY_CART_EMPTY: ["validation", "Tu lista está vacía."],
  DELIVERY_BUSINESS_CLOSED: ["conflict", "Uno de los negocios de tu lista ya no está recibiendo pedidos."],
  DELIVERY_PRODUCT_GONE: ["conflict", "Un producto de tu lista ya no está a la venta."],
  DELIVERY_CASH_SHORT: ["validation", "La cantidad con la que pagas no alcanza."],
  DELIVERY_ALREADY_ACTIVE: ["conflict", "Ya tienes un pedido en camino. Espera a que llegue para hacer otro."],
  DELIVERY_NOT_PAID: ["conflict", "Falta confirmar el pago de este pedido."],
  DELIVERY_COURIER_INACTIVE: ["forbidden", "Esta persona no puede entregar por ahora."],
  DELIVERY_FLOAT_LIMIT: ["validation", "El fondo pasa del máximo permitido."],
  DELIVERY_SHIFT_OPEN: ["conflict", "Esta persona ya tiene un turno abierto."],
  DELIVERY_SHIFT_BUSY: ["conflict", "Termina tus entregas antes de cerrar el turno."],
  DELIVERY_REASON_REQUIRED: ["validation", "El dinero no cuadra. Cuéntanos qué pasó."],
  DELIVERY_ALREADY_TAKEN: ["conflict", "Alguien más ya lleva este pedido."],
  DELIVERY_NO_SHIFT: ["conflict", "Esta persona no tiene turno abierto en la zona."],
  DELIVERY_COURIER_BUSY: ["conflict", "Esta persona ya lleva todos los pedidos que puede."],
  DELIVERY_VEHICLE_HOURS: ["conflict", "A esta hora no se puede repartir con ese vehículo."],
  DELIVERY_TRIP_FULL: ["conflict", "Ya no le caben más negocios en este viaje."],
  DELIVERY_FUND_SHORT: ["conflict", "El fondo no alcanza para comprar este pedido."],
  DELIVERY_ALREADY_BOUGHT: ["conflict", "Ya se compró una parte. Elige qué hacer con ella."],
  DELIVERY_ITEM_MISSING: ["validation", "Marca cada producto como comprado o como que no hay."],
  DELIVERY_CODE_LOCKED: ["conflict", "Se acabaron los intentos. Llama a Tlaco."],
  DELIVERY_PHOTO_REQUIRED: ["validation", "Toma la foto de la puerta antes de irte."],
  DELIVERY_TOO_LATE: ["conflict", "Tu pedido ya va en camino. Llámanos para ayudarte."],
  DELIVERY_SEALS_OVERLAP: ["conflict", "Esos folios ya están en otro rollo."],
  DELIVERY_SEAL_INVALID: ["validation", "Escribe el folio como viene en el sello, por ejemplo A-416."],
  DELIVERY_SEAL_NOT_YOURS: ["conflict", "Ese sello no es de tu rollo."],
  DELIVERY_SEAL_FAR: ["conflict", "Sella la bolsa en el negocio, frente a quien te la da."],
  DELIVERY_SEAL_USED: ["conflict", "Ese sello ya se usó. Pega otro."],
  DELIVERY_SEALS_LEFT: ["conflict", "Todavía tienes sellos. Pega uno."],
  DELIVERY_SELFIE_REQUIRED: ["validation", "Toma tu foto para empezar."],
  DELIVERY_FEW_SEALS: ["conflict", "Te quedan menos de 10 sellos. Pide otro rollo para empezar."],
  DELIVERY_COURIER_PAUSED: ["conflict", "Esta persona está en pausa."],
  DELIVERY_NO_SEALS: ["conflict", "Esta persona ya no tiene sellos."],
  DELIVERY_TIP_INVALID: ["validation", "La propina va de $0 a $1,000."],
  DELIVERY_PAYMENT_IN_REVIEW: ["conflict", "Ya estamos revisando tu transferencia."],
  DELIVERY_PROOF_REQUIRED: ["validation", "Sube la foto de tu comprobante."],
  DELIVERY_AMOUNT_INVALID: ["validation", "Revisa la cantidad."],
};

interface DbError {
  message: string;
  details?: string | null;
}

/** Turns a DELIVERY_* error into what the person reads; anything unknown is logged and stays generic. */
export function deliveryError(error: DbError): ServiceResult<never> {
  const code = error.message.match(/DELIVERY_[A-Z_]+/)?.[0];
  if (code === "DELIVERY_OUT_OF_STOCK") return { ok: false, error: { code: "conflict", message: `Ya no hay suficiente de ${error.details ?? "un producto"}.` } };
  if (code === "DELIVERY_PRICE_OVER_LIMIT") return { ok: false, error: { code: "conflict", message: `${error.details ?? "Un producto"} pasa del 10%. Pregúntale al vecino antes de pagar.` } };
  if (code === "DELIVERY_OVER_CAP") return { ok: false, error: { code: "validation", message: `Por ahora puedes pedir hasta $${Number(error.details ?? 0)}.` } };
  if (code === "DELIVERY_STOPS_LIMIT") return { ok: false, error: { code: "validation", message: `Puedes pedir en hasta ${Number(error.details ?? 0)} negocios a la vez.` } };
  if (code === "DELIVERY_MIN_PURCHASE") return { ok: false, error: { code: "validation", message: `La compra mínima es de $${Number(error.details ?? 0)}.` } };
  const known = code ? MESSAGES[code] : undefined;
  if (known) return { ok: false, error: { code: known[0], message: known[1] } };
  console.error("[domicilio]", error.message);
  return { ok: false, error: { code: "internal", message: "Algo falló de nuestro lado. Intenta de nuevo." } };
}
