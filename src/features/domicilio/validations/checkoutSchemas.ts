import * as yup from "yup";

import { CANCEL_REASONS, MAX_TIP } from "@/features/domicilio/constants/delivery";
import { isValidMexicanPhone } from "@/lib/phone";

import type { AddressValues, CheckoutValues, NeighborProfile } from "@/features/domicilio/interfaces/checkout";
import type { CourierApplicationValues } from "@/features/domicilio/interfaces/courierAdmin";
import type { CancelInput } from "@/features/domicilio/interfaces/tracking";

const phone = (message: string) => yup.string().trim().required(message).test("phone", "Escribe los 10 números.", (value) => isValidMexicanPhone(value ?? ""));
const name = (message: string) => yup.string().trim().min(2, message).max(80, "Máximo 80 letras.").required(message);

export const profileSchema: yup.ObjectSchema<NeighborProfile> = yup.object({
  firstName: name("Escribe tu nombre."),
  lastName: yup.string().trim().max(80, "Máximo 80 letras.").default(""),
  phone: phone("Escribe tu teléfono."),
  email: yup.string().trim().max(160, "Máximo 160 letras.").email("Revisa tu correo.").default(""),
  newsOptIn: yup.boolean().default(false),
});

export const addressSchema: yup.ObjectSchema<AddressValues> = yup.object({
  kind: yup.mixed<AddressValues["kind"]>().oneOf(["casa", "trabajo", "familiar"]).required("Elige qué lugar es."),
  label: yup.string().trim().min(2, "Ponle un nombre, como «Mi casa».").max(60, "Máximo 60 letras.").required("Ponle un nombre, como «Mi casa»."),
  street: yup.string().trim().min(2, "Escribe la calle.").max(100, "Máximo 100 letras.").required("Escribe la calle."),
  number: yup.string().trim().min(1, "Escribe el número.").max(20, "Máximo 20 letras.").required("Escribe el número."),
  colonia: yup.string().trim().min(2, "Escribe la colonia.").max(60, "Máximo 60 letras.").required("Escribe la colonia."),
  reference: yup.string().trim().min(3, "Cuéntanos cómo encontrar tu puerta.").max(200, "Máximo 200 letras.").required("Cuéntanos cómo encontrar tu puerta."),
  recipientName: name("Escribe quién recibe."),
  recipientPhone: phone("Escribe su teléfono."),
  isDefault: yup.boolean().default(false),
});

const money = (value: string | undefined) => Number((value ?? "").replace(/[^\d.]/g, ""));

/** Each step of «Pedir» checks only its own fields; the last one checks them all. */
export const checkoutSchema: yup.ObjectSchema<CheckoutValues> = yup.object({
  mode: yup.mixed<CheckoutValues["mode"]>().oneOf(["domicilio", "recoger"]).required(),
  addressId: yup.string().default("").when("mode", { is: "domicilio", then: (schema) => schema.required("Elige a dónde te lo llevamos.") }),
  when: yup.mixed<CheckoutValues["when"]>().oneOf(["ahora", "despues"]).required(),
  scheduledFor: yup.string().default("").when("when", { is: "despues", then: (schema) => schema.required("Elige a qué hora.") }),
  contactName: name("Escribe tu nombre."),
  contactPhone: phone("Escribe tu teléfono."),
  otherRecipient: yup.boolean().default(false),
  recipientName: yup.string().trim().default("").when("otherRecipient", { is: true, then: () => name("Escribe quién recibe.") }),
  recipientPhone: yup.string().trim().default("").when("otherRecipient", { is: true, then: () => phone("Escribe su teléfono.") }),
  paymentMethod: yup.mixed<CheckoutValues["paymentMethod"]>().oneOf(["efectivo", "transferencia", "tarjeta"]).required("Elige cómo pagas."),
  cashChoice: yup.mixed<CheckoutValues["cashChoice"]>().oneOf(["exacto", "300", "500", "otro"]).required(),
  cashOther: yup.string().default("").when("cashChoice", {
    is: "otro",
    then: (schema) => schema.required("Escribe con cuánto pagas.").test("amount", "Escribe una cantidad.", (value) => money(value) > 0 && money(value) <= 20000),
  }),
  tip: yup.number().min(0).max(MAX_TIP).required(),
  tipOther: yup.string().default("").test("tip", `Hasta $${MAX_TIP}.`, (value) => !value || (money(value) >= 0 && money(value) <= MAX_TIP)),
  ifMissing: yup.mixed<CheckoutValues["ifMissing"]>().oneOf(["llamar", "cambiar", "quitar"]).required(),
  accepted: yup.boolean().oneOf([true], "Acepta las condiciones para pedir.").required("Acepta las condiciones para pedir."),
});

export const cancelSchema: yup.ObjectSchema<CancelInput> = yup.object({
  reason: yup.string().oneOf([...CANCEL_REASONS], "Elige por qué lo cancelas.").required("Elige por qué lo cancelas."),
  note: yup.string().trim().max(500, "Máximo 500 letras.").nullable().default(null),
  keepBought: yup.boolean().default(true),
});

export const courierApplicationSchema: yup.ObjectSchema<CourierApplicationValues> = yup.object({
  fullName: yup.string().trim().min(3, "Escribe tu nombre completo.").max(100, "Máximo 100 letras.").required("Escribe tu nombre completo."),
  phone: phone("Escribe tu teléfono."),
  vehicle: yup.mixed<CourierApplicationValues["vehicle"]>().oneOf(["pie", "bici", "moto", "auto"], "Elige cómo te mueves.").required("Elige cómo te mueves."),
  zoneIds: yup.array(yup.string().required()).min(1, "Elige al menos una colonia.").required(),
  shifts: yup.array(yup.string().required()).min(1, "Elige cuándo puedes.").required(),
  adult: yup.boolean().oneOf([true], "Debes ser mayor de edad y aceptar el aviso.").required(),
});

export const cashAmount = money;
