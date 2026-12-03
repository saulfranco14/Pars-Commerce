import { OpeningConfetti } from "@/components/opening/OpeningConfetti";
import { ShopFront } from "@/components/opening/ShopFront";

import { openingColors } from "@/lib/opening/openingColors";

import type { LegalCongratsProps } from "@/types/opening";

/** The agreement is signed: the owner's own shop, with the ribbon still to cut. */
export function LegalCongrats({ titleId, name, themeColor, agreementHref, opensOrders, onContinue }: LegalCongratsProps) {
  const { color, ink } = openingColors(themeColor);

  return (
    <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="fixed inset-0 z-80 overflow-y-auto" style={{ backgroundColor: color, color: ink }}>
      <div className="relative mx-auto grid min-h-dvh grid-rows-[auto_1fr_auto] gap-[min(1.5rem,2.5dvh)] overflow-hidden px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-[10.5dvh] lg:grid-cols-[30rem_32rem] lg:grid-rows-2 lg:justify-center lg:gap-x-16 lg:gap-y-8 lg:py-0">
        <OpeningConfetti />
        <div className="relative grid content-start gap-3.5 text-center lg:content-end lg:gap-5 lg:text-left">
          <h1 id={titleId} className="text-[clamp(2.75rem,14.5vw,3.75rem)] font-extrabold leading-none tracking-[-0.045em] lg:text-[5.125rem]">¡Felicidades!</h1>
          <p className="text-xl font-semibold leading-snug text-balance wrap-anywhere lg:text-2xl">{name} ya puede abrir pedidos.</p>
        </div>
        <div className="relative flex min-h-0 items-center justify-center lg:col-start-2 lg:row-span-2 lg:row-start-1">
          <ShopFront name={name} color={color} className="animate-shop-rise max-h-[40dvh] w-full max-w-87.5 lg:max-h-none lg:max-w-none" />
        </div>
        <div className="relative grid content-start gap-2 text-center lg:flex lg:items-start lg:gap-7">
          <button
            type="button"
            autoFocus
            onClick={onContinue}
            className="inline-flex min-h-14.5 w-full cursor-pointer items-center justify-center rounded-2xl bg-white px-6 text-lg font-extrabold text-[#0f1c33] transition active:scale-[0.99] focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-current lg:w-46"
          >
            {opensOrders ? "Abrir" : "Entrar"}
          </button>
          {agreementHref ? (
            <a href={agreementHref} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center justify-center text-lg font-bold underline underline-offset-4 focus-visible:outline-3 focus-visible:outline-current lg:min-h-14.5">
              Ver mi acuerdo
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}
