"use client";
import { useEffect, useRef, useState } from "react";
import { config, hero, bookingHref } from "@/config";
import { gsap, ScrollTrigger, ease, dur, registerGsap, prefersReducedMotion, range, lerp } from "@/lib/motion";
import { HeroSequence } from "@/lib/heroSequence";
import { irisBlades, irisOpenRadius } from "@/lib/iris";
import { app, emit, on } from "@/lib/store";

/** Scroll choreography, in hero progress units (0..1 over the pinned distance). */
const PHASES = {
  scrub: { seq: [0, 0.9], out: [0.58, 0.78], caption: [0.8, 0.88], close: [0.9, 0.955], open: [0.965, 1] },
  autoplay: { seq: [0, 0], out: [0.0, 0.3], caption: [0.18, 0.4], close: [0.5, 0.75], open: [0.8, 1] },
} as const;

type Variant = "desktop" | "mobile";
const pickVariant = (): Variant => (window.innerWidth / window.innerHeight < 0.8 ? "mobile" : "desktop");

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const hint = useRef<HTMLDivElement>(null);
  const [variant, setVariant] = useState<Variant | null>(null);
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    setReduced(prefersReducedMotion());
    setVariant(pickVariant());
    const onResize = () => setVariant(pickVariant());
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  useEffect(() => {
    if (!variant || !canvas.current || !section.current) return;
    registerGsap();
    if (reduced) {
      app.heroLoad = 1;
      emit("heroLoad", 1);
      return;
    }
    const mode = hero.mode;
    const P = PHASES[mode];
    const set = hero[variant];
    const seq = new HeroSequence(set, hero.idle.frames, canvas.current, hero.background);
    const blades = Array.from(svg.current!.querySelectorAll<SVGPolygonElement>("polygon"));

    let progress = 0; // scroll progress of the pinned hero
    let autoplayT = 0; // autoplay sequence progress (autoplay mode only)
    let smoothIdx = 0;
    let idleOn = mode === "scrub";
    let idleStart = performance.now();
    let active = true;
    let flashed = false;
    let lastIris = -1;
    let W = 0, H = 0;
    let lens = { x: 0, y: 0 };

    const layout = () => {
      seq.resize();
      W = seq.cw / seq.dpr; H = seq.ch / seq.dpr;
      const l = seq.toScreen(set.lens.x, set.lens.y);
      lens = { x: l.x, y: l.y };
      const pd = seq.toScreen(set.puddle.x, set.puddle.y);
      app.puddle = { x: pd.x, y: pd.y, w: set.puddle.w * set.width * pd.scale };
      svg.current!.setAttribute("viewBox", `0 0 ${W} ${H}`);
      if (caption.current) {
        const off = variant === "desktop" ? seq.toScreen(set.lens.x + 0.15, set.lens.y - 0.04) : seq.toScreen(set.lens.x, set.lens.y + 0.13);
        caption.current.style.transform = `translate3d(${off.x}px, ${off.y}px, 0)`;
      }
      lastIris = -1;
      render(true);
    };

    // ---------- scroll-out choreography for the copy ----------
    const lines = copy.current!.querySelectorAll<HTMLElement>(".hero__line-out");
    const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    const [o0, o1] = P.out;
    const span = o1 - o0;
    tl.to(copy.current!.querySelectorAll(".hero__fade"), { autoAlpha: 0, y: -20, duration: span * 0.45, ease: ease.inOut }, o0);
    lines.forEach((l, i) => tl.to(l, { yPercent: -112, duration: span * 0.5, ease: "power2.in" }, o0 + i * span * 0.22));
    tl.to(hint.current, { autoAlpha: 0, duration: 0.03 }, 0.004);
    tl.fromTo(caption.current!.firstElementChild, { autoAlpha: 0, yPercent: 60 }, { autoAlpha: 1, yPercent: 0, duration: P.caption[1] - P.caption[0], ease: ease.out }, P.caption[0]);
    tl.set({}, {}, 1); // timeline length == 1, so time == hero progress
    const seekCopy = () => tl.time(progress);

    // ---------- iris ----------
    const drawIris = () => {
      const c = range(progress, P.close[0], P.close[1]);
      const o = range(progress, P.open[0], P.open[1]);
      // 0 = fully open, 1 = fully closed
      const k = o > 0 ? 1 - gsap.parseEase(ease.out)(o) : gsap.parseEase(ease.inOut)(c);
      // behind the closed iris, the dark portfolio panel takes over
      const showPanel = progress >= P.close[1] - 0.001;
      panel.current!.style.visibility = showPanel ? "visible" : "hidden";
      canvas.current!.style.visibility = showPanel ? "hidden" : "visible";
      const visible = k > 0.0005;
      svg.current!.style.visibility = visible ? "visible" : "hidden";
      const key = Math.round(k * 4000);
      if (!visible || key === lastIris) return;
      lastIris = key;
      const rMax = irisOpenRadius(lens.x, lens.y, W, H);
      const r = rMax * (1 - k);
      const rot = -Math.PI / 6 + k * (Math.PI / 2.2);
      const pts = irisBlades(lens.x, lens.y, r, rot, (W + H) * 3);
      blades.forEach((b, i) => b.setAttribute("points", pts[i]));
    };

    const doFlash = () => {
      gsap.killTweensOf(flash.current);
      gsap.timeline()
        .set(flash.current, { opacity: 0.92 })
        .to(flash.current, { opacity: 0, duration: 0.35, ease: "power2.out" }, 0.08);
    };

    // ---------- frame rendering (only inside the ticker, only when the frame changes) ----------
    const render = (force = false) => {
      if (mode === "scrub" && idleOn && progress < 0.002 && app.loaded) {
        const n = hero.idle.frames;
        const k = Math.floor(((performance.now() - idleStart) / 1000) * hero.idle.fps) % (2 * n - 2);
        const idx = k < n ? k : 2 * n - 2 - k;
        if (force) seq.lastDrawn = null;
        seq.drawIdle(idx);
        return;
      }
      const target = mode === "scrub"
        ? range(progress, P.seq[0], P.seq[1]) * (set.frames - 1)
        : autoplayT * (set.frames - 1);
      // light lerp so fast flicks don't skip harshly
      smoothIdx = Math.abs(target - smoothIdx) < 0.05 ? target : lerp(smoothIdx, target, 0.28);
      if (force) seq.lastDrawn = null;
      seq.drawFrame(Math.round(smoothIdx));
    };

    const tick = () => {
      if (!active) return;
      render();
    };
    gsap.ticker.add(tick);

    // ---------- scroll ----------
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate(self) {
        progress = self.progress;
        if (progress > 0.002) idleOn = false;
        else if (!idleOn && mode === "scrub") { idleOn = true; idleStart = performance.now(); }
        seekCopy();
        drawIris();
        app.heroProgress = progress;
        emit("heroProgress", progress);
        const phase = progress >= P.open[1] - 0.0005 ? "after" : progress >= P.out[1] + 0.06 ? "shutter" : "hero";
        if (phase !== app.heroPhase) { app.heroPhase = phase; emit("heroPhase", phase); }
        if (progress >= P.open[0] && !flashed && self.direction > 0) { flashed = true; doFlash(); }
        if (progress < P.close[1]) flashed = false;
      },
      onToggle(self) { active = self.isActive || self.progress < 1; },
    });

    // ---------- load ----------
    const ro = new ResizeObserver(layout);
    ro.observe(canvas.current);
    layout();
    seq.start((p) => { app.heroLoad = p; emit("heroLoad", p); }, mode === "scrub").catch(() => {});

    const intro = () => {
      // intro: lines slide up from behind their masks
      gsap.fromTo(copy.current!.querySelectorAll(".hero__line-in"), { yPercent: 112 }, { yPercent: 0, duration: dur.section, ease: ease.out, stagger: 0.08, delay: 0.05 });
      gsap.fromTo(copy.current!.querySelectorAll(".hero__fade-in"), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: dur.base, ease: ease.out, stagger: 0.08, delay: 0.35 });
      gsap.fromTo(hint.current!.firstElementChild, { autoAlpha: 0 }, { autoAlpha: 1, duration: dur.base, delay: 0.9 });
      if (mode === "autoplay") {
        const o = { t: 0 };
        gsap.to(o, { t: 1, duration: 5, ease: "power1.inOut", delay: 0.2, onUpdate: () => { autoplayT = o.t; } });
      }
    };
    let offLoaded = () => {};
    if (app.loaded) gsap.set(copy.current!.querySelectorAll(".hero__line-in, .hero__fade-in"), { clearProps: "all" });
    else offLoaded = on("loaded", intro);

    seekCopy();
    drawIris();
    return () => {
      offLoaded();
      ro.disconnect();
      st.kill();
      tl.kill();
      gsap.ticker.remove(tick);
      seq.abort();
    };
  }, [variant, reduced]);

  const [l0, l1, l2] = config.headline;
  const lines = [l0, l1, l2].filter(Boolean);
  return (
    <section
      id="hero"
      ref={section}
      className={`hero ${reduced ? "hero--static" : ""} hero--${hero.mode}`}
      aria-label={`${config.brandName}: ${config.headline.join(" ")}`}
    >
      <div className="hero__sticky">
        {/* the frame sequence; poster underneath so first paint is never empty */}
        <div className="hero__stage" aria-hidden="true">
          <picture className="hero__poster">
            <source media="(max-aspect-ratio: 4/5)" srcSet={reduced ? hero.end.mobile : hero.poster.mobile} />
            <img src={reduced ? hero.end.desktop : hero.poster.desktop} alt="" fetchPriority="high" decoding="async" />
          </picture>
          <canvas ref={canvas} className="hero__canvas" />
        </div>

        <div ref={copy} className="hero__copy grid12">
          <div className="hero__copy-inner">
            <p className="t-small hero__eyebrow hero__fade"><span className="hero__fade-in">{config.eyebrow}</span></p>
            <h1 className="t-display hero__title">
              {lines.map((l, i) => (
                <span key={i} className="hero__mask">
                  <span className="hero__line-out"><span className="hero__line-in">{l}</span></span>
                </span>
              ))}
            </h1>
            <div className="hero__ctas hero__fade">
              <a className="btn btn--solid hero__fade-in" href={bookingHref()} target="_blank" rel="noopener noreferrer" data-cursor="book">
                Book a shoot <span className="arrow" aria-hidden="true" />
              </a>
              <a className="btn btn--outline hero__fade-in" href="#work" data-cursor="view">View the work</a>
            </div>
          </div>
        </div>

        <p ref={caption} className="hero__caption" aria-hidden={reduced ? undefined : true}>
          <span className="t-serif">{config.heroCaption}</span>
        </p>

        <div ref={hint} className="hero__hint" aria-hidden="true">
          <div className="hero__hint-inner">
            <span className="t-small">Scroll</span>
            <span className="hero__hint-line" />
          </div>
        </div>

        {/* behind the closed iris: the portfolio opener (also the #work anchor) */}
        <div ref={panel} id="work" data-scroll-target="hero-end" className="hero__panel dark" data-theme="dark">
          <div className="grid12 hero__panel-inner">
            <p className="t-small t-mute hero__panel-eyebrow">01 — Portfolio</p>
            <h2 className="t-display h-xl hero__panel-title">
              Selected <span className="t-serif">work</span>
            </h2>
            <p className="t-small t-mute hero__panel-meta">{config.serviceArea}</p>
          </div>
        </div>

        <svg ref={svg} className="hero__iris" aria-hidden="true" preserveAspectRatio="none">
          {Array.from({ length: 6 }, (_, i) => (
            <polygon key={i} fill={i % 2 ? "#0e0e0d" : "#0b0b0a"} stroke="rgba(236,234,230,0.14)" strokeWidth="1" strokeLinejoin="round" />
          ))}
        </svg>
        <div ref={flash} className="hero__flash" aria-hidden="true" />
      </div>
    </section>
  );
}
