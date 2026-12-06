import { clockLabel } from "@/features/domicilio/helpers/deliveryTime";

import type { TrackedRequest, TrackedStop } from "@/features/domicilio/interfaces/tracking";

const FINAL = ["entregado", "cancelado", "no_entregado"];

export const isFinal = (status: string) => FINAL.includes(status);

/** Businesses already paid out of all of them. */
export function boughtCount(stops: TrackedStop[]): { done: number; of: number } {
  const live = stops.filter((stop) => stop.status !== "cancelado");
  return { done: live.filter((stop) => stop.status === "comprado" || stop.status === "sin_producto").length, of: live.length };
}

/** The headline of the tracking page, in the neighbor's words. */
export function trackingHeadline(request: TrackedRequest): { title: string; detail: string } {
  const courier = request.courier?.name.split(" ")[0] ?? null;
  if (request.status === "por_confirmar") return { title: "Te llamamos en un momento", detail: "Es tu primer pedido y queremos confirmar tus datos." };
  if (request.status === "cancelado") return { title: "Cancelamos tu pedido", detail: request.boughtTotal > 0 ? "Sólo pagas lo que ya se compró." : "No se compró nada y no pagas nada." };
  if (request.status === "entregado") {
    const at = request.deliveredAt ? ` a la ${clockLabel(request.deliveredAt)}` : "";
    return { title: request.mode === "recoger" ? "Pedido recogido" : "Pedido entregado", detail: `Gracias, ${request.firstName}. Llegó${at}.` };
  }
  if (request.status === "no_entregado") return { title: "No pudimos entregarlo", detail: "Nadie abrió. Llámanos y lo acordamos." };
  if (request.mode === "recoger") return { title: "Ya te lo preparan", detail: `Pasa a cada negocio y di «Pedido ${request.number}».` };
  if (request.status === "en_camino") return { title: courier ? `${courier} va en camino` : "Va en camino", detail: "Dale el código al recibir." };
  if (request.status === "comprando") {
    const { done, of } = boughtCount(request.stops);
    return { title: `Comprando, ${done} de ${of}`, detail: courier ? `${courier} está en los negocios.` : "Ya estamos en los negocios." };
  }
  if (request.scheduledFor) return { title: "Pedido programado", detail: `Te lo llevamos a la ${clockLabel(request.scheduledFor)}.` };
  return { title: "Buscamos quién te lo lleve", detail: "En un momento empieza a comprar." };
}

/** What a business is doing right now, for the steps list. */
export function stopLine(stop: TrackedStop): string {
  const pieces = stop.items.filter((item) => item.status === "comprado").length;
  if (stop.status === "comprado") return `${stop.name}, ${pieces} ${pieces === 1 ? "producto" : "productos"}`;
  if (stop.status === "sin_producto") return `${stop.name}, no tenía nada`;
  if (stop.status === "cancelado") return `${stop.name}, cancelado`;
  if (stop.arrivedAt) return `En ${stop.name}`;
  if (stop.readyAt) return `${stop.name} ya lo tiene listo`;
  return stop.name;
}

/** Comma list with «y»: «Don Beto, Doña Leti y Pato». */
export function namesList(names: string[]): string {
  if (names.length <= 1) return names.join("");
  return `${names.slice(0, -1).join(", ")} y ${names[names.length - 1]}`;
}
