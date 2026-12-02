import * as yup from "yup";

import { GIRO_COPY } from "@/features/growth/constants/giroCopy";
import { isValidMexicanPhone } from "@/lib/phone";

export const visitSchema = yup.object({
  businessName: yup.string().trim().min(2, "Escribe el nombre del negocio.").max(80, "Máximo 80 letras.").required("Escribe el nombre del negocio."),
  giro: yup.string().oneOf(Object.keys(GIRO_COPY), "Elige qué vende.").required("Elige qué vende."),
  phone: yup.string().required("Pídele su WhatsApp.").test("phone", "Escribe los 10 dígitos de su WhatsApp.", (value) => isValidMexicanPhone(value ?? "")),
});
