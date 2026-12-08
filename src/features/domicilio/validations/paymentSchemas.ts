import * as yup from "yup";

import { MAX_CREDIT } from "@/features/domicilio/constants/delivery";
import { isValidMexicanPhone } from "@/lib/phone";

import type { CreditInput, PaymentNextStep, TransferReviewInput, ZoneSettingsInput } from "@/features/domicilio/interfaces/payments";
import type { PriceByStops } from "@/features/domicilio/interfaces/zone";

const money = (message: string) => yup.number().typeError(message).min(0, message).max(100000, message).required(message);
const limit = (message: string) => yup.number().typeError(message).moreThan(0, message).max(20000, message).required(message);

export const transferReviewSchema: yup.ObjectSchema<TransferReviewInput> = yup.object({
  received: money("Escribe cuánto llegó."),
  reason: yup.string().trim().max(120, "Máximo 120 letras.").nullable().default(null),
  next: yup.mixed<PaymentNextStep>().oneOf(["transferir", "efectivo", "cancelar"]).nullable().default(null),
});

export const creditSchema: yup.ObjectSchema<CreditInput> = yup.object({
  phone: yup.string().trim().required("Escribe el teléfono.").test("phone", "Escribe los 10 números.", (value) => isValidMexicanPhone(value ?? "")),
  amount: yup.number().typeError("Escribe cuánto.").moreThan(0, "Escribe cuánto.").max(MAX_CREDIT, `Hasta $${MAX_CREDIT}.`).required("Escribe cuánto."),
  reason: yup.string().trim().min(2, "Escribe por qué.").max(120, "Máximo 120 letras.").required("Escribe por qué."),
});

export const zoneSettingsSchema: yup.ObjectSchema<ZoneSettingsInput> = yup.object({
  open: yup.boolean().required(),
  externalCouriers: yup.boolean().required(),
  cash: yup.boolean().required(),
  transfer: yup.boolean().required(),
  card: yup.boolean().required(),
  credit: yup.boolean().required(),
  seals: yup.boolean().required(),
  minBusinesses: yup
    .number()
    .transform((value, original) => (original === "" || original === null || Number.isNaN(value) ? null : value))
    .nullable()
    .integer("Escribe un número entero.")
    .min(1, "Al menos 1 negocio.")
    .max(100, "Máximo 100 negocios.")
    .defined(),
  clabe: yup
    .string()
    .trim()
    .default("")
    .test("clabe", "La CLABE tiene 18 números.", (value) => !value || /^\d{18}$/.test(value))
    .when("transfer", { is: true, then: (schema) => schema.required("Escribe la CLABE para recibir transferencias.") }),
  holder: yup
    .string()
    .trim()
    .max(80, "Máximo 80 letras.")
    .default("")
    .when("transfer", { is: true, then: (schema) => schema.min(3, "Escribe a nombre de quién está la cuenta.").required("Escribe a nombre de quién está la cuenta.") }),
  bank: yup.string().trim().max(40, "Máximo 40 letras.").default(""),
  fees: yup
    .array(money("Revisa la tarifa."))
    .length(3)
    .required() as unknown as yup.Schema<PriceByStops>,
  minPurchase: money("Revisa la compra mínima."),
  maxFloat: limit("Revisa el fondo."),
  firstOrderCap: limit("Revisa el tope."),
  orderCap: limit("Revisa el tope."),
}) as yup.ObjectSchema<ZoneSettingsInput>;
