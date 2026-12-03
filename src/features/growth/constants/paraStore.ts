import type { GiroStore, StoreColor } from "@/features/growth/interfaces/paraStore";

/** Dark enough for white text on all of them (4.5:1 or more). */
export const STORE_COLORS: StoreColor[] = [
  { value: "#b93815", label: "Rojo" },
  { value: "#0b6b50", label: "Verde" },
  { value: "#1f4fb8", label: "Azul" },
  { value: "#1d1d1f", label: "Negro" },
];

const GIRO_COLORS: Record<string, StoreColor> = {
  "#7a4320": { value: "#7a4320", label: "Café" },
  "#9a5b00": { value: "#9a5b00", label: "Ocre" },
  "#b01e2e": { value: "#b01e2e", label: "Guinda" },
  "#5b3a9c": { value: "#5b3a9c", label: "Morado" },
  "#0c6b78": { value: "#0c6b78", label: "Turquesa" },
};

/** Keys match growth giros. Item names are the starter catalog's, so the saved store sells the same things. */
export const GIRO_STORE: Record<string, GiroStore> = {
  tienda: { color: "#0b6b50", starItem: null, items: ["Coca-Cola 2 L", "Sprite 2 L", "Coca-Cola 600 ml"] },
  taqueria: { color: "#b93815", starItem: "Taco al pastor", items: ["Taco de bistec", "Gringa", "Quesadilla"], note: "Sin cebolla, por favor" },
  cafeteria: { color: "#7a4320", starItem: null, items: ["Capuchino", "Croissant", "Chocolate caliente"], note: "Para llevar, por favor" },
  panaderia: { color: "#b93815", starItem: "Concha", items: ["Bolillo", "Cuernito", "Dona glaseada"], note: "De vainilla, por favor" },
  ropa: { color: "#1f4fb8", starItem: "Jeans rectos índigo", items: ["Blusa lino arena", "Falda midi cacao", "Vestido midi terracota"], note: "Talla mediana, por favor" },
  tenis: { color: "#b01e2e", starItem: null, items: ["Tenis urbanos", "Tenis infantil", "Plantillas confort"], note: "Del 25, por favor" },
  materiales: { color: "#9a5b00", starItem: "Cemento 50 kg", items: ["Block hueco", "Varilla 3/8", "Pintura vinílica"] },
  mascotas: { color: "#5b3a9c", starItem: null, items: ["Lata para perro", "Arena aglomerante", "Juguete de cuerda"] },
  veterinaria: { color: "#0c6b78", starItem: "Consulta general", items: ["Vacuna", "Desparasitación", "Corte de uñas"], services: true, note: "Es para mi perrita de 2 años" },
  autolavado: { color: "#1f4fb8", starItem: "Lavado exterior", items: ["Lavado completo", "Aspirado interior", "Encerado express"], services: true, note: "Es una camioneta" },
  "deposito-cerveza": { color: "#1d1d1f", starItem: "Six pack", items: ["Hielo 5 kg", "Refresco 2 L", "Cerveza clara lata"], note: "Bien frías, por favor" },
};

export const FALLBACK_GIRO_STORE: GiroStore = { color: "#1f4fb8", starItem: null, items: [] };

export function giroStore(giro: string): GiroStore {
  return GIRO_STORE[giro] ?? FALLBACK_GIRO_STORE;
}

/** The giro's own color first, then the four that fit anyone. */
export function storeColorsFor(giro: string): StoreColor[] {
  const own = GIRO_COLORS[giroStore(giro).color];
  return own ? [own, ...STORE_COLORS] : STORE_COLORS;
}

export const STORE_COLOR_VALUES = new Set([...STORE_COLORS.map((color) => color.value), ...Object.keys(GIRO_COLORS)]);

export const STORE_QUANTITY_MAX = 20;
