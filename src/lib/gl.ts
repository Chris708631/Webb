"use client";
import { Renderer, Program, Mesh, Triangle, Texture, type RenderTarget } from "ogl";
import { useEffect, useState, type RefObject } from "react";

export const MAX_DPR = 2;

/** Shared GLSL: 2D simplex-ish value noise (cheap, smooth). */
export const NOISE = /* glsl */ `
vec2 hash2(vec2 p){ p = vec2(dot(p,vec2(127.1,311.7)), dot(p,vec2(269.5,183.3))); return -1.0 + 2.0*fract(sin(p)*43758.5453123); }
float noise(vec2 p){
  const float K1 = 0.366025404; const float K2 = 0.211324865;
  vec2 i = floor(p + (p.x+p.y)*K1); vec2 a = p - i + (i.x+i.y)*K2;
  float m = step(a.y,a.x); vec2 o = vec2(m,1.0-m);
  vec2 b = a - o + K2; vec2 c = a - 1.0 + 2.0*K2;
  vec3 h = max(0.5-vec3(dot(a,a), dot(b,b), dot(c,c)), 0.0);
  vec3 n = h*h*h*h*vec3(dot(a,hash2(i+0.0)), dot(b,hash2(i+o)), dot(c,hash2(i+1.0)));
  return dot(n, vec3(70.0));
}`;

export const FULLSCREEN_VERT = /* glsl */ `
attribute vec2 uv;
attribute vec2 position;
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = vec4(position, 0.0, 1.0); }`;

let glOk: boolean | null = null;
/** Probed once per page; the probe context is released straight away. */
export function webglAvailable() {
  if (glOk !== null) return glOk;
  try {
    const c = document.createElement("canvas");
    const gl = (c.getContext("webgl2") || c.getContext("webgl")) as WebGLRenderingContext | null;
    glOk = !!gl;
    gl?.getExtension("WEBGL_lose_context")?.loseContext();
  } catch {
    glOk = false;
  }
  return glOk;
}

export function createFullscreen(opts: { canvas?: HTMLCanvasElement; fragment: string; uniforms: Record<string, { value: unknown }>; dpr?: number; alpha?: boolean; premultipliedAlpha?: boolean }) {
  const renderer = new Renderer({
    canvas: opts.canvas,
    dpr: Math.min(opts.dpr ?? window.devicePixelRatio ?? 1, MAX_DPR),
    alpha: opts.alpha ?? true,
    premultipliedAlpha: opts.premultipliedAlpha ?? false,
    antialias: false,
    powerPreference: "high-performance",
  });
  const gl = renderer.gl;
  const program = new Program(gl, { vertex: FULLSCREEN_VERT, fragment: opts.fragment, uniforms: opts.uniforms, transparent: true });
  const mesh = new Mesh(gl, { geometry: new Triangle(gl), program });
  return { renderer, gl, program, mesh };
}

/**
 * Frees every GL object we created, then the context itself. OGL has no Texture.remove(),
 * so textures (and render targets) are deleted by hand.
 */
export function disposeGl(gl: Renderer["gl"], parts: { textures?: (Texture | null | undefined)[]; programs?: Program[]; meshes?: Mesh[]; targets?: RenderTarget[] }) {
  parts.textures?.forEach((t) => t?.texture && gl.deleteTexture(t.texture));
  parts.targets?.forEach((rt) => {
    rt.textures.forEach((t) => gl.deleteTexture(t.texture));
    gl.deleteFramebuffer(rt.buffer);
    const r = rt as unknown as { depthBuffer?: WebGLRenderbuffer };
    if (r.depthBuffer) gl.deleteRenderbuffer(r.depthBuffer);
  });
  parts.meshes?.forEach((m) => m.geometry.remove());
  parts.programs?.forEach((p) => p.remove());
  gl.getExtension("WEBGL_lose_context")?.loseContext();
}

/** Loads an image/video element into a texture; returns the texture immediately. */
export function textureFrom(gl: Renderer["gl"], src: HTMLImageElement | HTMLVideoElement) {
  const t = new Texture(gl, { generateMipmaps: false, minFilter: gl.LINEAR, magFilter: gl.LINEAR, wrapS: gl.CLAMP_TO_EDGE, wrapT: gl.CLAMP_TO_EDGE });
  t.image = src;
  return t;
}

export function loadImage(url: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.decoding = "async";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = url;
  });
}

/** Runs `onVisible(true|false)` as the element enters/leaves the viewport (pause GL off-screen). */
export function observeVisibility(el: Element, onVisible: (v: boolean) => void, rootMargin = "100px") {
  const io = new IntersectionObserver(([e]) => onVisible(e.isIntersecting), { rootMargin });
  io.observe(el);
  return () => io.disconnect();
}

/** cover-fit UV scale for an image of aspect `imgAspect` in a box of aspect `boxAspect` */
export function coverScale(boxAspect: number, imgAspect: number): [number, number] {
  return boxAspect > imgAspect ? [1, imgAspect / boxAspect] : [boxAspect / imgAspect, 1];
}

/** true once the element comes within `margin` of the viewport (WebGL is created lazily, never at page load) */
export function useNear(ref: RefObject<Element | null>, margin = "100% 0px") {
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!ref.current || near) return;
    const io = new IntersectionObserver(([e]) => e.isIntersecting && setNear(true), { rootMargin: margin });
    io.observe(ref.current);
    return () => io.disconnect();
  }, [ref, margin, near]);
  return near;
}
