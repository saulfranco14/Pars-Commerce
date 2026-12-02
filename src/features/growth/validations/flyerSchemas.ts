import * as yup from "yup";

import { GIRO_COPY } from "@/features/growth/constants/giroCopy";
import { isValidMexicanPhone } from "@/lib/phone";

export const flyerSchema = yup.object({
  businessName: yup.string().trim().min(2, "Escriba el nombre de su negocio.").max(80, "Máximo 80 letras.").required("Escriba el nombre de su negocio."),
  giro: yup.string().oneOf(Object.keys(GIRO_COPY), "Elija qué vende.").required("Elija qué vende."),
  phone: yup.string().required("Escriba su WhatsApp.").test("phone", "Escriba los 10 dígitos de su WhatsApp.", (value) => isValidMexicanPhone(value ?? "")),
});
