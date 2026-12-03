"use client";
import { useEffect } from "react";
import { gsap, ScrollTrigger, SplitText, ease, dur, stagger, revealStart, prefersReducedMotion, registerGsap } from "@/lib/motion";

/**
 * Site-wide scroll reveals, declared in markup:
 *   data-reveal="lines"  -> SplitText lines slide up from behind a mask (0.06s stagger)
 *   data-reveal="image"  -> clip-path wipe while the inner media scales 1.12 -> 1
 *   data-reveal="fade"   -> simple fade + small rise
 * Elements with data-reveal-manual (the CTA headline) animate themselves.
 * This is also the one ScrollTrigger.refresh() after fonts settle. Markup swapped in later (a media query
 * flipping Services or the reel between layouts) is picked up by a MutationObserver and bound too.
 */
export function Reveals() {
  useEffect(() => {
    registerGsap();
    if (prefersReducedMotion()) {
      gsap.set("[data-reveal]", { clearProps: "all", visibility: "visible", opacity: 1 });
      return;
    }
    let cancelled = false;
    let mo: MutationObserver | null = null;
    let raf = 0;
    const SEL = "[data-reveal]:not([data-reveal-manual])";
    // every bound element -> how to undo it. Kept per element (not in one gsap.context) so markup React
    // removes (a layout swap) can be released on its own: no tweens, triggers or split lines left behind.
    const bound = new Map<HTMLElement, () => void>();

    const bindLines = (el: HTMLElement) => {
      let tween: gsap.core.Tween | null = null;
      let done = false;
      const split = SplitText.create(el, {
        type: "lines",
        mask: "lines",
        linesClass: "split-line",
        autoSplit: true, // re-split on resize/font change while still waiting to reveal
        onSplit(self) {
          gsap.set(el, { visibility: "visible" });
          if (done) return;
          tween?.scrollTrigger?.kill();
          tween = gsap.from(self.lines, {
            yPercent: 110,
            duration: dur.heading,
            ease: ease.out,
            stagger: stagger.lines,
            scrollTrigger: { trigger: el, start: revealStart, once: true },
            // revealed: give the plain text back (no more re-splitting on every resize)
            onComplete: () => { done = true; tween = null; split.revert(); gsap.set(el, { visibility: "visible" }); },
          });
          return tween;
        },
      });
      return () => { tween?.scrollTrigger?.kill(); tween?.kill(); split.revert(); };
    };
    const bindImage = (el: HTMLElement) => {
      const inner = el.querySelector("img, video, canvas, .media__inner");
      const tl = gsap.timeline({ scrollTrigger: { trigger: el, start: revealStart, once: true } });
      tl.to(el, { clipPath: "inset(0% 0 0 0)", duration: dur.section, ease: ease.inOut });
      if (inner) tl.fromTo(inner, { scale: 1.12 }, { scale: 1, duration: 1.6, ease: ease.out }, 0);
      return () => { tl.scrollTrigger?.kill(); tl.revert(); };
    };
    const bindFade = (el: HTMLElement) => {
      const tw = gsap.fromTo(el, { opacity: 0, y: 24 }, {
        opacity: 1, y: 0, duration: dur.base, ease: ease.out,
        delay: Number(el.dataset.revealDelay ?? 0),
        clearProps: "transform", // no lingering stacking contexts
        scrollTrigger: { trigger: el, start: revealStart, once: true },
      });
      return () => { tw.scrollTrigger?.kill(); tw.revert(); };
    };

    // binds every reveal not bound yet: once after fonts, then whenever React swaps markup in
    // (Services stack <-> pinned), so swapped-in content never stays hidden
    const scan = () => {
      document.querySelectorAll<HTMLElement>(SEL).forEach((el) => {
        if (bound.has(el)) return;
        const kind = el.dataset.reveal;
        const undo = kind === "lines" ? bindLines(el) : kind === "image" ? bindImage(el) : kind === "fade" ? bindFade(el) : null;
        if (undo) bound.set(el, undo);
      });
    };
    // releases elements that have left the document
    const sweep = () => {
      bound.forEach((undo, el) => { if (!el.isConnected) { undo(); bound.delete(el); } });
    };
    const hasReveal = (nodes: NodeList) =>
      Array.from(nodes).some((n) => n instanceof Element && (n.matches("[data-reveal]") || !!n.querySelector("[data-reveal]")));

    document.fonts.ready.then(() => {
      if (cancelled) return;
      scan();
      ScrollTrigger.refresh();
      const main = document.querySelector("main") ?? document.body;
      mo = new MutationObserver((records) => {
        if (raf || !records.some((r) => hasReveal(r.addedNodes) || hasReveal(r.removedNodes))) return;
        raf = requestAnimationFrame(() => { raf = 0; sweep(); scan(); ScrollTrigger.refresh(); });
      });
      mo.observe(main, { childList: true, subtree: true });
    });
    return () => {
      cancelled = true;
      mo?.disconnect();
      cancelAnimationFrame(raf);
      bound.forEach((undo) => undo());
      bound.clear();
    };
  }, []);
  return null;
}
