/** Chips of «¿Qué vende?»: short labels, «otro» for anything else. */
export const MISSING_GIROS = [
  { key: "tienda", label: "Abarrotes" },
  { key: "polleria", label: "Pollo" },
  { key: "tortilleria", label: "Tortilla" },
  { key: "fruteria", label: "Fruta" },
  { key: "carniceria", label: "Carne" },
  { key: "comida", label: "Comida" },
  { key: "panaderia", label: "Pan" },
  { key: "purificadora", label: "Agua" },
  { key: "otro", label: "Otro" },
] as const;

/** «$20 de tortilla»: the money chips of a product sold by money. */
export const MONEY_PRESETS = [10, 15, 20, 30, 50];
export const LAUNCH_FEE_NOTE = "por lanzamiento";
