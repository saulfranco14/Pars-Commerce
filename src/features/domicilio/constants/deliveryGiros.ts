import type { StatusTone } from "@/components/admin/StatusBadge";
import type { BusinessStatus } from "@/features/domicilio/interfaces/business";
import type { DeliveryGiro, SalePreset } from "@/features/domicilio/interfaces/productSale";

/** Keys match REQUIRED_MIX. The catalog is what the business starts with; the owner corrects it during the visit. */
export const DELIVERY_GIROS: DeliveryGiro[] = [
  { key: "tienda", slug: "abarrotes", plural: "Tiendas de abarrotes", label: "Abarrotes", businessType: "tienda", catalogKey: "tienda", servedHot: false },
  { key: "polleria", slug: "pollerias", plural: "Pollerías", label: "Pollo", businessType: "polleria", catalogKey: "polleria", servedHot: false },
  { key: "tortilleria", slug: "tortillerias", plural: "Tortillerías", label: "Tortilla", businessType: "tortilleria", catalogKey: "tortilleria", servedHot: true },
  { key: "fruteria", slug: "fruterias", plural: "Fruterías", label: "Fruta y verdura", businessType: "fruteria", catalogKey: "fruteria", servedHot: false },
  { key: "carniceria", slug: "carnicerias", plural: "Carnicerías", label: "Carne", businessType: "carniceria", catalogKey: "carniceria", servedHot: false },
  { key: "comida", slug: "comida", plural: "Comida", label: "Comida", businessType: "restaurante", catalogKey: "taqueria", servedHot: true },
  { key: "panaderia", slug: "panaderias", plural: "Panaderías", label: "Pan", businessType: "panaderia", catalogKey: "panaderia", servedHot: false },
  { key: "purificadora", slug: "agua", plural: "Agua purificada", label: "Agua", businessType: "purificadora", catalogKey: "purificadora", servedHot: false },
];

export const KILO_GRAMS = [250, 500, 750, 1000, 1500, 2000];
export const LEVEL_LABEL = { acompanado: "No usa celular", celular: "Con su celular", tlaco: "Con Tlaco" } as const;

const piel = { label: "Piel", choices: ["Con piel", "Sin piel"], multiple: false };

/** By catalog product name. Anything not listed sells by piece, or by kilo with KILO_GRAMS when its unit is kg. */
export const SALE_PRESETS: Record<string, SalePreset> = {
  Pechuga: { specs: [{ label: "Corte", choices: ["Entera", "Aplanada", "En fajitas", "En cubos", "Molida"], multiple: false }, piel] },
  "Pierna y muslo": { specs: [piel] },
  Alitas: { specs: [{ label: "Corte", choices: ["Enteras", "Partidas"], multiple: false }] },
  "Pollo entero": { specs: [{ label: "Corte", choices: ["Entero", "En piezas"], multiple: false }] },
  "Milanesa de pollo": { specs: [{ label: "Cómo", choices: ["Empanizada", "Natural"], multiple: false }] },
  "Bistec de res": { specs: [{ label: "Corte", choices: ["Delgado", "Grueso"], multiple: false }] },
  Arrachera: { specs: [{ label: "Cómo", choices: ["Marinada", "Natural"], multiple: false }] },
  "Pierna de cerdo": { specs: [{ label: "Corte", choices: ["En trozo", "En bistec"], multiple: false }] },
  "Costilla de res": { specs: [{ label: "Para", choices: ["Caldo", "Asar"], multiple: false }] },
  "Tortilla de maíz": { gramOptions: [500, 1000, 1500, 2000], byMoney: true, specs: [{ label: "Cómo la quieres", choices: ["Recién salida", "En papel"], multiple: true }] },
  Masa: { gramOptions: [500, 1000, 2000], byMoney: true },
  "Huevo blanco, 30 piezas": { weightG: 1800 },
  "Tostadas, paquete": { weightG: 400 },
  "Tortilla de harina, paquete": { weightG: 450 },
  "Salsa verde, 250 ml": { weightG: 300 },
  "Cilantro, manojo": { weightG: 100 },
  "Garrafón de 20 litros, relleno": { weightG: 20000 },
  "Garrafón de 20 litros, nuevo": { weightG: 21000 },
  "Agua de 1 litro": { weightG: 1000 },
  "Hielo, 5 kg": { weightG: 5000 },
};

export const STATUS_LABEL: Record<BusinessStatus, { label: string; tone: StatusTone }> = {
  borrador: { label: "En registro", tone: "warning" },
  publicado: { label: "Publicado", tone: "success" },
  pausado: { label: "En pausa", tone: "neutral" },
  baja: { label: "De baja", tone: "danger" },
};

export const giroLabel = (key: string) => DELIVERY_GIROS.find((giro) => giro.key === key)?.label ?? key;
export const giroBySlug = (slug: string) => DELIVERY_GIROS.find((giro) => giro.slug === slug) ?? null;
