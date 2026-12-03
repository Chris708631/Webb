"use client";
import { useEffect, useRef } from "react";
import { config, bookingHref } from "@/config";
import { gsap, ScrollTrigger, registerGsap, prefersReducedMotion } from "@/lib/motion";
import { createFullscreen, observeVisibility, webglAvailable, useNear } from "@/lib/gl";

/**
 * Raymarched metaballs: black chrome with soft studio reflections (one overhead softbox, a side strip,
 * a warm floor bounce). The cluster breathes, one lobe stretches toward the pointer (scroll on touch),
 * and the whole cluster leans toward the Book button. Rendered at reduced resolution and only on screen.
 */
const FRAG = /* glsl */ `
precision highp float;
uniform vec2 uRes;
uniform float uTime;
uniform vec2 uCenter;   // cluster centre, in p-space (y in -1..1)
uniform vec2 uMouse;    // pointer, p-space
uniform vec2 uAttract;  // book button, p-space
uniform float uPull;    // 0..1 how much the pointer lobe reaches
uniform float uScale;
uniform vec3 uBone;
varying vec2 vUv;

float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0); return mix(b, a, h) - k*h*(1.0-h); }

const float W = 1.6; // p-space -> world at z = 0
vec3 C(vec2 p){ return vec3(p * W, 0.0); }

float map(vec3 q){
  float t = uTime;
  float br = 1.0 + 0.045 * sin(t * 0.7);
  vec3 c = C(uCenter) + vec3((uAttract - uCenter) * W * 0.08, 0.0);
  float s = uScale;
  float d = length(q - c - vec3(sin(t*0.31)*0.18, cos(t*0.27)*0.12, 0.0)*s) - 0.62*s*br;
  d = smin(d, length(q - c - vec3(cos(t*0.23+1.0)*0.55, sin(t*0.29+2.0)*0.35, sin(t*0.2)*0.2)*s) - 0.42*s*br, 0.42*s);
  d = smin(d, length(q - c - vec3(sin(t*0.19+4.0)*0.6, cos(t*0.33+1.0)*0.45, cos(t*0.25)*0.25)*s) - 0.36*s*br, 0.4*s);
  d = smin(d, length(q - c - vec3(cos(t*0.37+3.0)*0.35, sin(t*0.21+5.0)*0.55, 0.1)*s) - 0.28*s*br, 0.36*s);
  // the lobe that reaches for the pointer
  vec3 m = C(uMouse);
  vec3 dir = m - c;
  float len = length(dir);
  vec3 tip = c + (len > 0.0001 ? dir / len : vec3(0.0)) * min(len, 1.25*s) * (0.35 + 0.45*uPull);
  d = smin(d, length(q - tip) - (0.26 + 0.06*uPull)*s, 0.5*s);
  return d;
}

vec3 normalAt(vec3 p){
  const vec2 k = vec2(1.0, -1.0); float e = 0.0015;
  return normalize(k.xyy*map(p+k.xyy*e) + k.yyx*map(p+k.yyx*e) + k.yxy*map(p+k.yxy*e) + k.xxx*map(p+k.xxx*e));
}

vec3 env(vec3 r){
  // dim warm room
  vec3 col = uBone * (0.05 + 0.12 * smoothstep(-0.2, 0.8, r.y));
  // big overhead softbox
  float top = smoothstep(0.62, 0.8, r.y) * smoothstep(0.75, 0.35, abs(r.x + 0.1)) * smoothstep(0.9, 0.3, abs(r.z + 0.2));
  col += vec3(1.0, 0.99, 0.97) * top * 4.0;
  // vertical strip light, right
  float strip = smoothstep(0.78, 0.9, r.x) * smoothstep(0.6, 0.2, abs(r.y - 0.1));
  col += vec3(1.0) * strip * 2.2;
  // faint kicker, left
  float kick = smoothstep(-0.82, -0.95, r.x) * smoothstep(0.5, 0.0, abs(r.y));
  col += vec3(0.9, 0.95, 0.92) * kick * 0.6;
  // floor bounce from the bone cyc
  col += uBone * smoothstep(0.0, -0.6, r.y) * 0.55;
  return col;
}

void main(){
  vec2 fc = vUv * uRes;
  vec2 p = (fc - 0.5 * uRes) / uRes.y * 2.0;
  vec3 ro = vec3(0.0, 0.0, 4.0);
  vec3 rd = normalize(vec3(p, -2.5));
  float t = 0.0, d = 0.0, minD = 1e5;
  bool hit = false;
  for (int i = 0; i < 56; i++){
    vec3 q = ro + rd * t;
    d = map(q);
    minD = min(minD, d);
    if (d < 0.0012){ hit = true; break; }
    t += d * 0.9;
    if (t > 8.0) break;
  }
  if (!hit){
    // soft silhouette edge from the closest approach
    float px = 2.0 / uRes.y * 2.5;
    float a = 1.0 - smoothstep(0.0, px, minD);
    gl_FragColor = vec4(vec3(0.03) * a, a);
    return;
  }
  vec3 pos = ro + rd * t;
  vec3 n = normalAt(pos);
  vec3 v = -rd;
  vec3 r = reflect(rd, n);
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(n, v), 0.0), 5.0);
  vec3 col = vec3(0.012, 0.012, 0.011) + env(r) * mix(0.09, 0.9, fres);
  // subtle green in the deepest reflections (money)
  col += vec3(0.0, 0.012, 0.006) * (1.0 - fres);
  col = col / (1.0 + col * 0.25); // soft tonemap, kept in display space so the chrome stays black
  gl_FragColor = vec4(col, 1.0);
}`;

export function BookCta() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const btn = useRef<HTMLAnchorElement>(null);
  const near = useNear(section);

  useEffect(() => {
    registerGsap();
    const reduced = prefersReducedMotion();
    const el = section.current!;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

    // magnetic button (desktop)
    const b = btn.current!;
    const bx = gsap.quickTo(b, "x", { duration: 0.8, ease: "power3.out" });
    const by = gsap.quickTo(b, "y", { duration: 0.8, ease: "power3.out" });
    const onBtnMove = (e: PointerEvent) => {
      const r = b.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      const dist = Math.hypot(dx, dy);
      const reach = Math.max(r.width, 220);
      if (dist < reach) { bx(dx * 0.22); by(dy * 0.3); } else { bx(0); by(0); }
    };
    if (fine && !reduced) el.addEventListener("pointermove", onBtnMove);
    const onBtnLeave = () => { bx(0); by(0); };
    el.addEventListener("pointerleave", onBtnLeave);

    if (!near || reduced || !webglAvailable()) {
      return () => { el.removeEventListener("pointermove", onBtnMove); el.removeEventListener("pointerleave", onBtnLeave); };
    }

    const mobile = window.innerWidth < 768;
    const RES = mobile ? 0.5 : 0.6; // render scale; CSS upscales smoothly
    const bone = getComputedStyle(document.documentElement).getPropertyValue("--bone").trim() || "#ECEAE6";
    const hex = (h: string) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
    const cv = document.createElement("canvas");
    cv.className = "cta__canvas";
    cv.setAttribute("aria-hidden", "true");
    el.prepend(cv);
    canvas.current = cv;
    const { renderer, gl, program, mesh } = createFullscreen({
      canvas: cv,
      fragment: FRAG,
      dpr: Math.min(window.devicePixelRatio || 1, 1.5) * RES,
      alpha: true,
      premultipliedAlpha: true,
      uniforms: {
        uRes: { value: [1, 1] }, uTime: { value: 0 }, uCenter: { value: [0.6, 0] }, uMouse: { value: [0.6, 0] },
        uAttract: { value: [0, -0.5] }, uPull: { value: 0 }, uScale: { value: 1 }, uBone: { value: hex(bone) },
      },
    });
    let W = 1, H = 1;
    const toP = (x: number, y: number) => [((x - W / 2) / H) * 2, (-(y - H / 2) / H) * 2];
    const layout = () => {
      const r = el.getBoundingClientRect();
      W = r.width; H = r.height;
      renderer.setSize(W, H);
      program.uniforms.uRes.value = [gl.drawingBufferWidth, gl.drawingBufferHeight];
      const aspect = W / H;
      // landscape: right of the headline; portrait: above it
      program.uniforms.uCenter.value = aspect > 1 ? [aspect * 0.42, 0.08] : [0.0, 0.5];
      program.uniforms.uScale.value = aspect > 1 ? 1 : 0.5;
      const br = b.getBoundingClientRect();
      program.uniforms.uAttract.value = toP(br.left - r.left + br.width / 2, br.top - r.top + br.height / 2);
      mouse.tx = mouse.x = program.uniforms.uCenter.value[0];
      mouse.ty = mouse.y = program.uniforms.uCenter.value[1];
    };
    const mouse = { x: 0, y: 0, tx: 0, ty: 0, pull: 0, tpull: 0 };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const [x, y] = toP(e.clientX - r.left, e.clientY - r.top);
      mouse.tx = x; mouse.ty = y; mouse.tpull = 1;
    };
    const onLeave = () => { mouse.tpull = 0; [mouse.tx, mouse.ty] = program.uniforms.uCenter.value as number[]; };
    if (fine) { el.addEventListener("pointermove", onMove); el.addEventListener("pointerleave", onLeave); }
    // touch: react to scroll position instead
    const st = !fine ? ScrollTrigger.create({
      trigger: el, start: "top bottom", end: "bottom top",
      onUpdate: (s) => {
        const c = program.uniforms.uCenter.value as number[];
        mouse.tx = c[0] + Math.sin(s.progress * Math.PI * 2) * 0.6;
        mouse.ty = c[1] - 0.9 + s.progress * 1.4;
        mouse.tpull = Math.sin(s.progress * Math.PI);
      },
    }) : null;

    let visible = false;
    const tick = (t: number) => {
      if (!visible) return;
      mouse.x += (mouse.tx - mouse.x) * 0.06;
      mouse.y += (mouse.ty - mouse.y) * 0.06;
      mouse.pull += (mouse.tpull - mouse.pull) * 0.04;
      const u = program.uniforms;
      u.uTime.value = t;
      u.uMouse.value = [mouse.x, mouse.y];
      u.uPull.value = mouse.pull;
      renderer.render({ scene: mesh });
    };
    gsap.ticker.add(tick);
    const ro = new ResizeObserver(layout);
    ro.observe(el);
    layout();
    const offVis = observeVisibility(el, (v) => (visible = v));
    return () => {
      gsap.ticker.remove(tick);
      ro.disconnect();
      offVis();
      st?.kill();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.removeEventListener("pointermove", onBtnMove);
      el.removeEventListener("pointerleave", onBtnLeave);
      gl.getExtension("WEBGL_lose_context")?.loseContext();
      cv.remove();
    };
  }, [near]);

  const h = config.ctaHeadline;
  return (
    <section ref={section} id="book" className="cta" aria-labelledby="cta-title">
      <div className="cta__inner grid12">
        <p className="t-small cta__eyebrow">07 — Book</p>
        <h2 id="cta-title" className="t-display cta__title" data-reveal="lines">
          {h.lead} <span className="t-serif">{h.accent}</span>
        </h2>
        <div className="cta__actions" data-reveal="fade">
          <a ref={btn} className="btn btn--solid btn--lg cta__btn" href={bookingHref()} target="_blank" rel="noopener noreferrer" data-cursor="book">
            Book a shoot <span className="arrow" aria-hidden="true" />
          </a>
          <p className="t-small cta__note">{config.serviceArea}</p>
        </div>
      </div>
    </section>
  );
}
