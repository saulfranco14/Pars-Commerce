import "server-only";

import { deliveryError } from "@/features/domicilio/services/deliveryDb";
import { defaultSale, saleProblem } from "@/features/domicilio/helpers/productSale";
import { productNameSchema, productPriceSchema } from "@/features/domicilio/validations/businessSchemas";
import { slugify } from "@/lib/slugify";

import type { DeliveryDb } from "@/features/domicilio/services/deliveryDb";
import type { BusinessProduct, BusinessProductValues, SaleSettings } from "@/features/domicilio/interfaces/business";
import type { ProductSale } from "@/features/domicilio/interfaces/productSale";
import type { ServiceResult } from "@/features/qr/services/tablePaymentService";

interface ProductRow {
  id: string;
  name: string;
  price: number;
  unit: string | null;
  is_public: boolean;
  image_url: string | null;
}

const PRODUCT_COLUMNS = "id, name, price, unit, is_public, image_url";

function toProduct(row: ProductRow, details: ProductSale | undefined): BusinessProduct {
  const sale: SaleSettings = details
    ? { sold_by: details.sold_by, gram_options: details.gram_options, by_money: details.by_money, weight_g: details.weight_g, specs: details.specs, allow_note: details.allow_note }
    : defaultSale(row);
  return { id: row.id, name: row.name, price: Number(row.price), isPublic: row.is_public, imageUrl: row.image_url, sale };
}

export async function listBusinessProducts(db: DeliveryDb, tenantId: string): Promise<ServiceResult<BusinessProduct[]>> {
  const [{ data: products, error }, { data: details, error: detailsError }] = await Promise.all([
    db.from("products").select(PRODUCT_COLUMNS).eq("tenant_id", tenantId).eq("type", "product").is("deleted_at", null).order("sort_order").order("name"),
    db.from("delivery_product_details").select("*").eq("tenant_id", tenantId),
  ]);
  if (error || detailsError) return deliveryError(error ?? detailsError);
  const byProduct = new Map(((details ?? []) as ProductSale[]).map((row) => [row.product_id, row]));
  return { ok: true, data: ((products ?? []) as ProductRow[]).map((row) => toProduct(row, byProduct.get(row.id))) };
}

async function checkProduct(values: BusinessProductValues): Promise<string | null> {
  try {
    await productNameSchema.validate(values.name);
    await productPriceSchema.validate(values.price);
  } catch (error) {
    return error instanceof Error ? error.message : "Revisa el producto.";
  }
  return saleProblem(values.sale);
}

/** The slug only has to be unique inside the business; a repeated name gets -2, -3… */
async function freeProductSlug(db: DeliveryDb, tenantId: string, name: string): Promise<string> {
  const base = slugify(name) || "producto";
  const { data } = await db.from("products").select("slug").eq("tenant_id", tenantId).like("slug", `${base}%`);
  const taken = new Set(((data ?? []) as Array<{ slug: string }>).map((row) => row.slug));
  let slug = base;
  for (let attempt = 2; taken.has(slug); attempt++) slug = `${base}-${attempt}`;
  return slug;
}

/** Creates or edits a product and how it is sold. Kilo products keep their price per kilo in products.price. */
export async function saveBusinessProduct(
  db: DeliveryDb,
  tenantId: string,
  productId: string | null,
  values: BusinessProductValues & { imageUrl?: string | null },
): Promise<ServiceResult<BusinessProduct>> {
  const problem = await checkProduct(values);
  if (problem) return { ok: false, error: { code: "validation", message: problem } };
  const sale: SaleSettings = {
    ...values.sale,
    gram_options: values.sale.sold_by === "kilo" ? [...new Set(values.sale.gram_options)].sort((a, b) => a - b) : [],
    by_money: values.sale.sold_by === "kilo" && values.sale.by_money,
    weight_g: values.sale.sold_by === "kilo" ? null : values.sale.weight_g,
    specs: values.sale.specs.map((group) => ({ label: group.label.trim(), choices: group.choices.map((choice) => choice.trim()), multiple: Boolean(group.multiple) })),
  };
  const fields = {
    name: values.name.trim(),
    price: Number(values.price),
    is_public: values.isPublic,
    unit: sale.sold_by === "kilo" ? "kg" : "unit",
    ...(values.imageUrl !== undefined ? { image_url: values.imageUrl } : {}),
  };

  let row: ProductRow;
  if (productId) {
    const { data, error } = await db.from("products").update(fields).eq("id", productId).eq("tenant_id", tenantId).is("deleted_at", null).select(PRODUCT_COLUMNS).maybeSingle();
    if (error) return deliveryError(error);
    if (!data) return { ok: false, error: { code: "not_found", message: "No encontramos este producto." } };
    row = data;
  } else {
    const slug = await freeProductSlug(db, tenantId, fields.name);
    const { data, error } = await db.from("products").insert({ ...fields, tenant_id: tenantId, slug, type: "product", track_stock: false }).select(PRODUCT_COLUMNS).single();
    if (error) return deliveryError(error);
    row = data;
    await db.from("product_inventory").insert({ product_id: row.id, quantity: 0 });
  }

  const { data: details, error: detailsError } = await db
    .from("delivery_product_details")
    .upsert({ product_id: row.id, tenant_id: tenantId, ...sale, updated_at: new Date().toISOString() }, { onConflict: "product_id" })
    .select("*")
    .single();
  if (detailsError) return deliveryError(detailsError);
  return { ok: true, data: toProduct(row, details) };
}
