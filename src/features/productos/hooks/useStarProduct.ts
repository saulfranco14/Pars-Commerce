import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";

import { useActiveTenant } from "@/stores/useTenantStore";

import { starProductSchema } from "@/features/productos/validations/starProductSchema";
import { ApiFetchError } from "@/services/apiFetch";
import { create, update } from "@/services/productsService";
import { uploadProductImage } from "@/lib/supabase/storage";
import { validateImageSize } from "@/lib/uploadUtils";
import { slugify } from "@/lib/slugify";

import type { StarProductValues } from "@/features/productos/interfaces/starProduct";

/** Photo, name and price: the product goes into the store with its photo, then Studio makes its ad. */
export function useStarProduct(tenantSlug: string) {
  const router = useRouter();
  const tenant = useActiveTenant();
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<StarProductValues>({ resolver: yupResolver(starProductSchema), defaultValues: { name: "", price: "" } });

  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  function pick(next: File | null) {
    setError(null);
    if (!next) return;
    const tooBig = validateImageSize(next);
    if (tooBig) {
      setError(tooBig);
      return;
    }
    setFile(next);
  }

  async function createProduct(values: StarProductValues, tenantId: string) {
    const base = { tenant_id: tenantId, name: values.name.trim(), price: Number(values.price), cost_price: 0, type: "product", track_stock: false, is_public: true };
    const slug = slugify(values.name) || "producto";
    try {
      return await create({ ...base, slug });
    } catch (err) {
      // The starter catalog may already use that name: same product, its own address.
      if (err instanceof ApiFetchError && err.status === 409) return create({ ...base, slug: `${slug}-${Date.now().toString(36).slice(-4)}` });
      throw err;
    }
  }

  const submit = form.handleSubmit(async (values) => {
    if (!tenant) return;
    if (!file) {
      setError("Tómele una foto a lo que más vende.");
      return;
    }
    setError(null);
    try {
      const product = await createProduct(values, tenant.id);
      const url = await uploadProductImage(file, tenant.id, product.id);
      await update(product.id, { image_urls: [url] });
      router.push(`/dashboard/${encodeURIComponent(tenantSlug)}/studio/nuevo?source=product&id=${product.id}&quick=1`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "No pudimos guardar su producto. Intente de nuevo.");
    }
  });

  return { form, submit, file, preview, pick, error, clearError: () => setError(null), ready: Boolean(tenant) };
}
