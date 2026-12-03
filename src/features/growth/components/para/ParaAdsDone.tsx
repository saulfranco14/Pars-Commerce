"use client";

import Link from "next/link";

import { ParaStoreHero } from "@/features/growth/components/para/ParaStoreHero";
import { Notification } from "@/components/ui/Notification";

import { PARA_PAGE_PATH } from "@/features/growth/constants/paraPages";
import { PARA_BLUE, paraColumn, paraLink, paraMain, paraPage } from "@/features/growth/constants/paraStyles";
import { formatAdPrice } from "@/features/growth/helpers/prospectAds";

import type { CSSProperties } from "react";
import type { ParaAdsDoneProps } from "@/features/growth/interfaces/paraAds";

/** The ads are on their phone: what to do with them, and the store where those customers would order. */
export function ParaAdsDone({ page, token, data, onBack }: ParaAdsDoneProps) {
  const href = `/para/${encodeURIComponent(token)}${PARA_PAGE_PATH.tienda}`;
  const star = page.ads.find((ad) => ad.kind === "prod");
  return (
    <div className={paraPage} style={{ "--shop": data.store.color } as CSSProperties}>
      <main className={`${paraColumn} justify-between gap-5 text-[#0f1c33]!`}>
        <div className="grid gap-6 px-5 pt-9">
          <div className="grid gap-3">
            <h1 className="text-4xl font-extrabold leading-[1.04] tracking-[-0.03em] text-balance">Sus anuncios ya están en su celular</h1>
            <p className="text-[17px] font-medium leading-normal text-[#3a4a66]">Súbalos a su Estado. Y para cuando le pregunten, mire la tienda que le armamos:</p>
            {page.saved === "downloads" ? <p className="text-sm text-[#3a4a66]">Si su celular le preguntó, toque «Permitir» para que bajen los 4.</p> : null}
          </div>
          {page.notice ? <Notification tone={page.notice.tone} message={page.notice.message} onDismiss={page.clearNotice} /> : null}
          <Link href={href} aria-label={`Ver la tienda de ${data.store.name}`} className="relative block overflow-hidden rounded-4xl focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[#2465d3]">
            <ParaStoreHero as="p" store={{ ...data.store, place: star ? `${star.headline} ${formatAdPrice(star.price)}` : data.store.place }} className="h-96" />
          </Link>
        </div>
        <div className="sticky bottom-0 grid gap-1 bg-white px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-2">
          <Link href={href} className={`${paraMain} ${PARA_BLUE}`}>Ver mi tienda</Link>
          <div className="flex justify-center gap-6">
            <button type="button" disabled={Boolean(page.busy)} onClick={() => void page.share()} className={paraLink}>{page.busy === "share" ? "Abriendo…" : "Compartir"}</button>
            <button type="button" onClick={onBack} className={paraLink}>Ver mis anuncios</button>
          </div>
        </div>
      </main>
    </div>
  );
}
