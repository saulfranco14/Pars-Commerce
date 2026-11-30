import { GIRO_COPY } from "@/features/growth/constants/giroCopy";

/** The made-up business a «Prueba de prospecto» opens, named like a real one so its page and ads look the same. */
export function testProspectName(giro: string): string {
  return `${GIRO_COPY[giro]?.label ?? "Negocio"} La Esquina`;
}
