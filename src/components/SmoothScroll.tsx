"use client";
import { useEffect } from "react";
import Lenis from "lenis";
import { gsap, ScrollTrigger, registerGsap, prefersReducedMotion } from "@/lib/motion";
import { app, scrollToTarget, focusWhenReady } from "@/lib/store";

/**
 * Lenis smooth scroll driven from GSAP's ticker so ScrollTrigger and Lenis share one clock.
 * Touch devices keep native scrolling (syncTouch off) — the most reliable behaviour on iOS Safari.
 * Also intercepts in-page anchor links so they glide instead of jumping, and moves focus to the
 * target once the scroll has finished (it may be hidden mid-scroll, e.g. the panel behind the iris).
 */
export function SmoothScroll() {
  useEffect(() => {
    registerGsap();
    const reduced = prefersReducedMotion();
    document.documentElement.classList.toggle("js-motion", !reduced);
    (window as unknown as { __mtm: typeof app }).__mtm = app; // handy for QA scripts

    let lenis: Lenis | null = null;
    let tick: ((t: number) => void) | null = null;
    if (!reduced) {
      lenis = new Lenis({ lerp: 0.12, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, autoRaf: false });
      app.lenis = lenis;
      if (!app.loaded) lenis.stop();
      lenis.on("scroll", ScrollTrigger.update);
      tick = (time: number) => lenis!.raf(time * 1000);
      gsap.ticker.add(tick);
      gsap.ticker.lagSmoothing(0);
    }

    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const a = (e.target as HTMLElement).closest<HTMLAnchorElement>('a[href^="#"]');
      if (!a) return;
      const id = a.getAttribute("href")!;
      if (id === "#") return;
      const el = document.querySelector<HTMLElement>(id);
      if (!el) return;
      e.preventDefault();
      history.replaceState(null, "", id);
      // focus for keyboard + screen-reader users once we have arrived (no second jump)
      scrollToTarget(el, { onComplete: () => focusWhenReady(el) });
    };
    document.addEventListener("click", onClick);

    return () => {
      document.removeEventListener("click", onClick);
      if (tick) gsap.ticker.remove(tick);
      lenis?.destroy();
      app.lenis = null;
    };
  }, []);
  return null;
}
