/**
 * Two weeks of believable sales for the test car wash, so the Monday report can be seen working end to end.
 * Only touches the given tenant: its orders tagged source = 'demo_reporte', its primary pickup point when it
 * sits at 0,0, its expenses, the stock of one beer and its week reports (deleted so the next visit rebuilds one).
 *   npx tsx --env-file=.env.local scripts/demo/seedWeekReportDemo.ts --tenant autolavado-villada --lat 19.4125159 --lng -98.9773551 --prod
 * Re-running replaces the demo orders; nothing else of the business is changed.
 */
import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const DEMO_SOURCE = "demo_reporte";

function option(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index > -1 ? process.argv[index + 1] : undefined;
}

function client(): SupabaseClient {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) throw new Error("Faltan NEXT_PUBLIC_SUPABASE_URL y SUPABASE_SERVICE_ROLE_KEY.");
  if (!/^http:\/\/(127\.0\.0\.1|localhost)/.test(url) && !process.argv.includes("--prod")) throw new Error(`${new URL(url).host} no es local: agrega --prod.`);
  return createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

function mexicoToday(): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: "America/Mexico_City" });
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T12:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** Mexico City has no daylight saving time. */
function at(date: string, hour: number, minute: number): string {
  return new Date(`${date}T${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}:00-06:00`).toISOString();
}

/** Deterministic pseudo-random numbers, so every run gives the same week. */
function seeded(seed: number) {
  let state = seed;
  return () => ((state = (state * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
}

interface Product { id: string; name: string; price: number; type: string }

async function main() {
  const db = client();
  const slug = option("--tenant");
  if (!slug) throw new Error("Uso: --tenant <slug> [--lat N --lng N] [--prod]");
  const { data: tenant } = await db.from("tenants").select("id, name").eq("slug", slug).maybeSingle();
  if (!tenant) throw new Error(`No existe el negocio ${slug}`);
  const tenantId = tenant.id as string;

  const lat = Number(option("--lat")), lng = Number(option("--lng"));
  if (lat && lng) {
    const { data: points } = await db.from("tenant_pickup_points").select("id, latitude, longitude, is_primary").eq("tenant_id", tenantId).eq("is_active", true).order("is_primary", { ascending: false });
    const primary = (points ?? [])[0];
    if (primary && (!primary.latitude || !primary.longitude)) {
      await db.from("tenant_pickup_points").update({ latitude: lat, longitude: lng }).eq("id", primary.id);
      console.log("Dirección principal ubicada en el mapa.");
    }
  }

  const { data: catalog } = await db.from("products").select("id, name, price, type").eq("tenant_id", tenantId).is("deleted_at", null);
  const byName = new Map(((catalog ?? []) as Product[]).map((product) => [product.name, product]));
  const pick = (name: string) => {
    const product = byName.get(name);
    if (!product) throw new Error(`Falta el producto «${name}» en ${slug}`);
    return product;
  };
  const washes = [pick("Lavado bronce carro"), pick("Lavador oro carro"), pick("Lavado bronce camioneta"), pick("Lavado oro camioneta")];
  const extras = [pick("Encerado"), pick("Lavado de motor")];
  const corona = pick("Corona 473"), modelo = pick("Cerveza Modelo 473 ml"), cafe = pick("Café del dia");

  const { data: old } = await db.from("orders").select("id").eq("tenant_id", tenantId).eq("source", DEMO_SOURCE);
  const oldIds = (old ?? []).map((row) => row.id as string);
  for (let index = 0; index < oldIds.length; index += 200) {
    const chunk = oldIds.slice(index, index + 200);
    await db.from("order_items").delete().in("order_id", chunk);
    await db.from("orders").delete().in("id", chunk);
  }
  await db.from("inventory_movements").delete().eq("product_id", corona.id).eq("reference", DEMO_SOURCE);

  const today = mexicoToday();
  const thisWeekStart = addDays(today, -6), previousStart = addDays(today, -13);
  const random = seeded(20261129);
  let created = 0, coronaStock = 6;
  const coronaMoves: Array<{ product_id: string; type: string; quantity: number; reference: string; created_at: string }> = [
    { product_id: corona.id, type: "restock", quantity: 6, reference: DEMO_SOURCE, created_at: at(thisWeekStart, 8, 0) },
  ];

  for (let offset = 0; offset < 14; offset++) {
    const date = addDays(previousStart, offset);
    const thisWeek = date >= thisWeekStart;
    const weekday = new Date(`${date}T12:00:00Z`).getUTCDay();
    const weekend = weekday === 0 || weekday === 6;
    // This week fell: fewer cars in the morning and a rainy Wednesday.
    let cars = weekend ? 13 : 6;
    if (thisWeek) cars = weekday === 3 ? 2 : Math.round(cars * 0.8);
    for (let car = 0; car < cars; car++) {
      const morning = car < cars * 0.45;
      const hour = morning ? 9 + Math.floor(random() * 3) : 12 + Math.floor(random() * 6);
      if (thisWeek && morning && random() < 0.35) continue;
      const lines: Array<{ product: Product; quantity: number }> = [{ product: washes[Math.floor(random() * washes.length)], quantity: 1 }];
      if (random() < 0.25) lines.push({ product: extras[Math.floor(random() * extras.length)], quantity: 1 });
      if (weekend && random() < 0.6) {
        const wantsCorona = random() < 0.7;
        if (wantsCorona && (!thisWeek || coronaStock > 0)) {
          lines.push({ product: corona, quantity: 1 });
          if (thisWeek) {
            coronaStock -= 1;
            coronaMoves.push({ product_id: corona.id, type: "sale", quantity: -1, reference: DEMO_SOURCE, created_at: at(date, hour, 30) });
          }
        } else lines.push({ product: modelo, quantity: 1 });
      } else if (random() < 0.3) lines.push({ product: cafe, quantity: 1 });

      const total = lines.reduce((sum, line) => sum + line.product.price * line.quantity, 0);
      const paidAt = at(date, hour, Math.floor(random() * 50));
      const { data: order, error } = await db.from("orders").insert({ tenant_id: tenantId, status: "paid", total, subtotal: total, paid_total: total, paid_at: paidAt, created_at: paidAt, source: DEMO_SOURCE, payment_method: "efectivo" }).select("id").single();
      if (error) throw new Error(`orden: ${error.message}`);
      const { error: itemsError } = await db.from("order_items").insert(lines.map((line) => ({ order_id: order.id, product_id: line.product.id, quantity: line.quantity, unit_price: line.product.price, subtotal: line.product.price * line.quantity })));
      if (itemsError) throw new Error(`productos: ${itemsError.message}`);
      created++;
    }
  }
  for (const [date, total] of [[addDays(today, -2), 130], [addDays(today, -1), 140]] as const) {
    await db.from("orders").insert({ tenant_id: tenantId, status: "pending_payment", total, subtotal: total, created_at: at(date, 16, 10), source: DEMO_SOURCE });
  }
  await db.from("inventory_movements").insert(coronaMoves);
  await db.from("product_inventory").upsert({ product_id: corona.id, quantity: Math.max(0, coronaStock) }, { onConflict: "product_id" });
  await db.from("tenant_expenses").upsert({ tenant_id: tenantId, monthly_fixed: 18000, cost_ratio: 0.25, open_days: 30, updated_at: new Date().toISOString() }, { onConflict: "tenant_id" });
  await db.from("tenant_zone_watch").delete().eq("tenant_id", tenantId);
  await db.from("tenant_week_reports").delete().eq("tenant_id", tenantId);

  console.log(`${tenant.name}: ${created} ventas pagadas en 14 días, 2 pedidos sin pagar, Corona agotada (${Math.max(0, coronaStock)} en existencia), gastos de $18,000 al mes. El reporte se arma al abrir «Reporte del lunes».`);
}

main().catch((error) => {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
});
