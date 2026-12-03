"use client";
import { useEffect, useRef, useState } from "react";
import { gsap, ease, registerGsap, prefersReducedMotion } from "@/lib/motion";
import { app, emit } from "@/lib/store";

/**
 * Bone screen, a black dot that swells into a liquid droplet (SVG gooey filter) while the first
 * hero frames load, then drops and flattens onto the puddle in the hero's first frame.
 * Budget: under 2 seconds on a normal connection; never blocks longer than ~3s.
 */
export function Loader() {
  const root = useRef<HTMLDivElement>(null);
  const drop = useRef<HTMLDivElement>(null);
  const count = useRef<HTMLSpanElement>(null);
  const bg = useRef<HTMLDivElement>(null);
  const [gone, setGone] = useState(false);

  useEffect(() => {
    registerGsap();
    if ("scrollRestoration" in history) history.scrollRestoration = "manual";
    const startY = window.scrollY;
    const reduced = prefersReducedMotion();
    const finish = () => {
      app.loaded = true;
      app.lenis?.start();
      document.documentElement.classList.remove("is-loading");
      emit("loaded", undefined);
      setGone(true);
    };
    if (reduced) {
      gsap.to(root.current, { opacity: 0, duration: 0.4, onComplete: finish });
      return;
    }
    if (startY < 50) window.scrollTo(0, 0);
    // wait for lenis to exist, then hold the page still
    const stopId = requestAnimationFrame(() => app.lenis?.stop());

    const t0 = performance.now();
    const shown = { v: 0 };
    let done = false;
    const main = drop.current!.querySelector(".loader__main")!;
    const bead = drop.current!.querySelector(".loader__bead")!;

    // 1. dot swells into a droplet, a bead pulls away and re-merges (gooey)
    const swell = gsap.timeline();
    swell.fromTo(main, { attr: { r: 8 } }, { attr: { r: 22 }, duration: 0.9, ease: ease.out })
      .fromTo(bead, { attr: { cy: 60, r: 3 } }, { attr: { cy: 92, r: 9 }, duration: 0.6, ease: "power2.inOut", yoyo: true, repeat: -1 }, 0.15);

    const update = () => {
      const target = app.heroLoad;
      shown.v += (target - shown.v) * 0.18;
      if (count.current) count.current.textContent = String(Math.min(100, Math.round(shown.v * 100))).padStart(2, "0");
      const t = performance.now() - t0;
      const ready = (target >= 1 && t > 900) || (target > 0 && t > 1600) || t > 3000;
      if (ready && !done) { done = true; drip(); }
    };
    gsap.ticker.add(update);

    // 2. drop onto the puddle and hand off to the canvas
    const drip = () => {
      gsap.ticker.remove(update);
      if (count.current) count.current.textContent = "100";
      swell.kill();
      const p = app.puddle ?? { x: innerWidth / 2, y: innerHeight * 0.75, w: 160 };
      const r = drop.current!.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      // the droplet circle (r=22 in a 120-unit box) is drawn at ~ r.width*22/60 px radius
      const radiusPx = (r.width * 22) / 120;
      const sx = p.w / 2 / radiusPx;
      const tl = gsap.timeline({ onComplete: finish });
      tl.to(bead, { attr: { cy: 60, r: 0 }, duration: 0.25, ease: "power2.in" }, 0)
        .to(".loader__count", { autoAlpha: 0, y: 8, duration: 0.3, ease: ease.inOut }, 0)
        .to(main, { attr: { r: 18 }, duration: 0.2, ease: "power2.in" }, 0)
        .to(drop.current, { x: p.x - cx, y: p.y - cy, duration: 0.55, ease: "power3.in" }, 0.12)
        .to(drop.current, { scaleY: 1.25, scaleX: 0.85, duration: 0.4, ease: "power2.in" }, 0.15)
        .to(drop.current, { scaleX: sx * (18 / 22), scaleY: 0.18, duration: 0.45, ease: ease.out }, 0.67)
        .to(bg.current, { opacity: 0, duration: 0.35, ease: "power1.out" }, 0.62)
        .to(drop.current, { opacity: 0, duration: 0.35, ease: "power1.in" }, 0.85);
    };

    return () => {
      cancelAnimationFrame(stopId);
      gsap.ticker.remove(update);
      swell.kill();
    };
  }, []);

  if (gone) return null;
  return (
    <div ref={root} className="loader" aria-hidden="true">
      <div ref={bg} className="loader__bg" />
      <svg width="0" height="0" style={{ position: "absolute" }}>
        <filter id="goo">
          <feGaussianBlur in="SourceGraphic" stdDeviation="5" result="b" />
          <feColorMatrix in="b" mode="matrix" values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 22 -9" />
        </filter>
      </svg>
      <div ref={drop} className="loader__drop">
        <svg viewBox="0 0 120 120" width="100%" height="100%">
          <g filter="url(#goo)" fill="#0b0b0a">
            <circle className="loader__main" cx="60" cy="60" r="8" />
            <circle className="loader__bead" cx="60" cy="60" r="3" />
          </g>
        </svg>
      </div>
      <p className="loader__count t-small"><span ref={count}>00</span>%</p>
    </div>
  );
}
