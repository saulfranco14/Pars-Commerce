"use client";

import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { yupResolver } from "@hookform/resolvers/yup";
import Link from "next/link";

import { useParaSession } from "@/features/growth/hooks/useParaSession";
import { useParaSignup } from "@/features/growth/hooks/useParaSignup";
import { Notification } from "@/components/ui/Notification";
import { GiroPhoto } from "@/features/growth/components/para/GiroPhoto";
import { ParaSavedView } from "@/features/growth/components/para/ParaSavedView";
import { StoreSign } from "@/features/growth/components/para/StoreSign";

import { PARA_PAGE_PATH } from "@/features/growth/constants/paraPages";
import { PARA_SHOP, paraColumn, paraInput, paraLabel, paraMain, paraPage } from "@/features/growth/constants/paraStyles";
import { paraSignupSchema } from "@/features/growth/validations/paraSignupSchema";
import { formatMexicanPhoneInput } from "@/lib/phone";

import type { CSSProperties } from "react";
import type { ParaSignupValues, ParaViewProps } from "@/features/growth/interfaces/paraAds";

/** «Guardar»: their sign on the counter first, then only what we don't know yet. */
export function ParaSaveView({ token, data }: ParaViewProps) {
  useParaSession(token, "guardar");
  const { store, prefill } = data;
  const signup = useParaSignup(token, prefill);
  const [editing, setEditing] = useState(!prefill.businessName || !prefill.phone);
  const { register, control, handleSubmit, watch, formState: { errors } } = useForm<ParaSignupValues>({
    resolver: yupResolver(paraSignupSchema),
    defaultValues: { businessName: prefill.businessName, phone: formatMexicanPhoneInput(prefill.phone), email: "", password: "" },
  });
  const style = { "--shop": store.color } as CSSProperties;
  const name = watch("businessName").trim() || store.name;
  const path = `/para/${encodeURIComponent(token)}${PARA_PAGE_PATH.tienda}`;

  if (signup.saved) return <div style={style}><ParaSavedView saved={signup.saved} data={data} /></div>;

  return (
    <div style={style} className={paraPage}>
      <main className={paraColumn}>
        <section data-para-section="letrero" aria-label="Su letrero para el mostrador" className="relative flex h-[440px] shrink-0 items-center justify-center overflow-hidden bg-[#2a2a2e]">
          {store.heroUrl ? <><GiroPhoto src={store.heroUrl} alt="" priority className="blur-[2px]" /><span aria-hidden className="absolute inset-0 bg-black/30" /></> : null}
          <StoreSign name={name} url={`https://tlaco.app${path}`} className="relative h-[330px] w-[234px] shadow-[0_30px_50px_rgba(0,0,0,0.5)]" />
        </section>

        <form id="para-save" noValidate onSubmit={handleSubmit(signup.submit)} className="grid flex-1 content-start gap-4 px-4 pb-4 pt-5.5">
          <div className="grid gap-2.5">
            <h1 className="text-3xl font-extrabold leading-[1.06] tracking-[-0.03em] text-balance">Este es su letrero. Guárdelo y es suyo.</h1>
            <p className="text-base font-medium leading-normal text-[#4a4a50]">Se queda con su tienda, sus precios y sus 4 anuncios. No cuesta y no pide tarjeta.</p>
          </div>
          {signup.error ? <Notification tone="error" message={signup.error} onDismiss={signup.clearError} /> : null}

          {editing || errors.businessName || errors.phone ? (
            <>
              <label className={paraLabel}>
                Su negocio
                <input autoComplete="organization" aria-invalid={Boolean(errors.businessName)} className={paraInput} {...register("businessName")} />
                {errors.businessName ? <span role="alert" className="text-sm font-semibold text-red-700">{errors.businessName.message}</span> : null}
              </label>
              <Controller
                control={control}
                name="phone"
                render={({ field }) => (
                  <label className={paraLabel}>
                    Su WhatsApp
                    <input type="tel" inputMode="tel" autoComplete="tel" placeholder="55 1234 5678" aria-invalid={Boolean(errors.phone)} className={paraInput} value={field.value} onBlur={field.onBlur} onChange={(event) => field.onChange(formatMexicanPhoneInput(event.target.value))} />
                    {errors.phone ? <span role="alert" className="text-sm font-semibold text-red-700">{errors.phone.message}</span> : null}
                  </label>
                )}
              />
            </>
          ) : null}
          <label className={paraLabel}>
            Su correo
            <input type="email" inputMode="email" autoComplete="email" placeholder="sucorreo@gmail.com" aria-invalid={Boolean(errors.email)} className={paraInput} {...register("email")} />
            {errors.email ? <span role="alert" className="text-sm font-semibold text-red-700">{errors.email.message}</span> : null}
          </label>
          <label className={paraLabel}>
            Invente una contraseña
            <input type="password" autoComplete="new-password" placeholder="Mínimo 8 caracteres" aria-invalid={Boolean(errors.password)} className={paraInput} {...register("password")} />
            {errors.password ? <span role="alert" className="text-sm font-semibold text-red-700">{errors.password.message}</span> : null}
          </label>
          {!editing ? (
            <p className="text-sm font-medium leading-normal text-[#4a4a50]">
              Sus pedidos avisan al {formatMexicanPhoneInput(prefill.phone)}.{" "}
              <button type="button" onClick={() => setEditing(true)} className="inline-flex min-h-11 cursor-pointer items-center font-bold text-[#1d1d1f] underline underline-offset-4">Cambiar</button>
            </p>
          ) : null}
        </form>

        <div className="sticky bottom-0 grid gap-2.5 bg-white px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2.5">
          <button type="submit" form="para-save" disabled={signup.saving} className={`${paraMain} ${PARA_SHOP}`}>{signup.saving ? "Guardando…" : "Guardar"}</button>
          <p className="text-center text-[13px] font-medium text-[#4a4a50]">
            Al guardar acepta los <Link href="/terminos" className="underline">Términos</Link> y el <Link href="/privacidad" className="underline">Aviso de Privacidad</Link>.
          </p>
        </div>
      </main>
    </div>
  );
}
