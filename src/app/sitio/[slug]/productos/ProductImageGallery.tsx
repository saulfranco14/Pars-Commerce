"use client";

import { useState } from "react";
import Image from "next/image";
import { Package, ChevronLeft, ChevronRight } from "lucide-react";

interface ProductImageGalleryProps {
  imageUrls: string[];
  /** The Studio ad, shown first and edge to edge; it is served by our own route. */
  adUrl?: string | null;
  /** A wide ad from before: shown whole over a blurred copy of itself. */
  adWide?: boolean;
  productName: string;
  accentColor: string;
}

export default function ProductImageGallery({
  imageUrls,
  adUrl = null,
  adWide = false,
  productName,
  accentColor,
}: ProductImageGalleryProps) {
  const [selectedIndex, setSelectedIndex] = useState(0);
  const mainUrl = imageUrls[selectedIndex] ?? imageUrls[0],
    mainIsAd = mainUrl === adUrl;

  if (imageUrls.length === 0) {
    return (
      <div className="flex aspect-square w-full items-center justify-center rounded-[22px] bg-white">
        <Package className="h-24 w-24 text-gray-300" />
      </div>
    );
  }

  const goPrev = () =>
    setSelectedIndex((i) => (i > 0 ? i - 1 : imageUrls.length - 1));
  const goNext = () =>
    setSelectedIndex((i) => (i < imageUrls.length - 1 ? i + 1 : 0));

  return (
    <div className="space-y-3">
      <div className="group relative aspect-square w-full overflow-hidden rounded-[22px] bg-white shadow-[0_16px_44px_-34px_rgba(15,23,42,0.55)]">
        {mainIsAd && adWide && (
          <Image
            src={mainUrl}
            alt=""
            fill
            sizes="(max-width: 768px) 100vw, 620px"
            className="scale-110 object-cover blur-xl brightness-75"
            unoptimized
            aria-hidden
          />
        )}
        <Image
          key={mainUrl}
          src={mainUrl}
          alt={mainIsAd ? `Anuncio de ${productName}` : productName}
          fill
          sizes="(max-width: 768px) 100vw, (max-width: 1280px) 52vw, 620px"
          className={`transition-transform duration-500 ${mainIsAd ? (adWide ? "object-contain" : "object-cover") : "object-contain p-2 sm:p-3"}`}
          priority
          quality={80}
          unoptimized={mainIsAd}
        />
        {imageUrls.length > 1 && (
          <>
            <button
              type="button"
              onClick={goPrev}
              className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200/80 bg-white/95 shadow-md backdrop-blur-sm transition-all hover:bg-white hover:shadow-lg active:scale-95"
              aria-label="Imagen anterior"
            >
              <ChevronLeft className="h-5 w-5 text-gray-700" />
            </button>
            <button
              type="button"
              onClick={goNext}
              className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full border border-gray-200/80 bg-white/95 shadow-md backdrop-blur-sm transition-all hover:bg-white hover:shadow-lg active:scale-95"
              aria-label="Imagen siguiente"
            >
              <ChevronRight className="h-5 w-5 text-gray-700" />
            </button>
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5 rounded-full bg-black/30 px-2 py-1.5 backdrop-blur-sm">
              {imageUrls.map((_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedIndex(i)}
                  className={`h-1.5 rounded-full transition-all ${i === selectedIndex ? "w-5 bg-white" : "w-1.5 bg-white/60"}`}
                  aria-label={`Ver imagen ${i + 1}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {imageUrls.length > 1 && (
        <div className="flex gap-3 overflow-x-auto p-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {imageUrls.map((url, i) => (
            <button
              key={`${url}-${i}`}
              type="button"
              onClick={() => setSelectedIndex(i)}
              className="relative h-18 w-18 shrink-0 overflow-hidden rounded-xl bg-white transition-shadow focus:outline-none focus-visible:outline-2 focus-visible:outline-offset-6 focus-visible:outline-(--store-ink-2)"
              style={{
                boxShadow:
                  selectedIndex === i
                    ? `0 0 0 3px #ffffff, 0 0 0 5px ${accentColor}`
                    : "0 0 0 1px rgba(15, 23, 42, 0.08)",
              }}
              aria-current={selectedIndex === i}
              aria-label={`Ver imagen ${i + 1}`}
            >
              <Image
                src={url}
                alt={`${productName} ${i + 1}`}
                fill
                sizes="72px"
                className={
                  url === adUrl && !adWide
                    ? "object-cover"
                    : "object-contain p-0.5"
                }
                loading="lazy"
                quality={60}
                unoptimized={url === adUrl}
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
