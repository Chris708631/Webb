"use client";
import { useEffect, useRef } from "react";

/**
 * Film grain: one 256px noise tile generated on a canvas, tiled over a fixed layer that overdraws the
 * viewport by exactly one tile (inset: -256px) and hops between offsets within ±256px with steps():
 * animated grain for the cost of a composited transform. Static with reduced motion (CSS).
 */
export function Grain() {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let url: string | null = null;
    let cancelled = false;
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const ctx = c.getContext("2d")!;
    const img = ctx.createImageData(256, 256);
    // multiply by gray v at 4.5% opacity darkens by 0.045*(1 - v/255):
    // the same result as black at that alpha, which composites without a blend mode
    for (let i = 0; i < img.data.length; i += 4) {
      const v = Math.min(255, Math.max(0, 128 + (Math.random() + Math.random() + Math.random() - 1.5) * 120));
      img.data[i] = img.data[i + 1] = img.data[i + 2] = 0;
      img.data[i + 3] = Math.round(255 * 0.045 * (1 - v / 255));
    }
    ctx.putImageData(img, 0, 0);
    c.toBlob((b) => {
      if (!b || cancelled || !ref.current) return;
      url = URL.createObjectURL(b);
      ref.current.style.backgroundImage = `url(${url})`;
    });
    return () => {
      cancelled = true;
      if (ref.current) ref.current.style.backgroundImage = "";
      if (url) URL.revokeObjectURL(url);
    };
  }, []);
  return <div ref={ref} className="grain" aria-hidden="true" />;
}
