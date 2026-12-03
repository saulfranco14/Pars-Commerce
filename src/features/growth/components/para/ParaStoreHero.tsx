import { GiroPhoto } from "@/features/growth/components/para/GiroPhoto";

import { PARA_PHOTO_SHADE } from "@/features/growth/constants/paraStyles";

import type { ParaStoreData } from "@/features/growth/interfaces/paraStore";

/** Their name as big as on their own sign: over a shop like theirs, or over their color when no photo fits. */
export function ParaStoreHero({ store, as: Title = "h1", className = "" }: { store: Pick<ParaStoreData, "name" | "place" | "heroUrl">; as?: "h1" | "p"; className?: string }) {
  const size = store.name.length > 24 ? "text-4xl" : store.heroUrl ? "text-5xl" : "text-6xl";
  return (
    <div className={`relative flex items-end overflow-hidden bg-(--shop) text-white ${className}`}>
      {store.heroUrl ? (
        <>
          <GiroPhoto src={store.heroUrl} alt="" priority />
          <span aria-hidden className={`absolute inset-0 ${PARA_PHOTO_SHADE}`} />
        </>
      ) : null}
      <div className="relative grid w-full gap-3 px-4 pb-5">
        <Title className={`${size} font-extrabold leading-[0.97] tracking-[-0.035em] text-balance wrap-anywhere`}>{store.name}</Title>
        {store.place ? <p className="text-[15px] font-semibold leading-snug">{store.place}</p> : null}
      </div>
    </div>
  );
}
