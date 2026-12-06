import "server-only";

import { readFile } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

import { buildBannerPdf } from "@/features/domicilio/services/bannerPdf";
import { getBusiness } from "@/features/domicilio/services/businessService";
import { listBusinessProducts } from "@/features/domicilio/services/businessProductService";
import { hoursPhrase } from "@/features/domicilio/helpers/hoursPhrase";
import { getAppUrl } from "@/lib/env/appUrl";

import type { DeliveryDb } from "@/features/domicilio/services/deliveryDb";
import type { BusinessProduct } from "@/features/domicilio/interfaces/business";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

const SHORT_LINK = "tlaco.app/cerca";
const PHOTO_PX = { width: 1120, height: 1540 };

const money = (value: number) => `$${value.toLocaleString("es-MX", { maximumFractionDigits: 2 })}`;

/** Only photos the business uploaded: catalog pictures are stock and would misrepresent its counter. */
function ownPhoto(url: string | null): string | null {
  if (!url) return null;
  try {
    const storage = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
    const photo = new URL(url);
    return photo.protocol === "https:" && photo.host === storage.host ? photo.toString() : null;
  } catch {
    return null;
  }
}

async function photoJpeg(url: string | null): Promise<Uint8Array | null> {
  if (!url) return null;
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!response.ok) return null;
    const source = Buffer.from(await response.arrayBuffer());
    return await sharp(source).resize(PHOTO_PX.width, PHOTO_PX.height, { fit: "cover", position: sharp.strategy.attention }).jpeg({ quality: 86 }).toBuffer();
  } catch {
    return null;
  }
}

function starLine(product: BusinessProduct | undefined): string | null {
  if (!product) return null;
  return `${product.name}, ${money(product.price)}${product.sale.sold_by === "kilo" ? " el kilo" : ""}`;
}

export async function buildBusinessBanner(db: DeliveryDb, tenantId: string): Promise<ServiceResult<{ pdf: Uint8Array; fileName: string }>> {
  const business = await getBusiness(db, tenantId);
  if (!business.ok) return business;
  if (!business.data.siteSlug) return { ok: false, error: { code: "conflict", message: "Este negocio aún no tiene página." } };
  const products = await listBusinessProducts(db, tenantId);
  if (!products.ok) return products;

  const forSale = products.data.filter((product) => product.isPublic && product.price > 0);
  const withPhoto = forSale.find((product) => ownPhoto(product.imageUrl));
  const { data: tenant } = await db.from("tenants").select("theme_color").eq("id", tenantId).maybeSingle();
  const [photo, logo] = await Promise.all([photoJpeg(ownPhoto(withPhoto?.imageUrl ?? null)), readFile(join(process.cwd(), "public/tlaco-logo.png"))]);

  const pdf = await buildBannerPdf({
    name: business.data.name,
    starLine: starLine(withPhoto ?? forSale[0]),
    hoursLine: hoursPhrase(business.data.hours),
    color: tenant?.theme_color ?? null,
    url: `${getAppUrl()}/a-domicilio/negocio/${business.data.siteSlug}?utm_source=lona&utm_medium=offline&utm_campaign=a-domicilio`,
    shortLink: SHORT_LINK,
    photoJpeg: photo,
    logoPng: logo,
  });
  return { ok: true, data: { pdf, fileName: `lona-${business.data.siteSlug}.pdf` } };
}
