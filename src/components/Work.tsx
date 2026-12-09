"use client";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { config, type WorkItem } from "@/config";
import { Media, getMedia } from "./Media";
import { gsap, ScrollTrigger, ease, dur, registerGsap, prefersReducedMotion } from "@/lib/motion";
import { createFullscreen, textureFrom, webglAvailable, coverScale, disposeGl, NOISE } from "@/lib/gl";
import type { Texture } from "ogl";
import { app, scrollToTarget } from "@/lib/store";

const CATEGORY_LABEL: Record<WorkItem["category"], string> = {
  grad: "Grad", brand: "Brand", events: "Events", campaigns: "Campaigns", property: "Property",
};
const ratio = (a: WorkItem["aspect"]) => { const [w, h] = a.split(":").map(Number); return w / h; };

// ---------------------------------------------------------------------------
// Liquid hover ripple: ONE WebGL canvas, moved into whichever frame is hovered.
// ---------------------------------------------------------------------------
const RIPPLE_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tMap;
uniform vec2 uMouse;      // 0..1 in frame space
uniform vec2 uScale;      // cover-fit uv scale
uniform float uTime;
uniform float uStrength;
uniform float uAspect;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv;
  vec2 d = uv - uMouse; d.x *= uAspect;
  float dist = length(d);
  float fall = exp(-dist * 5.5) * uStrength;
  float wave = sin(dist * 46.0 - uTime * 5.0) * 0.5 + 0.5;
  float n = noise(uv * 3.0 + uTime * 0.25);
  vec2 dir = dist > 0.0001 ? d / dist : vec2(0.0);
  dir.x /= uAspect;
  vec2 offs = dir * (wave * 0.018 + n * 0.008) * fall;
  vec2 st = (uv - 0.5) * uScale + 0.5 - offs;
  vec3 col = texture2D(tMap, st).rgb;
  // a little liquid sheen on the crest of the ripple
  col += pow(wave, 6.0) * fall * 0.06;
  gl_FragColor = vec4(col, 1.0);
}`;

class Ripple {
  canvas = document.createElement("canvas");
  ctx = createFullscreen({
    canvas: this.canvas,
    fragment: RIPPLE_FRAG,
    alpha: false,
    uniforms: { tMap: { value: null }, uMouse: { value: [0.5, 0.5] }, uScale: { value: [1, 1] }, uTime: { value: 0 }, uStrength: { value: 0 }, uAspect: { value: 1 } },
  });
  /** one texture per media element, uploaded once and reused on every hover */
  textures = new Map<HTMLImageElement | HTMLVideoElement, Texture>();
  host: HTMLElement | null = null;
  media: HTMLImageElement | HTMLVideoElement | null = null;
  strength = { v: 0 };
  mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5 };
  running = false;
  constructor() {
    this.canvas.className = "ripple";
    this.canvas.setAttribute("aria-hidden", "true");
  }
  attach(host: HTMLElement) {
    const media = host.querySelector<HTMLImageElement | HTMLVideoElement>("img, video");
    if (!media) return;
    const w = media instanceof HTMLVideoElement ? media.videoWidth : media.naturalWidth;
    if (!w) return;
    this.host = host;
    this.media = media;
    const r = host.getBoundingClientRect();
    this.ctx.renderer.setSize(r.width, r.height);
    const u = this.ctx.program.uniforms;
    let tex = this.textures.get(media);
    if (!tex) { tex = textureFrom(this.ctx.gl, media); this.textures.set(media, tex); }
    u.tMap.value = tex;
    const mh = media instanceof HTMLVideoElement ? media.videoHeight : media.naturalHeight;
    u.uScale.value = coverScale(r.width / r.height, w / mh);
    u.uAspect.value = r.width / r.height;
    host.appendChild(this.canvas);
    gsap.to(this.strength, { v: 1, duration: dur.base, ease: ease.out, overwrite: true });
    if (!this.running) { this.running = true; gsap.ticker.add(this.tick); }
  }
  detach() {
    const host = this.host;
    gsap.to(this.strength, {
      v: 0, duration: dur.small, ease: ease.inOut, overwrite: true,
      onComplete: () => {
        if (this.host !== host) return;
        this.canvas.remove();
        this.host = null;
        this.running = false;
        gsap.ticker.remove(this.tick);
      },
    });
  }
  move(e: PointerEvent) {
    if (!this.host) return;
    const r = this.host.getBoundingClientRect();
    this.mouse.tx = (e.clientX - r.left) / r.width;
    this.mouse.ty = 1 - (e.clientY - r.top) / r.height;
  }
  tick = (t: number) => {
    const u = this.ctx.program.uniforms;
    this.mouse.x += (this.mouse.tx - this.mouse.x) * 0.12;
    this.mouse.y += (this.mouse.ty - this.mouse.y) * 0.12;
    u.uMouse.value = [this.mouse.x, this.mouse.y];
    u.uTime.value = t;
    u.uStrength.value = this.strength.v;
    if (this.media instanceof HTMLVideoElement && u.tMap.value) (u.tMap.value as { needsUpdate: boolean }).needsUpdate = true;
    this.ctx.renderer.render({ scene: this.ctx.mesh });
  };
  destroy() {
    gsap.ticker.remove(this.tick);
    gsap.killTweensOf(this.strength);
    this.canvas.remove();
    disposeGl(this.ctx.gl, { textures: [...this.textures.values()], programs: [this.ctx.program], meshes: [this.ctx.mesh] });
    this.textures.clear();
  }
}

/** the reel pins (vertical scroll drives it sideways) only with a fine pointer on a wide screen */
const PIN_MQ = "(min-width: 768px) and (hover: hover) and (pointer: fine)";
/**
 * pinned travel = min(distance × 0.5, 2.2 × viewport): ≥2px sideways per 1px of scroll.
 * (The brief's 0.55 / 3× put pinned scroll at 44% of the page at 1440×900; this keeps it under 40%.)
 */
const reelTravel = (distance: number) => Math.min(distance * 0.5, window.innerHeight * 2.2);

// ---------------------------------------------------------------------------
export function Work() {
  const [filter, setFilter] = useState<string>("all");
  const [open, setOpen] = useState<{ index: number; from: DOMRect } | null>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const track = useRef<HTMLUListElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const ripple = useRef<Ripple | null>(null);
  const rippleOff = useRef(false);
  const items = config.work.filter((w) => filter === "all" || w.category === filter) as WorkItem[];

  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(PIN_MQ);
    const set = () => setPinned(mq.matches && !prefersReducedMotion());
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);

  // horizontal film reel, pinned (CSS sticky) while you scroll: desktop with a mouse only.
  // Phones/touch get a native, momentum scroll-snap row instead (no pin at all).
  const travel = useRef({ distance: 0, travel: 0 });
  useLayoutEffect(() => {
    registerGsap();
    const w = wrap.current, t = track.current;
    if (!w || !t) return;
    if (!pinned) {
      w.style.height = "";
      // progress bar follows the native row
      let max = 1;
      const measure = () => { max = Math.max(1, t.scrollWidth - t.clientWidth); };
      const onScroll = () => bar.current && (bar.current.style.transform = `scaleX(${t.scrollLeft / max})`);
      measure();
      const ro = new ResizeObserver(measure);
      ro.observe(t);
      t.addEventListener("scroll", onScroll, { passive: true });
      onScroll();
      return () => { ro.disconnect(); t.removeEventListener("scroll", onScroll); };
    }
    const distance = () => Math.max(0, t.scrollWidth - window.innerWidth);
    const size = () => {
      const d = distance();
      travel.current = { distance: d, travel: reelTravel(d) };
      w.style.height = `${travel.current.travel + window.innerHeight}px`;
    };
    size();
    const tween = gsap.to(t, {
      x: () => -distance(),
      ease: "none",
      scrollTrigger: {
        trigger: w,
        start: "top top",
        end: "bottom bottom",
        scrub: true,
        invalidateOnRefresh: true,
        onRefreshInit: size,
        onUpdate: (self) => bar.current && gsap.set(bar.current, { scaleX: self.progress }),
      },
    });
    ScrollTrigger.refresh();
    return () => { tween.scrollTrigger?.kill(); tween.kill(); gsap.set(t, { clearProps: "transform" }); w.style.height = ""; };
  }, [filter, pinned]);

  // keyboard: ←/→ moves between projects; a focused project is always brought into view
  const bringIntoView = (btn: HTMLElement) => {
    const li = btn.closest<HTMLElement>(".reel__item");
    const w = wrap.current;
    if (!li || !w) return;
    if (!pinned) { li.scrollIntoView({ inline: "nearest", block: "nearest" }); return; }
    const { distance, travel: tr } = travel.current;
    if (!distance) return;
    const x = Math.min(distance, Math.max(0, li.offsetLeft + li.offsetWidth / 2 - window.innerWidth / 2));
    const top = w.getBoundingClientRect().top + window.scrollY;
    const y = top + (x / distance) * tr;
    if (Math.abs(window.scrollY - y) > 2) scrollToTarget(y);
  };
  const onTrackKey = (e: React.KeyboardEvent<HTMLUListElement>) => {
    if (e.key !== "ArrowRight" && e.key !== "ArrowLeft") return;
    const btns = Array.from(track.current!.querySelectorAll<HTMLElement>(".reel__btn"));
    const i = btns.indexOf(document.activeElement as HTMLElement);
    if (i < 0) return;
    const next = btns[Math.min(btns.length - 1, Math.max(0, i + (e.key === "ArrowRight" ? 1 : -1)))];
    if (next === btns[i]) return;
    e.preventDefault();
    next.focus({ preventScroll: pinned });
    if (pinned) bringIntoView(next);
  };
  const onItemFocus = (e: React.FocusEvent<HTMLElement>) => {
    if (pinned && e.currentTarget.matches(":focus-visible")) bringIntoView(e.currentTarget);
  };

  // hover: liquid ripple + muted video playback. The GL context is created on the first hover of the reel.
  useEffect(() => () => { ripple.current?.destroy(); ripple.current = null; }, []);
  const ensureRipple = () => {
    if (ripple.current !== null || rippleOff.current) return;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine || prefersReducedMotion() || !webglAvailable()) { rippleOff.current = true; return; }
    ripple.current = new Ripple();
  };

  const onEnter = (e: React.PointerEvent<HTMLElement>) => {
    const frame = e.currentTarget.querySelector<HTMLElement>(".reel__frame");
    if (!frame) return;
    frame.querySelector<HTMLVideoElement>("video[data-hover-play]")?.play().catch(() => {});
    ensureRipple();
    ripple.current?.move(e.nativeEvent);
    ripple.current?.attach(frame);
  };
  const onLeave = (e: React.PointerEvent<HTMLElement>) => {
    const v = e.currentTarget.querySelector<HTMLVideoElement>("video[data-hover-play]");
    v?.pause();
    ripple.current?.detach();
  };
  const onMove = (e: React.PointerEvent<HTMLElement>) => ripple.current?.move(e.nativeEvent);

  const changeFilter = (id: string) => {
    if (id === filter) return;
    const reduced = prefersReducedMotion();
    gsap.to(track.current, {
      autoAlpha: 0, y: 20, duration: reduced ? 0 : 0.35, ease: ease.inOut,
      onComplete: () => {
        setFilter(id);
        requestAnimationFrame(() => {
          gsap.to(track.current, { autoAlpha: 1, y: 0, duration: reduced ? 0 : dur.small, ease: ease.out });
          // keep the reader at the start of the (now shorter/longer) reel
          track.current!.scrollLeft = 0;
          if (!pinned) return;
          const top = wrap.current!.getBoundingClientRect().top + window.scrollY;
          if (window.scrollY > top) app.lenis ? app.lenis.scrollTo(top, { immediate: true }) : window.scrollTo(0, top);
        });
      },
    });
  };

  return (
    <section className="work dark" data-theme="dark" aria-labelledby="work-title">
      <h2 id="work-title" className="sr-only">Selected work</h2>
      <div ref={wrap} className={`reel ${pinned ? "reel--pinned" : ""}`}>
        <div className="reel__sticky">
          <div className="reel__head wrap">
            <div className="chips" role="group" aria-label="Filter work by category">
              {config.workFilters.map((f) => (
                <button key={f.id} className="chip t-small" aria-pressed={filter === f.id} onClick={() => changeFilter(f.id)}>
                  {f.label}
                </button>
              ))}
            </div>
            <p className="t-small t-mute reel__count" aria-live="polite">{String(items.length).padStart(2, "0")} projects</p>
          </div>
          <ul ref={track} className="reel__track" onKeyDown={onTrackKey} aria-label="Projects (use the arrow keys to move between them)">
            {items.map((w, i) => {
              const m = getMedia(w.media);
              const ar = m ? m.width / m.height : ratio(w.aspect);
              return (
                <li key={w.id} className="reel__item" style={{ ["--ar" as string]: ar }}>
                  <button
                    className="reel__btn"
                    data-cursor="view"
                    onPointerEnter={onEnter}
                    onPointerLeave={onLeave}
                    onPointerMove={onMove}
                    onFocus={onItemFocus}
                    onClick={(e) => setOpen({ index: i, from: e.currentTarget.querySelector(".reel__frame")!.getBoundingClientRect() })}
                    aria-haspopup="dialog"
                  >
                    <div className="reel__frame">
                      <Media name={w.media} alt={[w.title, w.client].filter(Boolean).join(" — ")} sizes="(max-width: 767px) 80vw, 50vw" playOnHover />
                    </div>
                    <div className="reel__meta t-small">
                      <span className="reel__idx t-mute">{String(i + 1).padStart(2, "0")}</span>
                      <span className="reel__title">{w.title}</span>
                      <span className="t-mute">{w.client}</span>
                      <span className="t-mute reel__cat">{CATEGORY_LABEL[w.category]}</span>
                    </div>
                  </button>
                </li>
              );
            })}
            <li className="reel__end" aria-hidden="true">
              <p className="t-display h-md">More on <span className="t-serif">request</span></p>
            </li>
          </ul>
          <div className="reel__progress wrap" aria-hidden="true"><div ref={bar} className="reel__bar" /></div>
        </div>
      </div>
      {open && <Lightbox items={items} start={open.index} from={open.from} onClose={() => setOpen(null)} />}
    </section>
  );
}

// ---------------------------------------------------------------------------
// Lightbox with shared-element (FLIP) expansion from the clicked frame
// ---------------------------------------------------------------------------
function Lightbox({ items, start, from, onClose }: { items: WorkItem[]; start: number; from: DOMRect; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const root = useRef<HTMLDivElement>(null);
  const fig = useRef<HTMLDivElement>(null);
  const closeBtn = useRef<HTMLButtonElement>(null);
  const opener = useRef<Element | null>(null);
  const item = items[index];
  const m = getMedia(item.media);
  const ar = m ? m.width / m.height : ratio(item.aspect);

  const flipFrom = (rect: DOMRect, reverse = false, done?: () => void) => {
    const t = fig.current!.getBoundingClientRect();
    const vars = { x: rect.left - t.left, y: rect.top - t.top, scaleX: rect.width / t.width, scaleY: rect.height / t.height, transformOrigin: "0 0" };
    const d = prefersReducedMotion() ? 0 : dur.base;
    if (reverse) gsap.to(fig.current, { ...vars, duration: d, ease: ease.inOut, onComplete: done });
    else gsap.fromTo(fig.current, vars, { x: 0, y: 0, scaleX: 1, scaleY: 1, duration: d, ease: ease.inOut });
  };

  useLayoutEffect(() => {
    opener.current = document.activeElement;
    app.lenis?.stop();
    gsap.fromTo(root.current, { backgroundColor: "rgba(11,11,10,0)" }, { backgroundColor: "rgba(11,11,10,0.96)", duration: dur.small });
    gsap.fromTo(root.current!.querySelectorAll(".lb__ui"), { autoAlpha: 0 }, { autoAlpha: 1, duration: dur.small, delay: 0.4 });
    flipFrom(from);
    closeBtn.current?.focus({ preventScroll: true });
    return () => { app.lenis?.start(); (opener.current as HTMLElement | null)?.focus?.({ preventScroll: true }); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const close = useCallback(() => {
    // fly back into the frame it came from (if it is still on screen)
    const btns = document.querySelectorAll(".reel__frame");
    const target = btns[index]?.getBoundingClientRect();
    gsap.to(root.current!.querySelectorAll(".lb__ui"), { autoAlpha: 0, duration: 0.25 });
    gsap.to(root.current, { backgroundColor: "rgba(11,11,10,0)", duration: dur.small, delay: 0.2 });
    if (target && target.right > 0 && target.left < window.innerWidth) flipFrom(target, true, onClose);
    else gsap.to(fig.current, { autoAlpha: 0, duration: 0.4, onComplete: onClose });
  }, [index, onClose]);

  const go = useCallback((d: number) => {
    gsap.to(fig.current, {
      autoAlpha: 0, x: -d * 30, duration: 0.25, ease: ease.inOut,
      onComplete: () => {
        setIndex((i) => (i + d + items.length) % items.length);
        gsap.fromTo(fig.current, { autoAlpha: 0, x: d * 30 }, { autoAlpha: 1, x: 0, duration: dur.small, ease: ease.out });
      },
    });
  }, [items.length]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") go(1);
      else if (e.key === "ArrowLeft") go(-1);
      else if (e.key === "Tab") {
        // keep focus inside the dialog
        const f = Array.from(root.current!.querySelectorAll<HTMLElement>("button"));
        const i = f.indexOf(document.activeElement as HTMLElement);
        if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && i === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, go]);

  return (
    <div ref={root} className="lb" role="dialog" aria-modal="true" aria-label={[item.title, item.client].filter(Boolean).join(" — ")} data-theme="dark" onClick={(e) => e.target === e.currentTarget && close()}>
      <div ref={fig} className="lb__fig" style={{ ["--ar" as string]: ar }}>
        <Media name={item.media} alt={[item.title, item.client].filter(Boolean).join(" — ")} sizes="90vw" fit="cover" />
      </div>
      <div className="lb__bar lb__ui t-small">
        <span>{item.title}</span>
        <span className="t-mute">{[item.client, CATEGORY_LABEL[item.category]].filter(Boolean).join(" · ")}</span>
        <span className="t-mute">{String(index + 1).padStart(2, "0")} / {String(items.length).padStart(2, "0")}</span>
      </div>
      <button ref={closeBtn} className="lb__close lb__ui t-small" onClick={close}>Close</button>
      <button className="lb__nav lb__prev lb__ui t-small" onClick={() => go(-1)} aria-label="Previous project">Prev</button>
      <button className="lb__nav lb__next lb__ui t-small" onClick={() => go(1)} aria-label="Next project">Next</button>
    </div>
  );
}
