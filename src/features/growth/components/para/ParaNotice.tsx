import Link from "next/link";

import { PARA_BLUE, paraColumn, paraLink, paraMain, paraPage } from "@/features/growth/constants/paraStyles";

import type { ParaNoticeProps } from "@/features/growth/interfaces/paraAds";

/** A page that can't do its job right now (no visits there, already saved) says so and offers what does work. */
export function ParaNotice({ title, text, action, helpUrl }: ParaNoticeProps) {
  return (
    <div className={paraPage}>
      <main className={`${paraColumn} justify-between gap-8 px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-16 sm:pb-8`}>
        <div className="grid gap-4">
          <h1 className="text-4xl font-extrabold leading-[1.05] tracking-[-0.03em] text-balance">{title}</h1>
          <p className="text-lg font-medium leading-normal text-[#4a4a50]">{text}</p>
        </div>
        <div className="grid gap-1">
          <Link href={action.href} className={`${paraMain} ${PARA_BLUE}`}>{action.label}</Link>
          {helpUrl ? <a href={helpUrl} target="_blank" rel="noopener noreferrer" data-para-action="help:final" className={paraLink}>Escribir por WhatsApp</a> : null}
        </div>
      </main>
    </div>
  );
}
