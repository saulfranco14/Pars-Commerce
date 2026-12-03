"use client";

import Link from "next/link";
import { QRCodeCanvas, QRCodeSVG } from "qrcode.react";

import { useSavedStore } from "@/features/growth/hooks/useSavedStore";
import { Notification } from "@/components/ui/Notification";
import { GiroPhoto } from "@/features/growth/components/para/GiroPhoto";

import { PARA_INK, PARA_SHOP, paraColumn, paraMain, paraPage, paraSmall } from "@/features/growth/constants/paraStyles";
import { storeSans } from "@/features/sitio/constants/storeFonts";

import type { ParaSavedViewProps } from "@/features/growth/interfaces/paraAds";

const stepBox = "relative flex h-28 w-28 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-[#f3f3f5]";
const quiet = "border border-[#b9b9c0] bg-white text-[#1d1d1f] focus-visible:outline-[#1d1d1f]";

/** Right after saving: the store is online, and what is left for the first order. */
export function ParaSavedView({ saved, data }: ParaSavedViewProps) {
  const { store, sender, helpUrl } = data;
  const actions = useSavedStore(saved, store.color, storeSans.style.fontFamily);
  const storeUrl = `https://${saved.storeUrl}`;

  return (
    <div className={paraPage}>
      <main className={`${paraColumn} justify-between`}>
        <div>
          <header className="grid gap-3 bg-(--shop) px-5 pb-7 pt-10 text-white">
            <h1 className="text-[44px] font-extrabold leading-none tracking-[-0.035em] text-balance wrap-anywhere">{saved.name} ya está en línea</h1>
            <a href={storeUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-[17px] font-bold underline underline-offset-4 wrap-anywhere">{saved.storeUrl}</a>
          </header>

          <div className="grid gap-5 px-5 py-6">
            <h2 className="text-[22px] font-extrabold tracking-tight">Para su primer pedido</h2>
            {actions.notice ? <Notification tone={actions.notice.tone} message={actions.notice.message} onDismiss={actions.clearNotice} /> : null}
            <ol className="grid gap-5">
              <li className="grid gap-3 rounded-3xl bg-[#f3f3f5] p-5">
                <p className="text-[17px] font-semibold leading-snug"><b className="font-extrabold">Abra sus pedidos.</b> Diga dónde entrega y cómo le pagan. Sin este paso sus clientes ven la tienda, pero todavía no pueden pedir.</p>
                <Link href={`/dashboard/preparar-negocio?tenant=${encodeURIComponent(saved.tenantId)}`} className={`${paraSmall} w-full ${PARA_SHOP}`}>Abrir pedidos</Link>
              </li>
              <li className="flex items-center gap-4">
                <div className={stepBox}>
                  {store.photoUrl ? <GiroPhoto src={store.photoUrl} alt="" subject="product" sizes="112px" /> : <span className="px-2 text-center text-lg font-extrabold leading-tight">{store.star.name}</span>}
                </div>
                <div className="grid min-w-0 flex-1 gap-2.5">
                  <p className="text-[17px] font-semibold leading-snug"><b className="font-extrabold">Suba su anuncio a su Estado.</b> Va con el link de su tienda.</p>
                  <button type="button" disabled={Boolean(actions.busy)} onClick={() => void actions.share()} className={`${paraSmall} w-full ${quiet}`}>{actions.busy === "share" ? "Abriendo…" : "Compartir"}</button>
                </div>
              </li>
              <li className="flex items-center gap-4 border-t border-[#e6e6ea] pt-5">
                <div className={stepBox}><QRCodeSVG value={storeUrl} size={78} level="M" marginSize={0} aria-hidden /></div>
                <div className="grid min-w-0 flex-1 gap-2.5">
                  <p className="text-[17px] font-semibold leading-snug"><b className="font-extrabold">Ponga su letrero en el mostrador.</b> Sale listo para imprimir.</p>
                  <button type="button" disabled={Boolean(actions.busy)} onClick={() => void actions.downloadSign()} className={`${paraSmall} w-full ${quiet}`}>{actions.busy === "sign" ? "Descargando…" : "Descargar"}</button>
                </div>
              </li>
            </ol>
            {helpUrl ? (
              <p className="border-t border-[#e6e6ea] pt-4 text-base font-medium leading-normal text-[#4a4a50]">
                ¿Se atora con algo? {sender?.firstName ?? "Alguien de Tlaco"} le contesta por WhatsApp.{" "}
                <a href={helpUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center font-bold text-[#1d1d1f] underline underline-offset-4">Escribirle</a>
              </p>
            ) : null}
          </div>
        </div>

        <div className="sticky bottom-0 bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-3">
          <Link href={`/dashboard/${encodeURIComponent(saved.slug)}`} className={`${paraMain} ${PARA_INK}`}>Entrar a mi negocio</Link>
        </div>
        {/* Only the source of the printed sign. */}
        <QRCodeCanvas ref={actions.qr} value={storeUrl} size={640} level="M" marginSize={0} className="hidden" aria-hidden />
      </main>
    </div>
  );
}
