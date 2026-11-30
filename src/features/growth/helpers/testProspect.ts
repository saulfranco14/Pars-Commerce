import { GIRO_COPY } from "@/features/growth/constants/giroCopy";

/** The made-up business a «Prueba de prospecto» opens, e.g. «Taquería de prueba». */
export function testProspectName(giro: string): string {
  return `${GIRO_COPY[giro]?.label ?? "Negocio"} de prueba`;
}
