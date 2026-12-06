"use client";

import { useEffect, useState } from "react";
import { Camera, CircleCheck } from "lucide-react";

import { neighborCard } from "@/features/domicilio/constants/neighborClasses";

import type { PhotoInputProps } from "@/features/domicilio/interfaces/commonComponents";

/** One tap opens the camera; the shot shows as a thumbnail and can be taken again. */
export function PhotoInput({ title, hint, capture, file, onChange }: PhotoInputProps) {
  const [preview, setPreview] = useState<string | null>(null);

  useEffect(() => {
    if (!file) {
      setPreview(null);
      return;
    }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  return (
    <label className={`${neighborCard} flex min-h-16 cursor-pointer items-center gap-3 p-3 focus-within:ring-2 focus-within:ring-accent/50 ${file ? "border-accent" : ""}`}>
      <input type="file" accept="image/*" capture={capture} className="sr-only" onChange={(event) => onChange(event.target.files?.[0] ?? null)} />
      <span className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-accent/10 text-accent">
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob preview, never optimized
          <img src={preview} alt="" className="h-full w-full object-cover" />
        ) : (
          <Camera className="h-5 w-5" aria-hidden />
        )}
      </span>
      <span className="grid min-w-0 flex-1 gap-0.5">
        <span className="font-semibold text-foreground">{title}</span>
        <span className="text-sm text-muted-foreground">{file ? "Lista. Toca para tomarla otra vez." : hint}</span>
      </span>
      {file ? <CircleCheck className="h-5 w-5 shrink-0 text-emerald-600" aria-hidden /> : null}
    </label>
  );
}
