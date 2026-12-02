"use client";

import Link from "next/link";
import { Controller } from "react-hook-form";
import { ArrowLeft, Camera, ImageIcon, RefreshCw } from "lucide-react";

import { useStarProduct } from "@/features/productos/hooks/useStarProduct";
import { actionPair, adminActionButtonPrimary, adminActionButtonSecondary } from "@/components/admin/actionButtonClasses";
import { CurrencyInput } from "@/components/ui/CurrencyInput";
import { FormInput } from "@/components/ui/FormInput";
import { Notification } from "@/components/ui/Notification";

import { formatCurrency } from "@/features/qr/helpers/format";

import type { StarProductViewProps } from "@/features/productos/interfaces/starProduct";

/** «Su producto estrella»: a photo with name and price goes into the store, and its ad comes next. */
export function StarProductView({ tenantSlug }: StarProductViewProps) {
  const { form, submit, preview, pick, error, clearError, ready } = useStarProduct(tenantSlug);
  const { register, control, watch, formState: { errors, isSubmitting } } = form;
  const name = watch("name").trim();
  const price = Number(watch("price"));
  const home = `/dashboard/${encodeURIComponent(tenantSlug)}`;

  return (
    <form noValidate onSubmit={submit} className="mx-auto grid w-full max-w-xl gap-4">
      <Link href={home} className="-ml-1 inline-flex min-h-11 w-fit items-center gap-2 px-1 text-sm font-semibold text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" aria-hidden />Inicio
      </Link>

      <div className="grid gap-1">
        <h1 className="text-2xl font-bold tracking-tight text-foreground">Así sale en su tienda</h1>
        <p className="text-sm text-muted-foreground">Tómele foto a lo que más vende y póngale nombre y precio.</p>
      </div>

      <section className="overflow-hidden rounded-3xl border border-border bg-surface" aria-label="Vista en su tienda">
        <label className="relative grid aspect-square cursor-pointer place-items-center bg-border-soft/40 focus-within:ring-2 focus-within:ring-accent">
          {preview ? (
            // eslint-disable-next-line @next/next/no-img-element -- local preview of the photo just taken, before upload.
            <img src={preview} alt="Foto de su producto" className="h-full w-full object-cover" />
          ) : (
            <span className="grid justify-items-center gap-2 p-6 text-center text-muted-foreground">
              <Camera className="h-10 w-10" aria-hidden />
              <span className="text-base font-semibold text-foreground">Tomar foto</span>
              <span className="text-sm">Con buena luz y de frente.</span>
            </span>
          )}
          <input type="file" accept="image/*" capture="environment" className="sr-only" onChange={(event) => pick(event.target.files?.[0] ?? null)} />
          {preview ? <span className="absolute right-3 top-3 inline-flex min-h-9 items-center gap-1.5 rounded-full bg-black/60 px-3 text-sm font-semibold text-white"><RefreshCw className="h-4 w-4" aria-hidden />Otra</span> : null}
        </label>
        <div className="flex items-baseline justify-between gap-3 px-4 py-3">
          <span className="truncate text-base font-bold text-foreground">{name || "Nombre del producto"}</span>
          <span className="shrink-0 text-lg font-bold tabular-nums text-foreground">{price > 0 ? formatCurrency(price) : "$—"}</span>
        </div>
      </section>

      {error ? <Notification tone="error" message={error} onDismiss={clearError} /> : null}

      <FormInput label="Nombre" placeholder="Ejemplo: Taco al pastor" autoComplete="off" error={errors.name?.message} {...register("name")} />
      <div className="grid gap-1.5">
        <span className="text-sm font-semibold text-foreground">Precio</span>
        <Controller control={control} name="price" render={({ field }) => <CurrencyInput value={field.value} onValueChange={field.onChange} onBlur={field.onBlur} aria-label="Precio" placeholder="0" />} />
        {errors.price?.message ? <p className="text-sm text-red-600 dark:text-red-400">{errors.price.message}</p> : null}
      </div>

      <p className="inline-flex items-start gap-2 rounded-2xl bg-accent/5 p-3 text-sm text-muted-foreground">
        <ImageIcon className="mt-0.5 h-4 w-4 shrink-0 text-accent" aria-hidden />
        Con esta foto le hacemos su anuncio para su Estado. Usa 1 de sus Tlacos de regalo.
      </p>

      <div className={`sticky bottom-0 -mx-4 border-t border-border-soft bg-surface px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 sm:static sm:mx-0 sm:border-0 sm:bg-transparent sm:p-0 ${actionPair}`}>
        <Link href={home} className={adminActionButtonSecondary}>Después</Link>
        <button type="submit" disabled={isSubmitting || !ready} className={adminActionButtonPrimary}>{isSubmitting ? "Guardando…" : "Guardar"}</button>
      </div>
    </form>
  );
}
