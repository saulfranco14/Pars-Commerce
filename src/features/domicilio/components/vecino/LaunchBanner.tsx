import { NeighborPhoto } from "@/features/domicilio/components/vecino/NeighborPhoto";

import type { LaunchBannerProps } from "@/features/domicilio/interfaces/neighborComponents";

/** «Envío $0 en todo tu mandado», always marked as a launch price. */
export function LaunchBanner({ imageUrl, maxStops }: LaunchBannerProps) {
  return (
    <section className="relative isolate overflow-hidden rounded-2xl bg-[#0f1c33] text-white" aria-label="Envío por lanzamiento">
      {imageUrl ? <NeighborPhoto src={imageUrl} alt="" sizes="(max-width: 1024px) 100vw, 720px" className="-z-10 opacity-70" priority /> : null}
      <div className="-z-10 absolute inset-0 bg-linear-to-r from-black/75 via-black/45 to-transparent" aria-hidden />
      <div className="grid max-w-md gap-2 p-5 sm:p-7">
        <span className="w-fit rounded-full bg-surface px-2.5 py-1 text-xs font-bold text-coin-ink">Por lanzamiento</span>
        <h2 className="text-2xl font-bold tracking-tight sm:text-3xl">Envío $0 en todo tu mandado</h2>
        <p className="text-sm text-white/85">Hasta {maxStops} negocios de tu colonia en un solo viaje.</p>
      </div>
    </section>
  );
}
