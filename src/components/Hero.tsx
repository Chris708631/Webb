"use client";
import { useEffect, useRef } from "react";
import { config, hero, heroSrcSet, bookingHref, type HeroStill } from "@/config";
import { gsap, ScrollTrigger, ease, registerGsap, prefersReducedMotion, range } from "@/lib/motion";
import { irisBlades, irisOpenRadius, irisOpening } from "@/lib/iris";
import { app, on, scrollToTarget, focusWhenReady } from "@/lib/store";

/**
 * Landing: a single camera still that emerges from the black on load (timed, ~1.4s), then a short
 * pinned scroll (200vh section = 100vh of travel) in which the headline leaves, a caption appears
 * beside the lens and a graphite iris closes onto the lens and opens onto the dark portfolio panel.
 *
 * Scroll choreography in hero progress units (0..1 over the pinned distance).
 */
const PHASES = {
  out: [0, 0.35], // headline slides up and out, line by line; CTAs stay until 0.35
  caption: [0.15, 0.4], // "Shot on intention." beside the lens
  close: [0.45, 0.72], // iris closes onto the lens
  open: [0.76, 1], // hold 0.72–0.76, then open onto the panel with a flash
} as const;

/*
 * Emerge (CSS keyframes in globals.css, triggered by html.intro-go): veil lifts and the still settles
 * 1.08 -> 1 over 1.4s while the vignette opens 0.6 -> 1.6; headline lines rise from 0.4s; eyebrow,
 * CTAs and "Skip intro" fade in from 0.7s.
 */

const MOBILE_MQ = "(max-aspect-ratio: 4/5)";

export function Hero() {
  const section = useRef<HTMLElement>(null);
  const still = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const vignette = useRef<HTMLDivElement>(null);
  const vignettePos = useRef<HTMLDivElement>(null);
  const copy = useRef<HTMLDivElement>(null);
  const caption = useRef<HTMLParagraphElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const flash = useRef<HTMLDivElement>(null);
  const skip = useRef<HTMLButtonElement>(null);

  // an error before hydration has no React listener yet: check once on mount
  useEffect(() => {
    const i = img.current;
    if (i && i.complete && i.naturalWidth === 0) i.style.visibility = "hidden";
  }, []);

  useEffect(() => {
    registerGsap();
    if (prefersReducedMotion() || !section.current) return; // static hero: CSS (html:not(.js-motion)) does the rest
    const s = section.current;
    const blades = Array.from(svg.current!.querySelectorAll<SVGPolygonElement>(".hero__blade"));
    const rim = svg.current!.querySelector<SVGPolygonElement>(".hero__rim")!;
    const mq = window.matchMedia(MOBILE_MQ);

    let progress = 0;
    let flashed = false;
    let lastIris = -1;
    let W = 0, H = 0;
    let lens = { x: 0, y: 0 };

    // object-fit: cover maths, so the iris closes exactly on the lens of whichever crop is showing
    const layout = () => {
      const set: HeroStill = mq.matches ? hero.mobile : hero.desktop;
      W = s.clientWidth;
      H = s.querySelector<HTMLElement>(".hero__sticky")!.clientHeight;
      const k = Math.max(W / set.width, H / set.height);
      const iw = set.width * k, ih = set.height * k;
      const ox = (W - iw) / 2, oy = (H - ih) / 2;
      lens = { x: ox + set.lens.x * iw, y: oy + set.lens.y * ih };
      svg.current!.setAttribute("viewBox", `0 0 ${W} ${H}`);
      // transform only (no layout shift): the vignette is centred on the lens
      vignettePos.current!.style.transform = `translate3d(${lens.x}px, ${lens.y}px, 0)`;
      const cy = Math.min(H - 40, lens.y + ih * (mq.matches ? 0.19 : 0.24));
      caption.current!.style.transform = `translate3d(${lens.x}px, ${cy}px, 0)`;
      lastIris = -1;
      drawIris();
    };

    // ---------- scroll-out choreography (timeline time == hero progress) ----------
    const lines = copy.current!.querySelectorAll<HTMLElement>(".hero__line-out");
    const tl = gsap.timeline({ paused: true, defaults: { ease: "none" } });
    const [o0, o1] = PHASES.out;
    tl.to(copy.current!.querySelector(".hero__eyebrow"), { autoAlpha: 0, y: -16, duration: 0.14, ease: ease.inOut }, o0);
    lines.forEach((l, i) => tl.to(l, { yPercent: -112, duration: 0.2, ease: "power2.in" }, o0 + 0.02 + i * 0.06));
    tl.to([copy.current!.querySelector(".hero__ctas"), skip.current], { autoAlpha: 0, y: 12, duration: 0.07, ease: ease.inOut }, o1 - 0.07);
    tl.fromTo(caption.current!.firstElementChild, { autoAlpha: 0, x: 0, xPercent: -50, yPercent: 60 }, { autoAlpha: 1, x: 0, xPercent: -50, yPercent: 0, duration: PHASES.caption[1] - PHASES.caption[0], ease: ease.out }, PHASES.caption[0]);
    tl.set({}, {}, 1);

    // ---------- iris ----------
    const easeClose = gsap.parseEase(ease.inOut);
    const easeOpen = gsap.parseEase(ease.out);
    const drawIris = () => {
      const c = range(progress, PHASES.close[0], PHASES.close[1]);
      const o = range(progress, PHASES.open[0], PHASES.open[1]);
      const k = o > 0 ? 1 - easeOpen(o) : easeClose(c); // 0 open, 1 closed
      // behind the closed iris the dark portfolio panel takes over
      const showPanel = progress >= PHASES.close[1] - 0.001;
      panel.current!.style.visibility = showPanel ? "visible" : "hidden";
      still.current!.style.visibility = showPanel ? "hidden" : "visible";
      const visible = k > 0.0005;
      svg.current!.style.visibility = visible ? "visible" : "hidden";
      const key = Math.round(k * 4000);
      if (!visible || key === lastIris) return;
      lastIris = key;
      const r = irisOpenRadius(lens.x, lens.y, W, H) * (1 - k);
      const rot = -Math.PI / 6 + k * (Math.PI / 2.2);
      const pts = irisBlades(lens.x, lens.y, r, rot, (W + H) * 3);
      blades.forEach((b, i) => b.setAttribute("points", pts[i]));
      rim.setAttribute("points", irisOpening(lens.x, lens.y, r, rot));
      rim.style.visibility = r > 1 ? "visible" : "hidden";
    };

    const doFlash = () => {
      gsap.killTweensOf(flash.current);
      gsap.timeline().set(flash.current, { opacity: 0.92 }).to(flash.current, { opacity: 0, duration: 0.35, ease: "power2.out" }, 0.08);
    };

    const st = ScrollTrigger.create({
      trigger: s,
      start: "top top",
      end: "bottom bottom",
      onUpdate(self) {
        progress = self.progress;
        tl.time(progress);
        drawIris();
        if (progress >= PHASES.open[0] && !flashed && self.direction > 0) { flashed = true; doFlash(); }
        if (progress < PHASES.close[1]) flashed = false;
      },
    });

    // ---------- emerge from the black ----------
    // The emerge itself is CSS (html.intro-go, set by the pre-hydration intro script in layout.tsx),
    // so it never waits for React. Only the optional clip needs JS.
    const playClip = () => { video.current?.play().catch(() => {}); };
    const offLoaded = app.loaded ? (playClip(), () => {}) : on("loaded", playClip);

    const ro = new ResizeObserver(layout);
    ro.observe(s);
    const onMq = () => layout();
    mq.addEventListener("change", onMq);
    layout();
    tl.time(progress);
    return () => {
      offLoaded();
      ro.disconnect();
      mq.removeEventListener("change", onMq);
      st.kill();
      tl.kill();
    };
  }, []);

  const onSkip = () => {
    const p = panel.current!;
    scrollToTarget(p, { onComplete: () => focusWhenReady(p) });
  };

  const [l0, l1, l2] = config.headline;
  const lines = [l0, l1, l2].filter(Boolean);
  return (
    <section
      id="hero"
      ref={section}
      className="hero dark"
      data-theme="dark"
      aria-label={`${config.brandName}: ${config.headline.join(" ")}`}
    >
      <div className="hero__sticky">
        <div className="hero__stage" aria-hidden="true">
          <div ref={still} className="hero__still">
            <picture>
              <source media={MOBILE_MQ} type="image/avif" srcSet={heroSrcSet(hero.mobile, "avif")} sizes="100vw" />
              <source media={MOBILE_MQ} type="image/webp" srcSet={heroSrcSet(hero.mobile, "webp")} sizes="100vw" />
              <source type="image/avif" srcSet={heroSrcSet(hero.desktop, "avif")} sizes="100vw" />
              <source type="image/webp" srcSet={heroSrcSet(hero.desktop, "webp")} sizes="100vw" />
              <img
                ref={img}
                src={`${hero.desktop.path}-${hero.desktop.widths[0]}.webp`}
                alt=""
                width={hero.desktop.width}
                height={hero.desktop.height}
                fetchPriority="high"
                decoding="async"
                onError={hideBroken}
              />
            </picture>
            {hero.video && <HeroVideo ref={video} />}
          </div>
          {/* black with a transparent centre: scales up so the light pool opens around the camera */}
          <div ref={vignettePos} className="hero__vignette-pos"><div ref={vignette} className="hero__vignette" /></div>
          <div className="hero__veil" />
        </div>

        <div ref={copy} className="hero__copy grid12">
          <div className="hero__copy-inner">
            <p className="t-small hero__eyebrow"><span className="hero__fade-in">{config.eyebrow}</span></p>
            <h1 className="t-display hero__title">
              {lines.map((l, i) => (
                <span key={i} className="hero__mask">
                  <span className="hero__line-out"><span className="hero__line-in">{l}</span></span>
                </span>
              ))}
            </h1>
            <div className="hero__ctas">
              <a className="btn btn--bone hero__fade-in" href={bookingHref()} target="_blank" rel="noopener noreferrer" data-cursor="book">
                Book a shoot <span className="arrow" aria-hidden="true" />
              </a>
              <a className="btn btn--outline hero__fade-in" href="#work" data-cursor="view">View the work</a>
            </div>
          </div>
        </div>

        <button ref={skip} type="button" className="hero__skip t-small" onClick={onSkip}>
          <span className="hero__skip-in">{config.heroSkip} <span aria-hidden="true">↓</span></span>
        </button>

        <p ref={caption} className="hero__caption" aria-hidden="true">
          <span className="t-serif">{config.heroCaption}</span>
        </p>

        {/* behind the closed iris: the portfolio opener (also the #work anchor) */}
        <div ref={panel} id="work" tabIndex={-1} data-scroll-target="hero-end" className="hero__panel dark" data-theme="dark" aria-labelledby="work-panel-title">
          <div className="grid12 hero__panel-inner">
            <p className="t-small t-mute hero__panel-eyebrow">01 — Portfolio</p>
            <h2 id="work-panel-title" className="t-display h-xl hero__panel-title">
              Selected <span className="t-serif">work</span>
            </h2>
            <p className="t-small t-mute hero__panel-meta">{config.serviceArea}</p>
          </div>
        </div>

        <svg ref={svg} className="hero__iris" aria-hidden="true" preserveAspectRatio="none">
          {Array.from({ length: 6 }, (_, i) => (
            <polygon key={i} className="hero__blade" fill={i % 2 ? "#242422" : "#1c1c1a"} stroke="rgba(236,234,230,0.35)" strokeWidth="1" strokeLinejoin="round" />
          ))}
          <polygon className="hero__rim" fill="none" stroke="var(--bone)" strokeWidth="2" strokeLinejoin="round" />
        </svg>
        <div ref={flash} className="hero__flash" aria-hidden="true" />
      </div>
    </section>
  );
}

/** Optional emerge clip (only when the pipeline found source/hero/hero.mp4): plays once, holds its last frame. */
/** A missing or broken still never shows the browser's broken-image icon: the ink ground stays. */
function hideBroken(e: React.SyntheticEvent<HTMLImageElement>) { e.currentTarget.style.visibility = "hidden"; }

function HeroVideo({ ref }: { ref: React.Ref<HTMLVideoElement> }) {
  const v = hero.video!;
  const inner = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const el = inner.current!;
    const set = window.matchMedia(MOBILE_MQ).matches ? v.mobile : v.desktop;
    const canWebm = el.canPlayType("video/webm") !== "";
    // poster = the still for this crop (the mobile one on mobile), set with the source
    const still = window.matchMedia(MOBILE_MQ).matches ? hero.mobile : hero.desktop;
    el.poster = `${still.path}-${still.widths[0]}.webp`;
    el.src = canWebm ? set.webm : set.mp4;
    if (typeof ref === "function") ref(el);
    else if (ref) (ref as React.RefObject<HTMLVideoElement | null>).current = el;
  }, [v, ref]);
  return <video ref={inner} className="hero__video" muted playsInline preload="auto" />;
}
