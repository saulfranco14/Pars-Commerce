import { clockLabel } from "@/features/domicilio/helpers/deliveryTime";
import { formatPesos } from "@/features/qr/helpers/format";

import type { PaymentNextStep } from "@/features/domicilio/interfaces/payments";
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
  if (request.status === "por_confirmar" && request.payment?.status === "en_revision") return { title: "Revisamos tu transferencia", detail: "Te avisamos aquí en unos minutos." };
  if (request.status === "por_confirmar" && request.payment?.status === "pendiente") {
    return request.paymentMethod === "tarjeta"
      ? { title: "Paga tu pedido", detail: "Con tarjeta, en Mercado Pago. Después empezamos a comprar." }
      : { title: "Manda tu transferencia", detail: "En cuanto la revisemos empezamos a comprar." };
  }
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

/** True while the neighbor still has to send money before anything is bought. */
export const awaitsPayment = (request: TrackedRequest) => request.status === "por_confirmar" && request.payment?.status === "pendiente" && request.payment.due > 0;

/** What happened with a transfer, as Tlaco tells the neighbor. */
export function paymentNotice(request: TrackedRequest): { tone: "info" | "warning"; message: string } | null {
  const payment = request.payment;
  if (!payment) return null;
  if (payment.status === "en_revision") return { tone: "info", message: "Recibimos tu comprobante. Lo revisamos y te avisamos aquí." };
  const issue = payment.issue;
  if (!issue) return null;
  const message = transferIssueMessage({ ...issue, due: payment.due });
  if (request.status === "cancelado" && issue.next === "cancelar") return { tone: "warning", message };
  if (issue.next === "efectivo" && payment.due > 0) return { tone: "info", message };
  if (issue.next === "transferir" && payment.status === "pendiente") return { tone: "warning", message };
  return null;
}

/** G82: what the neighbor reads after a short transfer; the operator sees the same words before sending. */
export function transferIssueMessage({ reason, received, next, due }: { reason: string; received: number; next: PaymentNextStep; due: number }): string {
  const got = received > 0 ? `Recibimos ${formatPesos(received)}. ` : "";
  if (next === "cancelar") return `${got}${reason}. Cancelamos el pedido${received > 0 ? ` y te devolvemos ${formatPesos(received)}` : ""}.`;
  if (next === "efectivo") return `${got}Los ${formatPesos(due)} que faltan los pagas en efectivo al recibir.`;
  return `${got}${reason}. Manda ${received > 0 ? `los ${formatPesos(due)} que faltan` : "tu transferencia otra vez"}.`;
}

/** Under the amount: what is already paid, what is settled at the door and the credit used. */
export function paidNote(request: TrackedRequest): string | null {
  const parts: string[] = [];
  const payment = request.payment;
  if (payment && payment.paid > 0 && payment.paid !== request.total && request.status !== "cancelado") {
    parts.push(`Ya pagaste ${formatPesos(payment.paid)}.`);
    const back = Math.round((payment.paid - request.total) * 100) / 100;
    if (back > 0) parts.push(`Te devolvemos ${formatPesos(back)} en efectivo al recibir.`);
    else if (payment.status === "pagado" && payment.due > 0) parts.push(`Los ${formatPesos(payment.due)} que faltan, en efectivo al recibir.`);
  }
  if (request.creditUsed > 0) parts.push(`Usaste ${formatPesos(request.creditUsed)} de tu saldo a favor en el envío.`);
  return parts.length ? parts.join(" ") : null;
}
