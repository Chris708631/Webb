"use client";
import { useEffect, useRef, useState } from "react";
import { Mesh, Program, RenderTarget, Renderer, Texture, Triangle } from "ogl";
import { config, bookingHref } from "@/config";
import { gsap, ScrollTrigger, SplitText, ease, dur, stagger, revealStart, registerGsap, prefersReducedMotion } from "@/lib/motion";
import { FULLSCREEN_VERT, disposeGl, observeVisibility, webglAvailable, useNear } from "@/lib/gl";
import { app } from "@/lib/store";

/**
 * Finale: a black-chrome liquid blob (raymarched metaballs) that you can push over the headline.
 *
 * Legibility without blend modes: the headline itself is drawn by WebGL. The blob is raymarched into a
 * half-resolution render target; a full-resolution composite pass then samples it together with a
 * crisp, device-resolution texture of the title text (drawn on a 2D canvas at each glyph's DOM position
 * with its computed font) and paints every text pixel BONE where the blob is under it and INK elsewhere.
 * Around the letters the blob's reflections are held dark enough that bone stays ≥4.5:1 against it.
 * The DOM title stays in place (transparent) for layout, selection and screen readers.
 * Fallback (no WebGL / reduced motion): the plain ink DOM title, no blob.
 */

const BLOB_FRAG = /* glsl */ `
precision highp float;
uniform float uAspect;
uniform float uTime;
uniform vec2 uCenter;   // cluster centre, p-space (y in -1..1, up)
uniform vec2 uLobe;     // where the reaching lobe aims, p-space
uniform float uPull;    // 0..1
uniform float uScale;
uniform float uStretch; // horizontal spread, to match the headline's shape
uniform float uReach;   // max lobe reach, world units
uniform float uBound;   // bounding-sphere radius, world units
uniform vec4 uKeep0;    // keep-out boxes (DOM eyebrow / button / note): centre.xy, half.xy (world, margin included)
uniform vec4 uKeep1;
uniform vec4 uKeep2;
uniform float uKeepK;
uniform float uRamp;    // silhouette ramp width, world units
uniform vec3 uBone;
varying vec2 vUv;

const float W = 1.6; // p-space -> world at z = 0 (camera z = 4, focal 2.5)
float smin(float a, float b, float k){ float h = clamp(0.5 + 0.5*(b-a)/k, 0.0, 1.0); return mix(b, a, h) - k*h*(1.0-h); }
float smax(float a, float b, float k){ return -smin(-a, -b, k); }
float sdBox2(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
float keep(float d, vec3 q, vec4 k){ return k.z > 0.0 ? smax(d, -sdBox2(q.xy - k.xy, k.zw), uKeepK) : d; }

float map(vec3 q){
  float t = uTime, s = uScale;
  float br = 1.0 + 0.045 * sin(t * 0.7);
  vec3 c = vec3(uCenter * W, 0.0);
  vec3 st = vec3(uStretch, 1.0, 1.0) * s;
  float d = length(q - c - vec3(sin(t*0.31)*0.18, cos(t*0.27)*0.12, 0.0)*st) - 0.62*s*br;
  d = smin(d, length(q - c - vec3(-0.62 + sin(t*0.4)*0.06, 0.05*cos(t*0.35), 0.0)*st) - 0.46*s*br, 0.45*s);
  d = smin(d, length(q - c - vec3(0.62 + cos(t*0.37)*0.06, -0.05*sin(t*0.3), 0.0)*st) - 0.46*s*br, 0.45*s);
  // bridges, so a wide (stretched) cluster stays one body
  d = smin(d, length(q - c - vec3(-0.32, 0.06*sin(t*0.5), 0.0)*st) - 0.5*s*br, 0.45*s);
  d = smin(d, length(q - c - vec3(0.32, -0.06*cos(t*0.45), 0.0)*st) - 0.5*s*br, 0.45*s);
  d = smin(d, length(q - c - vec3(cos(t*0.23+1.0)*0.55, sin(t*0.29+2.0)*0.35, sin(t*0.2)*0.2)*st) - 0.42*s*br, 0.42*s);
  d = smin(d, length(q - c - vec3(sin(t*0.19+4.0)*0.6, cos(t*0.33+1.0)*0.45, cos(t*0.25)*0.25)*st) - 0.36*s*br, 0.4*s);
  d = smin(d, length(q - c - vec3(cos(t*0.37+3.0)*0.35, sin(t*0.21+5.0)*0.55, 0.1)*st) - 0.28*s*br, 0.36*s);
  // the lobe that reaches for the pointer
  vec3 m = vec3(uLobe * W, 0.0);
  vec3 dir = m - c;
  float len = length(dir);
  vec3 tip = c + (len > 0.0001 ? dir / len : vec3(0.0)) * min(len, uReach) * (0.35 + 0.65*uPull);
  d = smin(d, length(q - tip) - (0.28 + 0.08*uPull)*s, 0.5*s);
  // flow around the DOM eyebrow, button and note
  d = keep(d, q, uKeep0);
  d = keep(d, q, uKeep1);
  d = keep(d, q, uKeep2);
  return d;
}

vec3 normalAt(vec3 p){
  const vec2 k = vec2(1.0, -1.0); float e = 0.002;
  return normalize(k.xyy*map(p+k.xyy*e) + k.yyx*map(p+k.yyx*e) + k.yxy*map(p+k.yxy*e) + k.xxx*map(p+k.xxx*e));
}

vec3 env(vec3 r){
  vec3 col = uBone * (0.05 + 0.12 * smoothstep(-0.2, 0.8, r.y));
  float top = smoothstep(0.62, 0.8, r.y) * smoothstep(0.75, 0.35, abs(r.x + 0.1)) * smoothstep(0.9, 0.3, abs(r.z + 0.2));
  col += vec3(1.0, 0.99, 0.97) * top * 4.0;
  float strip = smoothstep(0.78, 0.9, r.x) * smoothstep(0.6, 0.2, abs(r.y - 0.1));
  col += vec3(1.0) * strip * 2.2;
  float kick = smoothstep(-0.82, -0.95, r.x) * smoothstep(0.5, 0.0, abs(r.y));
  col += vec3(0.9, 0.95, 0.92) * kick * 0.6;
  col += uBone * smoothstep(0.0, -0.6, r.y) * 0.55;
  return col;
}

void main(){
  vec2 p = (vUv - 0.5) * 2.0; p.x *= uAspect;
  vec3 ro = vec3(0.0, 0.0, 4.0);
  vec3 rd = normalize(vec3(p, -2.5));
  // bounding sphere: most pixels never march at all
  vec3 oc = ro - vec3(uCenter * W, 0.0);
  float b = dot(oc, rd);
  float h = b*b - (dot(oc, oc) - uBound*uBound);
  if (h < 0.0 || uScale < 0.001){ gl_FragColor = vec4(0.03, 0.03, 0.03, 0.0); return; }
  h = sqrt(h);
  float t = max(0.0, -b - h), tEnd = -b + h;
  float d = 1.0, minD = 1e5;
  bool hit = false;
  for (int i = 0; i < 40; i++){
    d = map(ro + rd * t);
    minD = min(minD, d);
    if (d < 0.0015){ hit = true; break; }
    t += d * 0.95;
    if (t > tEnd) break;
  }
  if (!hit){
    // alpha encodes closeness to the silhouette (0.5 = on it), so the full-res composite can cut a crisp edge
    gl_FragColor = vec4(0.03, 0.03, 0.03, 0.5 * (1.0 - smoothstep(0.0, uRamp, minD)));
    return;
  }
  vec3 pos = ro + rd * t;
  vec3 n = normalAt(pos);
  vec3 r = reflect(rd, n);
  float fres = 0.05 + 0.95 * pow(1.0 - max(dot(n, -rd), 0.0), 5.0);
  vec3 col = vec3(0.012, 0.012, 0.011) + env(r) * mix(0.09, 0.9, fres);
  col += vec3(0.0, 0.012, 0.006) * (1.0 - fres);
  col = col / (1.0 + col * 0.25);
  gl_FragColor = vec4(col, 1.0);
}`;

const COMP_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tBlob;
uniform sampler2D tText;
uniform vec3 uBone;
uniform vec3 uInk;
uniform vec4 uTitle;   // uv rect of the title (+ halo): x0, y0, x1, y1
uniform vec2 uHalo;    // uv offset of the halo radius
uniform float uText;   // 1 once GL owns the headline
uniform float uShow;   // QA: 0 hides the glyphs but keeps the background exactly as it is behind them
uniform float uSharp;  // half-width of the silhouette edge in alpha units
varying vec2 vUv;
const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
void main(){
  vec4 b = texture2D(tBlob, vUv);
  float a = smoothstep(0.5 - uSharp, 0.5 + uSharp, b.a);
  vec3 blob = b.rgb;
  float t = 0.0;
  if (uText > 0.5 && vUv.x > uTitle.x && vUv.y > uTitle.y && vUv.x < uTitle.z && vUv.y < uTitle.w){
    t = texture2D(tText, vUv).a;
    // nearest text within the halo: hold the blob's reflections dark there (luminance <= 0.1 => bone >= 5.8:1)
    float n = t;
    vec2 hx = vec2(uHalo.x, 0.0), hy = vec2(0.0, uHalo.y), hd = uHalo * 0.7071;
    n = max(n, texture2D(tText, vUv + hx).a); n = max(n, texture2D(tText, vUv - hx).a);
    n = max(n, texture2D(tText, vUv + hy).a); n = max(n, texture2D(tText, vUv - hy).a);
    n = max(n, texture2D(tText, vUv + hd).a); n = max(n, texture2D(tText, vUv - hd).a);
    n = max(n, texture2D(tText, vUv + vec2(hd.x, -hd.y)).a); n = max(n, texture2D(tText, vUv + vec2(-hd.x, hd.y)).a);
    float L = dot(pow(max(blob, vec3(0.0)), vec3(2.2)), LW);
    float k = L > 0.1 ? pow(0.1 / L, 1.0 / 2.2) : 1.0;
    blob *= mix(1.0, k, smoothstep(0.0, 0.2, n));
  }
  vec3 bg = mix(uBone, blob, a);
  vec3 tc = a > 0.5 ? uBone : uInk;
  gl_FragColor = vec4(mix(bg, tc, t * uShow), 1.0);
}`;

const hex = (h: string) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]; };
const stretchKeyword = (v: string) => { const n = parseFloat(v) || 100; return n >= 125 ? "expanded" : n >= 112.5 ? "semi-expanded" : n <= 87.5 ? "semi-condensed" : "normal"; };

/** Draws every glyph of `title` at its DOM position into `cv` (device pixels), white on transparent. */
function drawTitle(cv: HTMLCanvasElement, title: HTMLElement, host: DOMRect, dpr: number) {
  cv.width = Math.max(1, Math.round(host.width * dpr));
  cv.height = Math.max(1, Math.round(host.height * dpr));
  const ctx = cv.getContext("2d")!;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.clearRect(0, 0, host.width, host.height);
  ctx.fillStyle = "#fff";
  ctx.textBaseline = "alphabetic";
  const range = document.createRange();
  const walker = document.createTreeWalker(title, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode() as Text | null; node; node = walker.nextNode() as Text | null) {
    const cs = getComputedStyle(node.parentElement!);
    const stretch = stretchKeyword(cs.fontStretch);
    ctx.font = `${cs.fontStyle} ${cs.fontWeight} ${stretch} ${cs.fontSize} ${cs.fontFamily}`;
    const c2 = ctx as CanvasRenderingContext2D & { fontStretch?: string; letterSpacing?: string };
    if ("fontStretch" in c2) c2.fontStretch = stretch;
    if ("letterSpacing" in c2) c2.letterSpacing = "0px"; // each glyph is placed at its own DOM x
    const m = ctx.measureText("M");
    const asc = m.fontBoundingBoxAscent, desc = m.fontBoundingBoxDescent;
    const text = node.data;
    const upper = cs.textTransform === "uppercase";
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (/\s/.test(ch)) continue;
      range.setStart(node, i);
      range.setEnd(node, i + 1);
      const r = range.getClientRects()[0];
      if (!r) continue;
      const baseline = r.top - host.top + (r.height - (asc + desc)) / 2 + asc;
      ctx.fillText(upper ? ch.toUpperCase() : ch, r.left - host.left, baseline);
    }
  }
}

export function BookCta() {
  const section = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const eyebrow = useRef<HTMLParagraphElement>(null);
  const btn = useRef<HTMLAnchorElement>(null);
  const note = useRef<HTMLParagraphElement>(null);
  const near = useNear(section);
  const [revealed, setRevealed] = useState(false);

  // headline reveal (lines from behind masks); WebGL takes the title over only once this has finished
  useEffect(() => {
    registerGsap();
    const el = title.current!;
    if (prefersReducedMotion()) { gsap.set(el, { visibility: "visible" }); return; }
    let split: SplitText | null = null;
    let tween: gsap.core.Tween | null = null;
    let cancelled = false;
    document.fonts.ready.then(() => {
      if (cancelled) return;
      split = SplitText.create(el, { type: "lines", mask: "lines", linesClass: "split-line" });
      gsap.set(el, { visibility: "visible" });
      tween = gsap.from(split.lines, {
        yPercent: 110, duration: dur.heading, ease: ease.out, stagger: stagger.lines,
        scrollTrigger: { trigger: el, start: revealStart, once: true },
        onComplete: () => { split?.revert(); split = null; setRevealed(true); },
      });
    });
    return () => { cancelled = true; tween?.scrollTrigger?.kill(); tween?.kill(); split?.revert(); };
  }, []);

  // magnetic button (desktop)
  useEffect(() => {
    const el = section.current!;
    const b = btn.current!;
    if (!window.matchMedia("(hover: hover) and (pointer: fine)").matches || prefersReducedMotion()) return;
    const bx = gsap.quickTo(b, "x", { duration: 0.8, ease: "power3.out" });
    const by = gsap.quickTo(b, "y", { duration: 0.8, ease: "power3.out" });
    const onMove = (e: PointerEvent) => {
      const r = b.getBoundingClientRect();
      const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
      if (Math.hypot(dx, dy) < Math.max(r.width, 220)) { bx(dx * 0.22); by(dy * 0.3); } else { bx(0); by(0); }
    };
    const onLeave = () => { bx(0); by(0); };
    el.addEventListener("pointermove", onMove);
    el.addEventListener("pointerleave", onLeave);
    return () => { el.removeEventListener("pointermove", onMove); el.removeEventListener("pointerleave", onLeave); };
  }, []);

  // ---------- WebGL: blob + headline ----------
  useEffect(() => {
    if (!near || !revealed || prefersReducedMotion() || !webglAvailable()) return;
    const el = section.current!;
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    const rootStyle = getComputedStyle(document.documentElement);
    const bone = hex(rootStyle.getPropertyValue("--bone").trim() || config.colors.bone);
    const ink = hex(config.colors.ink);

    // the canvas belongs to this effect (fresh context per mount; StrictMode-safe)
    const cv = document.createElement("canvas");
    cv.className = "cta__canvas";
    cv.setAttribute("aria-hidden", "true");
    el.prepend(cv);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const renderer = new Renderer({ canvas: cv, dpr, alpha: false, antialias: false, depth: false, powerPreference: "high-performance" });
    const gl = renderer.gl;
    gl.clearColor(bone[0], bone[1], bone[2], 1);
    const tri = new Triangle(gl);
    const tri2 = new Triangle(gl);
    const rt = new RenderTarget(gl, { width: 2, height: 2, depth: false });
    const textCanvas = document.createElement("canvas");
    const textTex = new Texture(gl, { image: textCanvas, generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR, wrapS: gl.CLAMP_TO_EDGE, wrapT: gl.CLAMP_TO_EDGE });
    const keep0 = [0, 0, 0, 0], keep1 = [0, 0, 0, 0], keep2 = [0, 0, 0, 0];
    const blobProg = new Program(gl, {
      vertex: FULLSCREEN_VERT, fragment: BLOB_FRAG, transparent: false, depthTest: false, depthWrite: false,
      uniforms: {
        uAspect: { value: 1 }, uTime: { value: 0 }, uCenter: { value: [0, 0] }, uLobe: { value: [0, 0] }, uPull: { value: 0 },
        uScale: { value: 0 }, uStretch: { value: 1 }, uReach: { value: 1 }, uBound: { value: 1 },
        uKeep0: { value: keep0 }, uKeep1: { value: keep1 }, uKeep2: { value: keep2 }, uKeepK: { value: 0.1 }, uRamp: { value: 0.01 }, uBone: { value: bone },
      },
    });
    const compProg = new Program(gl, {
      vertex: FULLSCREEN_VERT, fragment: COMP_FRAG, transparent: false, depthTest: false, depthWrite: false,
      uniforms: {
        tBlob: { value: rt.texture }, tText: { value: textTex }, uBone: { value: bone }, uInk: { value: ink },
        uTitle: { value: [0, 0, 0, 0] }, uHalo: { value: [0, 0] }, uText: { value: 0 }, uShow: { value: 1 }, uSharp: { value: 0.12 },
      },
    });
    const blobMesh = new Mesh(gl, { geometry: tri, program: blobProg });
    const compMesh = new Mesh(gl, { geometry: tri2, program: compProg });

    // ---------- layout (CSS px relative to the section; p-space = y in -1..1, up) ----------
    let W = 1, H = 1;
    const toP = (x: number, y: number): [number, number] => [((x - W / 2) / H) * 2, (-(y - H / 2) / H) * 2];
    const pxToWorld = (px: number) => (px / H) * 2 * 1.6;
    const T = { x: 0, y: 0, w: 1, h: 1 }; // title rect
    const rest = { x: 0, y: 0 };
    let s = 1, stretch = 1;
    const box = (r: DOMRect, host: DOMRect, margin: number, out: number[]) => {
      const [cx, cy] = toP(r.left - host.left + r.width / 2, r.top - host.top + r.height / 2);
      out[0] = cx * 1.6; out[1] = cy * 1.6;
      out[2] = pxToWorld(r.width / 2 + margin); out[3] = pxToWorld(r.height / 2 + margin);
    };
    let textReady = false;
    const layout = () => {
      const host = el.getBoundingClientRect();
      W = host.width; H = host.height;
      renderer.setSize(W, H);
      // blob target: half the device resolution, capped at ~0.4 Mpx (low-res raymarch, crisp composite)
      const rs = Math.min(0.5 * renderer.dpr, Math.sqrt(400000 / (W * H)));
      rt.setSize(Math.max(2, Math.round(W * rs)), Math.max(2, Math.round(H * rs)));
      blobProg.uniforms.uAspect.value = W / H;
      blobProg.uniforms.uRamp.value = pxToWorld(2 / rs); // 2 render-target texels
      blobProg.uniforms.uKeepK.value = pxToWorld(40);
      const tr = title.current!.getBoundingClientRect();
      T.x = tr.left - host.left; T.y = tr.top - host.top; T.w = tr.width; T.h = tr.height;
      [rest.x, rest.y] = toP(T.x + T.w / 2, T.y + T.h / 2);
      // size the cluster from the headline's box: ~1.1× its height (world half-height ≈ 0.8 s,
      // 1 world unit ≈ 0.3125 H px at z = 0), spread to ~0.8× its width
      s = (0.68 * T.h) / (0.8 * 0.3125 * H);
      const halfW = (0.52 * T.w) / (0.3125 * H);
      stretch = Math.min(2.8, Math.max(1, (halfW / s - 0.46) / 0.62));
      box(eyebrow.current!.getBoundingClientRect(), host, 10, keep0);
      box(btn.current!.getBoundingClientRect(), host, 28, keep1);
      box(note.current!.getBoundingClientRect(), host, 14, keep2);
      const halo = 5;
      // generous padding: italic overhangs and descenders reach well outside the line boxes
      const pad = Math.max(24, parseFloat(getComputedStyle(title.current!).fontSize) * 0.4);
      compProg.uniforms.uTitle.value = [(T.x - pad) / W, 1 - (T.y + T.h + pad) / H, (T.x + T.w + pad) / W, 1 - (T.y - pad) / H];
      compProg.uniforms.uHalo.value = [halo / W, halo / H];
      compProg.uniforms.uSharp.value = 0.12;
      if (textReady) redrawText(host);
      if (!pointerInside) { target.x = rest.x; target.y = rest.y; }
    };
    const redrawText = (host = el.getBoundingClientRect()) => {
      drawTitle(textCanvas, title.current!, host, renderer.dpr);
      textTex.image = textCanvas;
      textTex.needsUpdate = true;
    };

    // ---------- motion state ----------
    const cur = { x: 0, y: 0 }, target = { x: 0, y: 0 }, lobe = { x: 0, y: 0 }, lobeT = { x: 0, y: 0 };
    const appear = { v: 0 };
    let pull = 0, pullT = 0;
    let pointerInside = false;
    let lastInput = performance.now();
    const clampP = (x: number, y: number): [number, number] => {
      const ax = W / H;
      return [Math.min(ax, Math.max(-ax, x)), Math.min(1, Math.max(-1, y))];
    };
    const onMove = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      const [x, y] = clampP(...toP(e.clientX - r.left, e.clientY - r.top));
      pointerInside = true;
      target.x = x; target.y = y; lobeT.x = x; lobeT.y = y; pullT = 1;
      lastInput = performance.now();
    };
    const onLeave = () => { pointerInside = false; target.x = rest.x; target.y = rest.y; pullT = 0; lastInput = performance.now(); };
    if (fine) { el.addEventListener("pointermove", onMove); el.addEventListener("pointerleave", onLeave); }
    // touch: the blob sits behind the title and drifts across its full width with scroll
    const st = !fine ? ScrollTrigger.create({
      trigger: el, start: "top bottom", end: "bottom top",
      onUpdate: (self) => {
        const k = Math.min(1, Math.max(0, (self.progress - 0.15) / 0.7));
        const [x0] = toP(T.x, 0), [x1] = toP(T.x + T.w, 0);
        target.x = x0 + (x1 - x0) * k;
        target.y = rest.y + Math.sin(k * Math.PI * 2) * 0.04;
        lobeT.x = target.x + (x1 - x0) * 0.25 * Math.sign(self.direction || 1);
        lobeT.y = target.y;
        pullT = Math.sin(k * Math.PI);
        lastInput = performance.now();
      },
    }) : null;

    // ---------- render loop: only on screen; 30fps after 2s without input ----------
    let visible = false;
    let frame = 0;
    let frozen = false;
    let frozenTime = 0;
    const tick = (time: number) => {
      if (!visible) return;
      if (frozen) time = frozenTime; else frozenTime = time;
      frame++;
      if (performance.now() - lastInput > 2000 && frame % 2) return;
      if (frozen) { renderer.render({ scene: blobMesh, target: rt }); renderer.render({ scene: compMesh }); return; }
      cur.x += (target.x - cur.x) * 0.05;
      cur.y += (target.y - cur.y) * 0.05;
      lobe.x += (lobeT.x - lobe.x) * 0.12;
      lobe.y += (lobeT.y - lobe.y) * 0.12;
      pull += (pullT - pull) * 0.05;
      const u = blobProg.uniforms;
      const sc = s * appear.v;
      const reach = 1.25 * 2.5 * sc;
      const dx = (lobe.x - cur.x) * 1.6, dy = (lobe.y - cur.y) * 1.6;
      const lobeDist = Math.min(Math.hypot(dx, dy), reach) * (0.35 + 0.65 * pull);
      const cluster = sc * (Math.hypot(0.68 * stretch, 0.55, 0.25) + 0.7);
      u.uTime.value = time;
      u.uCenter.value = [cur.x, cur.y];
      u.uLobe.value = [lobe.x, lobe.y];
      u.uPull.value = pull;
      u.uScale.value = sc;
      u.uStretch.value = stretch;
      u.uReach.value = reach;
      u.uBound.value = Math.max(cluster, lobeDist + 0.5 * sc) + 0.1 * sc;
      renderer.render({ scene: blobMesh, target: rt });
      renderer.render({ scene: compMesh });
    };
    gsap.ticker.add(tick);
    const ro = new ResizeObserver(() => layout());
    ro.observe(el);
    layout();
    cur.x = target.x = lobe.x = lobeT.x = rest.x;
    cur.y = target.y = lobe.y = lobeT.y = rest.y;
    const offVis = observeVisibility(el, (v) => (visible = v), "0px");

    // QA hook: share of the headline box covered by the blob (render-target readback)
    const qa = (app as unknown as { qa?: Record<string, () => unknown> }).qa ??= {};
    qa.ctaCoverage = () => {
      const w = rt.width, h = rt.height;
      const px = new Uint8Array(w * h * 4);
      renderer.bindFramebuffer(rt);
      gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
      renderer.bindFramebuffer({});
      let n = 0, covered = 0;
      const x0 = Math.floor((T.x / W) * w), x1 = Math.ceil(((T.x + T.w) / W) * w);
      const y0 = Math.floor((1 - (T.y + T.h) / H) * h), y1 = Math.ceil((1 - T.y / H) * h);
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { n++; if (px[(y * w + x) * 4 + 3] > 127) covered++; }
      return n ? covered / n : 0;
    };

    // QA hooks: hold the blob still, and show/hide the GL headline (to measure contrast against the exact background)
    qa.ctaFreeze = ((on: boolean) => { frozen = on; lastInput = performance.now(); }) as unknown as () => unknown;
    qa.ctaText = ((on: boolean) => { compProg.uniforms.uShow.value = on ? 1 : 0; lastInput = performance.now(); }) as unknown as () => unknown;

    // handover: GL draws the headline once the DOM reveal is done and the fonts are in
    let cancelled = false;
    let appearTween: gsap.core.Tween | null = null;
    const handover = () => {
      if (cancelled) return;
      redrawText();
      textReady = true;
      compProg.uniforms.uText.value = 1;
      el.classList.add("is-gl");
      appearTween = gsap.to(appear, { v: 1, duration: dur.section * 1.4, ease: ease.out });
    };
    document.fonts.ready.then(handover);

    return () => {
      cancelled = true;
      appearTween?.kill();
      gsap.ticker.remove(tick);
      ro.disconnect();
      offVis();
      st?.kill();
      el.removeEventListener("pointermove", onMove);
      el.removeEventListener("pointerleave", onLeave);
      el.classList.remove("is-gl");
      delete qa.ctaCoverage; delete qa.ctaFreeze; delete qa.ctaText;
      disposeGl(gl, { textures: [textTex], targets: [rt], programs: [blobProg, compProg], meshes: [blobMesh, compMesh] });
      cv.remove();
    };
  }, [near, revealed]);

  const h = config.ctaHeadline;
  return (
    <section ref={section} id="book" className="cta" aria-labelledby="cta-title">
      <div className="cta__inner grid12">
        <p ref={eyebrow} className="t-small t-mute cta__eyebrow">07 — Book</p>
        <h2 ref={title} id="cta-title" className="t-display cta__title" data-reveal="lines" data-reveal-manual="">
          {h.lead} <span className="t-serif">{h.accent}</span>
        </h2>
        <div className="cta__actions" data-reveal="fade">
          <a ref={btn} className="btn btn--solid btn--lg cta__btn" href={bookingHref()} target="_blank" rel="noopener noreferrer" data-cursor="book">
            Book a shoot <span className="arrow" aria-hidden="true" />
          </a>
          <p ref={note} className="t-small t-mute cta__note">{config.serviceArea}</p>
        </div>
      </div>
    </section>
  );
}
