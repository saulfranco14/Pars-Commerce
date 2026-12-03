"use client";
import Link from "next/link";
import { Coins, Package, X } from "lucide-react";
import { useStudioHomeInvite } from "../hooks/useStudioHomeInvite";
import { StudioActionLink } from "./StudioActionLink";
import { Skeleton } from "@/components/ui/Skeleton";

/** Business home, above everything: the invitation to Studio until it is closed. */
export function StudioHomeBanner() {
  const { show, loading, first, tlacos, href, sampleUrl, close } = useStudioHomeInvite();
  if (loading) return <Skeleton className="h-60 rounded-3xl sm:h-44" />;
  if (!show) return null;
  return (
    <section
      aria-labelledby="studio-home-banner"
      className="relative grid gap-4.5 overflow-hidden rounded-3xl bg-accent-hover px-5 dark:bg-blue-800 pb-5 pt-5.5 text-white sm:flex sm:items-center sm:gap-7 sm:px-7 sm:py-6"
    >
      <button
        type="button"
        onClick={close}
        aria-label="Cerrar aviso de Tlaco Studio"
        className="absolute right-2 top-2 z-10 inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full transition-colors hover:bg-white/15 focus-visible:outline-2 focus-visible:outline-white"
      >
        <X className="h-5 w-5" aria-hidden />
      </button>

      <div className="flex items-end justify-between gap-3 sm:flex-1 sm:flex-row-reverse sm:items-center sm:justify-end sm:gap-7">
        <div className="grid min-w-0 gap-2">
          <p className="text-[15px] font-bold">Tlaco Studio</p>
          <h2
            id="studio-home-banner"
            className="whitespace-nowrap text-2xl font-extrabold leading-tight tracking-[-0.03em] min-[390px]:text-[1.75rem] sm:text-3xl"
          >
            {first ? "Haz tu anuncio" : "Haz otro anuncio"}
          </h2>
          {tlacos > 0 ? (
            <p className="inline-flex items-center gap-2 whitespace-nowrap text-[17px] font-bold">
              <Coins className="h-5 w-5 text-[#ffd26b]" aria-hidden />
              <span><span className="tabular-nums">{tlacos}</span> Tlacos de regalo</span>
            </p>
          ) : null}
        </div>
        <div
          aria-hidden
          className="relative mr-1 mt-6 aspect-4/5 w-18 shrink-0 rotate-5 overflow-hidden rounded-xl border-4 border-white bg-white sm:mr-0 sm:mt-0 sm:w-24 sm:-rotate-5"
        >
          <span className="flex h-full flex-col items-center justify-center gap-1.5 text-blue-700">
            <Package className="h-7 w-7" />
            <span className="text-lg leading-none font-extrabold tracking-tight text-slate-900">$120</span>
          </span>
          {sampleUrl ? (
            // eslint-disable-next-line @next/next/no-img-element -- server-drawn PNG behind auth, not an optimizable asset.
            <img src={sampleUrl} alt="" width={1080} height={1350} className="absolute inset-0 h-full w-full object-cover" />
          ) : null}
        </div>
      </div>

      <Link
        href={href}
        className="inline-flex min-h-13 w-full items-center justify-center rounded-xl bg-white px-8 text-[17px] font-extrabold text-blue-800 transition hover:bg-blue-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:mr-10 sm:w-auto"
      >
        Probar
      </Link>
    </section>
  );
}

/** In the home header, the usual way into Studio once the banner is gone. */
export function StudioHomeLink() {
  const { show, loading } = useStudioHomeInvite();
  return show || loading ? null : (
    <StudioActionLink label="Crear publicidad con Studio" wide />
  );
}
