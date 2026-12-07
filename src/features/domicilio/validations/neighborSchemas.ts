import * as yup from "yup";

import { MISSING_GIROS } from "@/features/domicilio/constants/neighbor";
import { isValidMexicanPhone } from "@/lib/phone";

import type { MissingBusinessValues } from "@/features/domicilio/interfaces/neighborhood";

export const missingBusinessSchema: yup.ObjectSchema<MissingBusinessValues> = yup.object({
  name: yup.string().trim().min(2, "Escribe cómo se llama.").max(80, "Máximo 80 letras.").required("Escribe cómo se llama."),
  giro: yup.string().oneOf(MISSING_GIROS.map((giro) => giro.key), "Elige qué vende.").required("Elige qué vende."),
  placeText: yup.string().trim().min(3, "Cuéntanos dónde está.").max(200, "Máximo 200 letras.").required("Cuéntanos dónde está."),
  phone: yup.string().trim().default("").test("phone", "Escribe 10 números o déjalo vacío.", (value) => !value || isValidMexicanPhone(value)),
});
