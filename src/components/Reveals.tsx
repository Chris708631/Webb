"use client";
import { useEffect } from "react";
import { gsap, ScrollTrigger, SplitText, ease, dur, stagger, revealStart, prefersReducedMotion, registerGsap } from "@/lib/motion";

/**
 * Site-wide scroll reveals, declared in markup:
 *   data-reveal="lines"  -> SplitText lines slide up from behind a mask (0.06s stagger)
 *   data-reveal="image"  -> clip-path wipe while the inner media scales 1.12 -> 1
 *   data-reveal="fade"   -> simple fade + small rise
 * Elements with data-reveal-manual (the CTA headline) animate themselves.
 * This is also the one ScrollTrigger.refresh() after fonts settle.
 */
export function Reveals() {
  useEffect(() => {
    registerGsap();
    if (prefersReducedMotion()) {
      gsap.set("[data-reveal]", { clearProps: "all", visibility: "visible", opacity: 1 });
      return;
    }
    let ctx: gsap.Context | undefined;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      ctx = gsap.context(() => {
        gsap.utils.toArray<HTMLElement>('[data-reveal="lines"]:not([data-reveal-manual])').forEach((el) => {
          SplitText.create(el, {
            type: "lines",
            mask: "lines",
            linesClass: "split-line",
            autoSplit: true,
            onSplit(self) {
              gsap.set(el, { visibility: "visible" });
              return gsap.from(self.lines, {
                yPercent: 110,
                duration: dur.heading,
                ease: ease.out,
                stagger: stagger.lines,
                scrollTrigger: { trigger: el, start: revealStart, once: true },
              });
            },
          });
        });
        gsap.utils.toArray<HTMLElement>('[data-reveal="image"]:not([data-reveal-manual])').forEach((el) => {
          const inner = el.querySelector("img, video, canvas, .media__inner");
          const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: revealStart, once: true } });
          tl.to(el, { clipPath: "inset(0% 0 0 0)", duration: dur.section, ease: ease.inOut });
          if (inner) tl.fromTo(inner, { scale: 1.12 }, { scale: 1, duration: 1.6, ease: ease.out }, 0);
        });
        gsap.utils.toArray<HTMLElement>('[data-reveal="fade"]:not([data-reveal-manual])').forEach((el) => {
          gsap.fromTo(el, { opacity: 0, y: 24 }, {
            opacity: 1, y: 0, duration: dur.base, ease: ease.out,
            delay: Number(el.dataset.revealDelay ?? 0),
            clearProps: "transform", // no lingering stacking contexts
            scrollTrigger: { trigger: el, start: revealStart, once: true },
          });
        });
      });
      ScrollTrigger.refresh();
    });
    return () => { cancelled = true; ctx?.revert(); };
  }, []);
  return null;
}
