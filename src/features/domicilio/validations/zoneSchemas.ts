import * as yup from "yup";

import type { NewZoneInput, NewZoneValues } from "@/features/domicilio/interfaces/zone";

export const newZoneSchema: yup.ObjectSchema<NewZoneValues> = yup.object({
  name: yup.string().trim().min(2, "Escribe el nombre de la colonia.").max(60, "Máximo 60 letras.").required("Escribe el nombre de la colonia."),
  municipio: yup.string().trim().min(2, "Escribe el municipio.").max(60, "Máximo 60 letras.").required("Escribe el municipio."),
});

/** What the server accepts: the operator never sends hexagons, the zone takes the seven around its centre. */
export const newZonePointSchema: yup.ObjectSchema<Omit<NewZoneInput, "cells">> = newZoneSchema.shape({
  lat: yup.number().typeError("Pon el centro de la zona en el mapa.").min(14, "Ese punto está fuera de México.").max(33, "Ese punto está fuera de México.").required("Pon el centro de la zona en el mapa."),
  lng: yup.number().typeError("Pon el centro de la zona en el mapa.").min(-119, "Ese punto está fuera de México.").max(-86, "Ese punto está fuera de México.").required("Pon el centro de la zona en el mapa."),
});
