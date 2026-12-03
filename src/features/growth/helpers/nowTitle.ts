import type { ParaPage } from "@/features/growth/interfaces/paraPages";
import type { WhatsappSuggestion } from "@/features/growth/interfaces/whatsapp";

const SENDS: Record<ParaPage, string> = {
  anuncios: "mándale sus anuncios",
  tienda: "mándale su tienda",
  visita: "ofrécele una visita",
  guardar: "mándale su tienda para que la guarde",
};

/** «Contéstale y mándale su tienda»: the move in one line; null when it is better to wait or there is no page. */
export function nowTitle(suggestion: WhatsappSuggestion | null): string | null {
  if (!suggestion?.page || suggestion.wait) return null;
  const move = SENDS[suggestion.page];
  if (suggestion.step === "si" || suggestion.step?.startsWith("objecion_")) return `Contéstale y ${move}`;
  return `${move.charAt(0).toUpperCase()}${move.slice(1)}`;
}
