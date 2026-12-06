import * as yup from "yup";

import { DELIVERY_GIROS } from "@/features/domicilio/constants/deliveryGiros";
import { saleProblem } from "@/features/domicilio/helpers/productSale";
import { visitHoursProblem } from "@/features/domicilio/helpers/visitHours";
import { isValidMexicanPhone } from "@/lib/phone";

import type { BusinessHowValues, NewBusinessValues, SaleSettings } from "@/features/domicilio/interfaces/business";

export const newBusinessSchema: yup.ObjectSchema<NewBusinessValues> = yup.object({
  name: yup.string().trim().min(2, "Escribe el nombre del negocio.").max(80, "Máximo 80 letras.").required("Escribe el nombre del negocio."),
  giro: yup.string().oneOf(DELIVERY_GIROS.map((giro) => giro.key), "Elige qué vende.").required("Elige qué vende."),
  contactName: yup.string().trim().min(2, "Escribe quién atiende.").max(80, "Máximo 80 letras.").required("Escribe quién atiende."),
  contactPhone: yup.string().trim().default("").test("phone", "Escribe 10 números o déjalo vacío.", (value) => !value || isValidMexicanPhone(value)),
  addressText: yup.string().trim().min(3, "Escribe la calle y número.").max(200, "Máximo 200 letras.").required("Escribe la calle y número."),
  reference: yup.string().trim().max(200, "Máximo 200 letras.").default(""),
});

const howFields = {
  level: yup.mixed<BusinessHowValues["level"]>().oneOf(["acompanado", "celular", "tlaco"]).required(),
  payMethod: yup.mixed<BusinessHowValues["payMethod"]>().oneOf(["efectivo", "transferencia"]).required(),
  prepMinutes: yup.number().typeError("Escribe los minutos.").integer("Escribe minutos enteros.").min(0, "Desde 0 minutos.").max(180, "Hasta 180 minutos.").required("Escribe los minutos."),
  servedHot: yup.boolean().required(),
};

/** The server receives the hours already built, so it checks them apart. */
export const businessHowFieldsSchema = yup.object(howFields);

export const businessHowSchema: yup.ObjectSchema<BusinessHowValues> = yup
  .object({
    ...howFields,
    days: yup.array(yup.number().required()).required(),
    opens: yup.string().required("Escribe a qué hora abre."),
    closes: yup.string().required("Escribe a qué hora cierra."),
  })
  .test("hours", function (values) {
    const problem = visitHoursProblem(values);
    return problem ? this.createError({ path: "days", message: problem }) : true;
  });

export const productNameSchema = yup.string().trim().min(2, "Escribe el nombre.").max(120, "Máximo 120 letras.").required("Escribe el nombre.");
export const productPriceSchema = yup.number().typeError("Escribe el precio.").min(0.5, "Escribe el precio.").max(100000, "Revisa el precio.").required("Escribe el precio.");
export const signedBySchema = yup.string().trim().min(2, "Escribe quién firma.").max(80, "Máximo 80 letras.").required("Escribe quién firma.");

export const productFormSchema = yup
  .object({
    name: productNameSchema,
    price: productPriceSchema,
    isPublic: yup.boolean().required(),
    imageUrl: yup.string().nullable().default(null),
    sale: yup.mixed<SaleSettings>().required(),
  })
  .test("sale", function (values) {
    const problem = saleProblem(values.sale);
    return problem ? this.createError({ path: "sale", message: problem }) : true;
  });
