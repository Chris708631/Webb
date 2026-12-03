#!/usr/bin/env node
// Generates placeholder source media so the whole site can be built and tested before real assets exist:
//   source/hero/camera-16x9.png + camera-9x16.png  (one code-rendered camera still on ink, rim + softbox lit)
//   source/work/*.jpg                               (neutral gray frames with labels at the right aspect)
// Real files are never overwritten unless you pass --force.
//   npm run placeholders                 # both
//   npm run placeholders -- --only=hero  # just the hero still
//   npm run placeholders -- --only=work  # just the portfolio frames
// Afterwards run: npm run build:hero && npm run build:work
import { existsSync, mkdirSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const force = process.argv.includes("--force");
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];

// ---------------------------------------------------------------------------
// Hero still: the camera body + lens (2D signed distances), re-lit on ink with a rim light and a softbox.
// ---------------------------------------------------------------------------
const INK = [0x0b, 0x0b, 0x0a];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return mix(b, a, h) - k * h * (1 - h);
};
const sdBox = (x, y, cx, cy, hx, hy, r) => {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};
// world units: u to the right, v up; the body sits on v = 0
const body = (u, v) => {
  let d = sdBox(u, v, 0, 0.25, 0.37, 0.22, 0.06);
  d = smin(d, sdBox(u, v, -0.07, 0.51, 0.13, 0.07, 0.03), 0.03); // prism hump
  d = smin(d, sdBox(u, v, -0.27, 0.48, 0.06, 0.025, 0.02), 0.02); // dial
  d = Math.min(d, sdBox(u, v, 0.26, 0.485, 0.05, 0.018, 0.01)); // shutter button
  return d;
};
const LENS = { u: 0, v: 0.25, r: 0.19 };

/**
 * @param W,H   output size
 * @param cx    horizontal centre of the camera (0..1 of W)
 * @param lensY vertical position of the lens centre (0..1 of H)
 * @param size  world unit in px, as a fraction of min(W, H)
 */
function renderCamera({ W, H, cx, lensY, size }) {
  const S = Math.min(W, H) * size;
  const ox = cx * W;
  const floorY = lensY * H + LENS.v * S;
  const buf = Buffer.alloc(W * H * 3);
  const e = 1.5 / S;
  for (let py = 0; py < H; py++) {
    for (let px = 0; px < W; px++) {
      const u = (px - ox) / S, v = (floorY - py) / S;
      // ink, with a very faint pool of light behind the camera (corners stay pure ink)
      const pool = Math.exp(-((u / 0.9) ** 2) - (((v - 0.3) / 0.7) ** 2)) * 7;
      let r = INK[0] + pool, g = INK[1] + pool, b = INK[2] + pool * 0.9;
      // floor reflection of the softbox: a faint line the camera stands on
      const floor = Math.exp(-((v / 0.012) ** 2)) * Math.exp(-((u / 0.75) ** 2)) * 10;
      r += floor; g += floor; b += floor;
      if (Math.abs(u) < 0.6 && v > -0.05 && v < 0.75) {
        const d = body(u, v);
        const cov = clamp(0.5 - d * S);
        if (cov > 0) {
          const gx = body(u + e, v) - body(u - e, v), gy = body(u, v + e) - body(u, v - e);
          const gl = Math.hypot(gx, gy) || 1;
          const depth = clamp(-d / 0.035);
          const nx = (gx / gl) * (1 - depth), ny = (gy / gl) * (1 - depth);
          const nz = Math.sqrt(clamp(1 - nx * nx - ny * ny));
          // rim light from behind-left and behind-right, softbox overhead, a little fill on the face
          const rimL = Math.pow(clamp(-nx * 0.85 + ny * 0.45), 4) * (1 - depth) * 150;
          const rimR = Math.pow(clamp(nx * 0.9 + ny * 0.3), 5) * (1 - depth) * 120;
          const top = Math.pow(clamp(ny * 0.8 + nz * 0.55), 22) * 190;
          const face = 14 + 10 * clamp(v / 0.5) + 6 * Math.exp(-(((u + 0.2) / 0.25) ** 2));
          // leatherette: fine vertical texture on the lower half
          const grain = v < 0.4 && v > 0.08 && depth > 0.6 ? (Math.sin(px * 1.7) * Math.sin(py * 2.3) > 0.2 ? -3 : 1) : 0;
          let c = face + rimL + rimR + top + grain;
          let cr = c, cg = c, cb = c * 0.98;
          // lens: barrel rings, dark glass with a green-tinted coating and a glint
          const ld = Math.hypot(u - LENS.u, v - LENS.v) / LENS.r;
          if (ld < 1) {
            const edge = Math.pow(clamp(1 - Math.abs(ld - 0.97) / 0.03), 2) * 90;
            const knurl = ld > 0.8 && ld < 0.93 ? 22 + 10 * Math.sin(Math.atan2(v - LENS.v, u - LENS.u) * 90) : 0;
            const ring = ld > 0.93 ? 34 : ld > 0.8 ? 18 : ld > 0.68 ? 40 * (1 - Math.abs(ld - 0.74) / 0.06) + 10 : ld > 0.56 ? 8 : 3;
            const glint = Math.exp(-(((u - LENS.u + 0.05) / 0.035) ** 2) - (((v - LENS.v - 0.05) / 0.022) ** 2)) * 210;
            const glint2 = Math.exp(-(((u - LENS.u - 0.045) / 0.012) ** 2) - (((v - LENS.v + 0.045) / 0.012) ** 2)) * 90;
            const coat = ld < 0.56 ? Math.exp(-(((ld - 0.3) / 0.18) ** 2)) * 18 : 0;
            const base = ring + knurl + edge + glint + glint2;
            cr = base + coat * 0.2; cg = base + coat * 0.9; cb = base + coat * 0.6;
          }
          r = mix(r, cr, cov); g = mix(g, cg, cov); b = mix(b, cb, cov);
        }
      }
      // fine sensor grain, as any real still has (also keeps the placeholder a realistic LCP candidate)
      const n = (Math.random() + Math.random() + Math.random() - 1.5) * 12;
      r += n; g += n; b += n;
      const o = (py * W + px) * 3;
      buf[o] = clamp(Math.round(r), 0, 255);
      buf[o + 1] = clamp(Math.round(g), 0, 255);
      buf[o + 2] = clamp(Math.round(b), 0, 255);
    }
  }
  return buf;
}

async function renderHero() {
  const dir = path.join(root, "source/hero");
  mkdirSync(dir, { recursive: true });
  const jobs = [
    // desktop: camera right of centre so the headline has the left side
    { out: "camera-16x9.png", W: 3840, H: 2160, cx: 0.64, lensY: 0.5, size: 0.78 },
    // mobile: camera low-centre, headline at the top
    { out: "camera-9x16.png", W: 1440, H: 2560, cx: 0.5, lensY: 0.6, size: 0.95 },
  ];
  for (const j of jobs) {
    const file = path.join(dir, j.out);
    if (existsSync(file) && !force) { console.log(`skip ${path.relative(root, file)} (exists; --force to overwrite)`); continue; }
    const buf = renderCamera(j);
    await sharp(buf, { raw: { width: j.W, height: j.H, channels: 3 } }).png({ compressionLevel: 9 }).toFile(file);
    console.log(`wrote ${path.relative(root, file)}  (lens at x ${j.cx}, y ${j.lensY})`);
  }
}

// ---------------------------------------------------------------------------
// Portfolio placeholders
// ---------------------------------------------------------------------------
const WORK = [
  ["grad-01", "GRAD 01", 4, 5], ["grad-02", "GRAD 02", 4, 5],
  ["brand-01", "BRAND 01", 3, 2], ["brand-02", "BRAND 02", 4, 5],
  ["events-01", "EVENTS 01", 9, 16], ["events-02", "EVENTS 02", 3, 2],
  ["campaign-01", "CAMPAIGN 01", 3, 2], ["campaign-02", "CAMPAIGN 02", 9, 16],
  ["property-01", "PROPERTY 01", 3, 2], ["property-02", "PROPERTY 02", 4, 5],
  ["service-grad", "GRAD SEASON", 4, 5], ["service-brand", "PERSONAL BRAND", 4, 5],
  ["service-social", "SOCIAL CONTENT", 4, 5], ["service-campaign", "CAMPAIGN", 4, 5],
  ["service-property", "PROPERTY", 4, 5], ["service-events", "EVENTS", 4, 5],
];

async function renderWork() {
  const dir = path.join(root, "source/work");
  mkdirSync(dir, { recursive: true });
  let i = 0;
  for (const [name, label, aw, ah] of WORK) {
    const out = path.join(dir, `${name}.jpg`);
    i++;
    if (existsSync(out) && !force) continue;
    const W = 2400, H = Math.round((W * ah) / aw);
    const g = 58 + ((i * 37) % 5) * 9; // a few neutral grays
    const fill = `rgb(${g},${g},${g - 2})`;
    const fs = Math.round(W * 0.05);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <rect width="100%" height="100%" fill="${fill}"/>
      <rect x="${W * 0.04}" y="${W * 0.04}" width="${W * 0.92}" height="${H - W * 0.08}" fill="none" stroke="rgba(236,234,230,0.18)" stroke-width="3"/>
      <line x1="${W * 0.04}" y1="${W * 0.04}" x2="${W * 0.96}" y2="${H - W * 0.04}" stroke="rgba(236,234,230,0.08)" stroke-width="3"/>
      <line x1="${W * 0.96}" y1="${W * 0.04}" x2="${W * 0.04}" y2="${H - W * 0.04}" stroke="rgba(236,234,230,0.08)" stroke-width="3"/>
      <text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="Helvetica, Arial, sans-serif" font-weight="800" font-size="${fs}" letter-spacing="${fs * 0.2}" fill="rgba(236,234,230,0.85)">${label}</text>
      <text x="50%" y="${H / 2 + fs * 1.3}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="${fs * 0.32}" letter-spacing="${fs * 0.08}" fill="rgba(236,234,230,0.5)">PLACEHOLDER · ${aw}:${ah}</text>
    </svg>`;
    await sharp(Buffer.from(svg)).jpeg({ quality: 90 }).toFile(out);
  }
  console.log(`work placeholders in source/work (${WORK.length})`);
}

if (!only || only === "work") await renderWork();
if (!only || only === "hero") await renderHero();
