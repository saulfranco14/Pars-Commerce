import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { sql } from "@/test/integration/setup";

const body = (path: string) => readFileSync(path, "utf8").replace(/^(BEGIN|COMMIT);$/gm, "");
const UNDO = new Error("undo");

describe("reversa de Tlaco a domicilio", () => {
  it("quita todo, deja los pedidos y se puede volver a aplicar", async () => {
    await sql.begin(async (tx) => {
      const [before] = await tx`select count(*)::int as count from orders`;
      await tx.unsafe(body("supabase/snippets/delivery_zone_min_rollback.sql"));
      await tx.unsafe(body("supabase/snippets/delivery_payments_rollback.sql"));
      await tx.unsafe(body("supabase/snippets/delivery_counter_rollback.sql"));
      await tx.unsafe(body("supabase/snippets/delivery_hours_loads_rollback.sql"));
      await tx.unsafe(body("supabase/snippets/delivery_functions_rollback.sql"));
      await tx.unsafe(body("supabase/snippets/delivery_core_rollback.sql"));
      await tx.unsafe(body("supabase/snippets/close_public_carts_rollback.sql"));
      const left = await tx`
        select relname as name from pg_class where relnamespace = 'public'::regnamespace and relname like 'delivery\_%'
        union all select proname from pg_proc where pronamespace = 'public'::regnamespace and proname like 'delivery\_%'`;
      expect(left).toEqual([]);
      const [after] = await tx`select count(*)::int as count from orders`;
      expect(after.count).toBe(before.count);

      await tx.unsafe(body("supabase/migrations/20261204000001_close_public_carts.sql"));
      await tx.unsafe(body("supabase/migrations/20261204000002_delivery_core.sql"));
      await tx.unsafe(body("supabase/migrations/20261204000003_delivery_functions.sql"));
      await tx.unsafe(body("supabase/migrations/20261205000001_delivery_hours_loads.sql"));
      await tx.unsafe(body("supabase/migrations/20261207000001_delivery_counter.sql"));
      await tx.unsafe(body("supabase/migrations/20261208000001_delivery_payments.sql"));
      await tx.unsafe(body("supabase/migrations/20261209000001_delivery_zone_min_businesses.sql"));
      // The test database keeps what it had.
      throw UNDO;
    }).catch((error: unknown) => {
      if (error !== UNDO) throw error;
    });
  });
});
