const READABLE: Record<string, string> = {
  negocio: "su negocio",
  nombre: "(tu nombre)",
  colonia: "su colonia",
  municipio: "su municipio",
  zona: "cuántos de su giro hay cerca",
  promo: "su promoción",
  pregunta_precio: "¿A cómo da su producto?",
};

/** A message in one breath: no greeting, link or signature, and the variables said in plain words. */
export function templateGist(body: string): string {
  return body
    .replace(/\{saludo(_negocio)?\}[.,]?\s*/g, "")
    .replace(/:?\s*\{link\}\.?/g, ". ")
    .replace(/\{firma\}/g, "")
    .replace(/\{([a-z_]+)\}/g, (_, key: string) => READABLE[key] ?? "…")
    .replace(/\s+/g, " ")
    .replace(/\s+([.,;])/g, "$1")
    .replace(/\.{2}(?!\.)/g, ".")
    .trim();
}
