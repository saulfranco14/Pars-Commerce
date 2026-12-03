import * as yup from "yup";

import type { VisitBookingValues } from "@/features/growth/interfaces/visitHours";

export const visitBookingSchema: yup.ObjectSchema<VisitBookingValues> = yup.object({
  address: yup.string().trim().max(160, "Máximo 160 letras.").min(3, "Escriba su calle.").required("Escriba su calle."),
  reference: yup.string().trim().max(160, "Máximo 160 letras.").default(""),
  contactName: yup.string().trim().max(80, "Máximo 80 letras.").min(2, "Escriba un nombre.").required("Escriba un nombre."),
});
