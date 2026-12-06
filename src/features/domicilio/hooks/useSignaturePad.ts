"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { PointerEvent } from "react";

const INK = "#123a80";

/** A canvas to sign with the finger. Strokes are drawn at the device's pixel density so the PNG stays sharp. */
export function useSignaturePad() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const drawing = useRef(false);
  const [empty, setEmpty] = useState(true);

  const fit = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const { width, height } = canvas.getBoundingClientRect();
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    const context = canvas.getContext("2d");
    if (!context) return;
    context.scale(ratio, ratio);
    context.lineWidth = 3;
    context.lineCap = "round";
    context.lineJoin = "round";
    context.strokeStyle = INK;
    setEmpty(true);
  }, []);

  useEffect(() => {
    fit();
  }, [fit]);

  function point(event: PointerEvent<HTMLCanvasElement>) {
    const box = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  }

  return {
    canvasRef,
    empty,
    clear: fit,
    toDataUrl: () => canvasRef.current?.toDataURL("image/png") ?? "",
    handlers: {
      onPointerDown: (event: PointerEvent<HTMLCanvasElement>) => {
        const context = event.currentTarget.getContext("2d");
        if (!context) return;
        event.currentTarget.setPointerCapture(event.pointerId);
        drawing.current = true;
        const { x, y } = point(event);
        context.beginPath();
        context.moveTo(x, y);
        context.lineTo(x + 0.1, y + 0.1);
        context.stroke();
        setEmpty(false);
      },
      onPointerMove: (event: PointerEvent<HTMLCanvasElement>) => {
        if (!drawing.current) return;
        const context = event.currentTarget.getContext("2d");
        const { x, y } = point(event);
        context?.lineTo(x, y);
        context?.stroke();
      },
      onPointerUp: () => {
        drawing.current = false;
      },
      onPointerCancel: () => {
        drawing.current = false;
      },
    },
  };
}
