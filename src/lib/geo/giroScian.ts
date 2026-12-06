/**
 * SCIAN classes behind each business type, checked against the DENUE 11/2026 rows.
 * Keys cover tenant business types and the prospecting giros, so both read the same zone data.
 */
const GIRO_SCIAN: Record<string, number[]> = {
  restaurante: [722511, 722512, 722513, 722516, 722517, 722518, 722519],
  cafeteria: [722515],
  taqueria: [722514],
  tienda: [461110],
  deposito_cerveza: [461212],
  "deposito-cerveza": [461212],
  materiales: [467111, 467112, 467113, 467114, 467116],
  ferreteria: [467111],
  peluqueria: [812110],
  spa: [812110],
  taller_mecanico: [811111, 811112, 811113, 811114, 811115, 811116, 811119, 811121],
  lavado_autos: [811192],
  autolavado: [811192],
  consultorio: [621111, 621113, 621115],
  gimnasio: [713943, 713944],
  escuela: [611111, 611121, 611131, 611171],
  farmacia: [464111, 464112],
  panaderia: [311812],
  polleria: [461122],
  tortilleria: [311830],
  fruteria: [461130],
  carniceria: [461121],
  purificadora: [312112],
  veterinaria: [541941],
  imprenta: [323111, 323119],
  boutique: [463211, 463212, 463213, 463215],
  ropa: [463211, 463212, 463213, 463214, 463215, 463216, 463217, 463218],
  mascotas: [465911],
  tenis: [463310],
  renta_mesas: [532282],
};

/** Empty for types with no physical competition to count (online stores, "otro"). */
export function scianForGiro(giro: string | null | undefined): number[] {
  return giro ? GIRO_SCIAN[giro] ?? [] : [];
}

/** Google Places types for the same giros, to find new places nearby. */
const GIRO_PLACE_TYPES: Record<string, string[]> = {
  restaurante: ["restaurant"],
  cafeteria: ["cafe", "ice_cream_shop", "juice_shop"],
  taqueria: ["mexican_restaurant"],
  tienda: ["convenience_store", "grocery_store"],
  deposito_cerveza: ["liquor_store"],
  "deposito-cerveza": ["liquor_store"],
  materiales: ["hardware_store", "home_improvement_store"],
  ferreteria: ["hardware_store"],
  peluqueria: ["hair_salon", "barber_shop", "beauty_salon"],
  spa: ["spa", "beauty_salon"],
  taller_mecanico: ["car_repair"],
  lavado_autos: ["car_wash"],
  autolavado: ["car_wash"],
  consultorio: ["doctor"],
  gimnasio: ["gym"],
  escuela: ["school"],
  farmacia: ["pharmacy"],
  panaderia: ["bakery"],
  fruteria: ["grocery_store"],
  carniceria: ["butcher_shop"],
  veterinaria: ["veterinary_care"],
  boutique: ["clothing_store"],
  ropa: ["clothing_store"],
  mascotas: ["pet_store"],
  tenis: ["shoe_store"],
};

export function placeTypesForGiro(giro: string | null | undefined): string[] {
  return giro ? GIRO_PLACE_TYPES[giro] ?? [] : [];
}
