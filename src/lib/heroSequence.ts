"use client";
import type { HeroFrameSet } from "@/config";

const pad = (i: number) => String(i).padStart(4, "0");

async function supportsAvif(): Promise<boolean> {
  const img = new Image();
  img.src =
    "data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAADybWV0YQAAAAAAAAAoaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAGxpYmF2aWYAAAAADnBpdG0AAAAAAAEAAAAeaWxvYwAAAABEAAABAAEAAAABAAABGgAAAB0AAAAoaWluZgAAAAAAAQAAABppbmZlAgAAAAABAABhdjAxQ29sb3IAAAAAamlwcnAAAABLaXBjbwAAABRpc3BlAAAAAAAAAAIAAAACAAAAEHBpeGkAAAAAAwgICAAAAAxhdjFDgQ0MAAAAABNjb2xybmNseAACAAIAAYAAAAAXaXBtYQAAAAAAAAABAAEEAQKDBAAAACVtZGF0EgAKCBgANogQEAwgMg8f8D///8WfhwB8+ErK42A=";
  try { await img.decode(); return img.width > 0; } catch { return false; }
}

/**
 * Loads and draws an image sequence onto a canvas.
 *  - two-pass loading: every 6th frame first (scrubbing works immediately), then the gaps
 *  - img.decode() before a frame counts as ready
 *  - draws only when asked, cover-fit, devicePixelRatio capped at 2
 *  - if a frame is not ready, the nearest ready frame is drawn instead
 */
export class HeroSequence {
  frames: (HTMLImageElement | null)[];
  idle: (HTMLImageElement | null)[];
  ready: boolean[];
  idleReady: boolean[];
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cw = 0;
  ch = 0;
  dpr = 1;
  lastDrawn: HTMLImageElement | HTMLVideoElement | null = null;
  private aborted = false;
  private ext = "webp";

  constructor(public set: HeroFrameSet, public idleCount: number, canvas: HTMLCanvasElement, public background: string) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: false })!;
    this.frames = new Array(set.frames).fill(null);
    this.ready = new Array(set.frames).fill(false);
    this.idle = new Array(idleCount).fill(null);
    this.idleReady = new Array(idleCount).fill(false);
  }

  url(i: number) { return `${this.set.path}/${pad(i)}.${this.ext}`; }
  idleUrl(i: number) { return `${this.set.path}-idle/${pad(i)}.webp`; }

  private async load(url: string): Promise<HTMLImageElement | null> {
    if (this.aborted) return null;
    const img = new Image();
    img.decoding = "async";
    img.src = url;
    try { await img.decode(); return img; } catch { return null; }
  }

  private async queue(indices: number[], concurrency: number, fn: (i: number) => Promise<void>) {
    let k = 0;
    await Promise.all(Array.from({ length: concurrency }, async () => {
      while (k < indices.length && !this.aborted) await fn(indices[k++]);
    }));
  }

  /** onProgress reports the first pass (frame 0, every 6th frame, idle frames) from 0 to 1 */
  async start(onProgress: (p: number) => void, includeIdle = true) {
    if (this.set.avif && (await supportsAvif())) this.ext = "avif";
    const n = this.set.frames;
    const pass1 = Array.from({ length: n }, (_, i) => i).filter((i) => i % 6 === 0 || i === n - 1);
    const pass2 = Array.from({ length: n }, (_, i) => i).filter((i) => !(i % 6 === 0 || i === n - 1));
    const idle = includeIdle ? Array.from({ length: this.idleCount }, (_, i) => i) : [];
    const total = pass1.length + idle.length;
    let done = 0;
    const tick = () => onProgress(Math.min(1, ++done / total));
    // frame 0 first: it is what the loader hands off to
    const f0 = await this.load(this.url(0));
    if (f0) { this.frames[0] = f0; this.ready[0] = true; }
    tick();
    await Promise.all([
      this.queue(pass1.slice(1), 4, async (i) => {
        const img = await this.load(this.url(i));
        if (img) { this.frames[i] = img; this.ready[i] = true; }
        tick();
      }),
      this.queue(idle, 2, async (i) => {
        const img = await this.load(this.idleUrl(i));
        if (img) { this.idle[i] = img; this.idleReady[i] = true; }
        tick();
      }),
    ]);
    await this.queue(pass2, 4, async (i) => {
      const img = await this.load(this.url(i));
      if (img) { this.frames[i] = img; this.ready[i] = true; }
    });
  }

  abort() { this.aborted = true; }

  resize() {
    const r = this.canvas.getBoundingClientRect();
    this.dpr = Math.min(2, window.devicePixelRatio || 1);
    this.cw = Math.max(1, Math.round(r.width * this.dpr));
    this.ch = Math.max(1, Math.round(r.height * this.dpr));
    if (this.canvas.width !== this.cw || this.canvas.height !== this.ch) {
      this.canvas.width = this.cw;
      this.canvas.height = this.ch;
    }
    this.lastDrawn = null;
  }

  /** cover transform in CSS pixels: frame point (fx,fy in 0..1) -> canvas point */
  cover(cssW = this.cw / this.dpr, cssH = this.ch / this.dpr) {
    const s = Math.max(cssW / this.set.width, cssH / this.set.height);
    const w = this.set.width * s, h = this.set.height * s;
    return { s, x: (cssW - w) / 2, y: (cssH - h) / 2, w, h };
  }
  toScreen(fx: number, fy: number) {
    const c = this.cover();
    return { x: c.x + fx * c.w, y: c.y + fy * c.h, scale: c.s };
  }

  nearest(i: number) {
    if (this.ready[i]) return this.frames[i];
    for (let d = 1; d < this.frames.length; d++) {
      if (i - d >= 0 && this.ready[i - d]) return this.frames[i - d];
      if (i + d < this.frames.length && this.ready[i + d]) return this.frames[i + d];
    }
    return null;
  }

  drawSource(src: HTMLImageElement | HTMLVideoElement | null, force = false) {
    if (!src || (!force && src === this.lastDrawn)) return false;
    const { cw, ch, ctx } = this;
    const sw = src instanceof HTMLVideoElement ? src.videoWidth : src.naturalWidth;
    const sh = src instanceof HTMLVideoElement ? src.videoHeight : src.naturalHeight;
    if (!sw || !sh) return false;
    const s = Math.max(cw / sw, ch / sh);
    const w = sw * s, h = sh * s;
    ctx.fillStyle = this.background;
    ctx.fillRect(0, 0, cw, ch);
    ctx.drawImage(src, (cw - w) / 2, (ch - h) / 2, w, h);
    this.lastDrawn = src instanceof HTMLVideoElement ? null : src;
    return true;
  }

  drawFrame(i: number) { return this.drawSource(this.nearest(Math.max(0, Math.min(this.frames.length - 1, i)))); }
  drawIdle(i: number) {
    const img = this.idleReady[i] ? this.idle[i] : null;
    return img ? this.drawSource(img) : this.drawFrame(0);
  }
}
