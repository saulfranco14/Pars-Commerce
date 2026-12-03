"use client";

import { useHistoryStep } from "@/features/growth/hooks/useHistoryStep";
import { useParaSession } from "@/features/growth/hooks/useParaSession";
import { useParaStore } from "@/features/growth/hooks/useParaStore";
import { GiroPhoto } from "@/features/growth/components/para/GiroPhoto";
import { ParaOrderTicket } from "@/features/growth/components/para/ParaOrderTicket";
import { ParaStoreHero } from "@/features/growth/components/para/ParaStoreHero";
import { StoreQuantity } from "@/features/growth/components/para/StoreQuantity";

import { PARA_SHOP, paraColumn, paraMain, paraPage } from "@/features/growth/constants/paraStyles";
import { formatAdPrice } from "@/features/growth/helpers/prospectAds";

import type { CSSProperties } from "react";
import type { ParaViewProps } from "@/features/growth/interfaces/paraAds";

/** «Su tienda»: the owner sees their own business open, sets their color and price, and orders like a customer. */
export function ParaStoreView({ token, data }: ParaViewProps) {
  useParaSession(token, "tienda");
  const { store } = data;
  const shop = useParaStore(token, store);
  const { step, go, back } = useHistoryStep<"tienda" | "pedido">("tienda");
  const style = { "--shop": shop.color } as CSSProperties;
  const [star, ...rest] = shop.items;

  if (step === "pedido") return <div style={style}><ParaOrderTicket token={token} data={data} order={shop.order} onBack={back} /></div>;

  return (
    <div style={style} className={paraPage}>
      <main className={paraColumn}>
        <div className="flex min-h-15 items-center justify-between gap-2 pl-4 pr-2">
          <p id="shop-color" className="text-sm font-semibold leading-tight text-balance">¿De qué color es su negocio?</p>
          <div role="group" aria-labelledby="shop-color" className="flex shrink-0">
            {store.colors.map((color) => (
              <button key={color.value} type="button" aria-label={color.label} aria-pressed={shop.color === color.value} onClick={() => shop.setColor(color.value)} className="flex h-11 w-10 cursor-pointer items-center justify-center rounded-full focus-visible:outline-3 focus-visible:outline-[#2465d3]">
                <span className={`h-6 w-6 rounded-full ${shop.color === color.value ? "ring-2 ring-current ring-offset-3" : ""}`} style={{ background: color.value, color: color.value }} />
              </button>
            ))}
          </div>
        </div>

        <ParaStoreHero store={store} className="h-72 shrink-0" />

        <div data-para-section="tienda" className="flex flex-1 flex-col px-4 pt-4">
          <section aria-label={star.name} className="grid gap-3 pb-4">
            {store.photoUrl ? (
              <div className="relative h-44 overflow-hidden rounded-3xl bg-[#f3f3f5]"><GiroPhoto src={store.photoUrl} alt={star.name} subject="product" /></div>
            ) : (
              <label className="grid gap-2 rounded-3xl bg-[#f3f3f5] p-5 text-xl font-extrabold tracking-tight">
                ¿Qué es lo que más vende?
                <input value={shop.name} onChange={(event) => shop.setName(event.target.value)} placeholder="Escríbalo aquí" autoComplete="off" className="min-h-13 w-full rounded-2xl border-2 border-dashed border-[#8a8a90] bg-white px-4 text-lg font-bold focus:border-(--shop) focus:outline-none" />
              </label>
            )}
            <div className="flex items-center justify-between gap-3">
              <div className="grid min-w-0 gap-1.5">
                <h2 className="text-[22px] font-extrabold leading-tight tracking-tight wrap-anywhere">{star.name}</h2>
                <label className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm font-semibold text-[#55555c]">
                  <span className="inline-flex min-h-11 items-center rounded-xl border-2 border-dashed border-[#8a8a90] px-3 text-[22px] font-extrabold text-[#1d1d1f] focus-within:border-(--shop)">
                    $
                    <input value={shop.price} onChange={(event) => shop.setPrice(event.target.value)} inputMode="numeric" aria-label={`Su precio de ${star.name}`} size={Math.max(shop.price.length, 2)} className="min-w-0 bg-transparent font-extrabold focus:outline-none" />
                  </span>
                  Ponga su precio
                </label>
              </div>
              <StoreQuantity big name={star.name} quantity={shop.quantities[0]} onChange={(by) => shop.change(0, by)} />
            </div>
          </section>

          {rest.map((item, index) => (
            <div key={item.name} data-para-item={item.name} className="flex min-h-16 items-center justify-between gap-3 border-t border-[#e6e6ea] py-2">
              <p className="min-w-0 text-[17px] font-bold leading-snug">
                {item.name}
                <span className="block text-[15px] font-semibold text-[#55555c]">{formatAdPrice(String(item.price))}</span>
              </p>
              <StoreQuantity name={item.name} quantity={shop.quantities[index + 1]} onChange={(by) => shop.change(index + 1, by)} />
            </div>
          ))}
        </div>

        <div className="sticky bottom-0 grid gap-2.5 bg-white px-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3 shadow-[0_-12px_24px_rgba(255,255,255,0.9)]">
          <p className="text-center text-sm font-semibold text-[#55555c]">{store.services ? "Agende como si fuera su cliente" : "Haga un pedido como si fuera su cliente"}</p>
          <button
            type="button"
            disabled={!shop.order.total}
            onClick={() => { shop.reportOrder(); go("pedido"); }}
            className={`${paraMain} ${PARA_SHOP} justify-between!`}
          >
            <span>{store.services ? "Agendar" : "Pedir"}</span>
            <span className="tabular-nums">{formatAdPrice(String(shop.order.total))}</span>
          </button>
        </div>
      </main>
    </div>
  );
}
