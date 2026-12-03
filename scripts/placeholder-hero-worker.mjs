// Renders one placeholder hero frame: a glossy black liquid-metal blob on a bone floor that
// grows from a puddle into a tree (trunk + canopy), then folds into a camera body with a lens.
// Pure CPU signed-distance rendering; used only until real footage exists.
import { parentPort } from "node:worker_threads";

const BG = [0xec, 0xea, 0xe6];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, x) => {
  const t = clamp((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const smin = (a, b, k) => {
  const h = clamp(0.5 + (0.5 * (b - a)) / k);
  return mix(b, a, h) - k * h * (1 - h);
};
const sdCircle = (x, y, cx, cy, r) => Math.hypot(x - cx, y - cy) - r;
const sdEllipse = (x, y, cx, cy, rx, ry) => {
  // cheap approximation, good enough for a flat puddle
  const dx = (x - cx) / rx, dy = (y - cy) / ry;
  const k = Math.hypot(dx, dy);
  return ((k - 1) * Math.min(rx, ry) * (1 + k)) / 2;
};
const sdCapsule = (x, y, ax, ay, bx, by, r) => {
  const pax = x - ax, pay = y - ay, bax = bx - ax, bay = by - ay;
  const h = clamp((pax * bax + pay * bay) / (bax * bax + bay * bay || 1e-6));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
};
const sdBox = (x, y, cx, cy, hx, hy, r) => {
  const qx = Math.abs(x - cx) - hx + r, qy = Math.abs(y - cy) - hy + r;
  return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - r;
};

// canopy blobs: [dx, dy, r] relative to crown centre
const CANOPY = [
  [0, 0.16, 0.17], [-0.2, 0.06, 0.15], [0.21, 0.07, 0.15], [-0.32, -0.08, 0.11],
  [0.33, -0.07, 0.11], [-0.1, -0.06, 0.13], [0.12, -0.05, 0.13], [0.0, 0.3, 0.1],
];

function scene(t) {
  // returns a function (u,v) -> signed distance, in world units (floor at v=0, up is +v)
  const grow = smooth(0.12, 0.36, t);
  const crown = smooth(0.3, 0.56, t);
  const fold = smooth(0.56, 0.84, t);
  const ripple = 0.012 * Math.sin(t * Math.PI * 2 * 16) * (1 - grow);
  const puddleRx = mix(0.2 + ripple, 0.3, grow) + 0.22 * fold;
  const puddleRy = mix(0.032, 0.04, grow) - 0.012 * fold;
  const trunkH = 0.66 * grow;
  const trunkR = mix(0.028, 0.05, grow);
  const cx = 0, cy = 0.76;
  const blobs = CANOPY.map(([dx, dy, r], i) => {
    const local = smooth(0.3 + i * 0.022, 0.5 + i * 0.022, t);
    // during the fold, leaves melt down toward the body
    return [mix(cx + dx * local, dx * 0.5, fold), mix(cy + dy * local, 0.31 + dy * 0.2, fold), r * local * (1 - fold * 0.65)];
  });
  const k = mix(0.07, 0.12, fold);
  const tree = (u, v) => {
    let d = sdEllipse(u, v, 0, 0.0, puddleRx, puddleRy);
    if (trunkH > 0.001) d = smin(d, sdCapsule(u, v, 0, 0, 0, trunkH, trunkR - v * 0.025), 0.06);
    if (crown > 0) {
      for (const [bx, by, br] of blobs) {
        if (br <= 0.001) continue;
        d = smin(d, sdCircle(u, v, bx, by, br), k);
        d = smin(d, sdCapsule(u, v, 0, trunkH * 0.82, bx, by, 0.018 * crown), 0.04);
      }
    }
    return d;
  };
  const body = (u, v) => {
    let d = sdEllipse(u, v, 0, 0.0, 0.52, 0.026);
    d = smin(d, sdBox(u, v, 0, 0.25, 0.37, 0.22, 0.06), 0.035);
    d = smin(d, sdBox(u, v, -0.07, 0.51, 0.13, 0.07, 0.03), 0.03);
    d = smin(d, sdBox(u, v, -0.27, 0.48, 0.06, 0.025, 0.02), 0.02);
    return d;
  };
  if (fold <= 0) return tree;
  if (fold >= 1) return body;
  return (u, v) => mix(tree(u, v), body(u, v), fold) - 0.03 * Math.sin(fold * Math.PI);
}

function render({ W, H, floorY, t }) {
  const S = Math.min(W, H) * 0.5;
  const fy = floorY * H;
  const sd = scene(t);
  const lensR = 0.17 * smooth(0.82, 0.96, t);
  const lensCx = 0, lensCy = 0.25;
  const buf = Buffer.alloc(W * H * 3);
  // flat background
  for (let i = 0; i < W * H; i++) { buf[i * 3] = BG[0]; buf[i * 3 + 1] = BG[1]; buf[i * 3 + 2] = BG[2]; }
  const x0 = Math.max(0, Math.floor(W / 2 - 0.8 * S)), x1 = Math.min(W, Math.ceil(W / 2 + 0.8 * S));
  const y0 = Math.max(0, Math.floor(fy - 1.3 * S)), y1 = Math.min(H, Math.ceil(fy + 0.16 * S));
  const e = 1.5 / S;
  for (let py = y0; py < y1; py++) {
    const v = (fy - py) / S;
    for (let px = x0; px < x1; px++) {
      const u = (px - W / 2) / S;
      const o = (py * W + px) * 3;
      let r = BG[0], g = BG[1], b = BG[2];
      // soft contact shadow on the floor
      const sh = Math.exp(-((u / 0.42) ** 2) - ((v + 0.005) / 0.05) ** 2) * 0.16;
      r *= 1 - sh; g *= 1 - sh; b *= 1 - sh;
      const d = sd(u, v);
      const cov = clamp(0.5 - d * S);
      if (cov > 0) {
        const gx = sd(u + e, v) - sd(u - e, v), gy = sd(u, v + e) - sd(u, v - e);
        const gl = Math.hypot(gx, gy) || 1;
        const depth = clamp(-d / 0.05);
        let nx = (gx / gl) * (1 - depth), ny = (gy / gl) * (1 - depth), nz = Math.sqrt(clamp(1 - nx * nx - ny * ny));
        // studio lighting: big overhead softbox + floor bounce
        const spec = Math.pow(clamp(nx * 0.0 + ny * 0.75 + nz * 0.66), 18) * 0.85;
        const rim = Math.pow(clamp(-ny * 0.9 + nz * 0.1), 6) * 0.22;
        const side = Math.pow(clamp(nx * 0.8 + ny * 0.3 + nz * 0.5), 30) * 0.4;
        let c = 13 + 235 * (spec + side) + 150 * rim;
        // green sheen on the canopy
        let cr = c, cg = c, cb = c;
        const leaf = smooth(0.3, 0.5, t) * (1 - smooth(0.56, 0.72, t)) * smooth(0.45, 0.7, v);
        cg += 9 * leaf; cr -= 2 * leaf; cb += 3 * leaf;
        // lens: concentric rings that set into a barrel
        if (lensR > 0.002) {
          const ld = Math.hypot(u - lensCx, v - lensCy) / lensR;
          if (ld < 1) {
            const ring = ld > 0.9 ? 40 : ld > 0.78 ? 18 : ld > 0.62 ? 30 : ld > 0.5 ? 8 : 4;
            const glint = Math.exp(-(((u - lensCx + 0.04) / 0.03) ** 2) - (((v - lensCy - 0.045) / 0.02) ** 2)) * 200;
            const tint = ld < 0.5 ? 6 : 0;
            cr = ring + glint; cg = ring + glint + tint * 0.4; cb = ring + glint + tint;
          }
        }
        r = mix(r, cr, cov); g = mix(g, cg, cov); b = mix(b, cb, cov);
      }
      buf[o] = clamp(r, 0, 255); buf[o + 1] = clamp(g, 0, 255); buf[o + 2] = clamp(b, 0, 255);
    }
  }
  return buf;
}

parentPort.on("message", (job) => {
  const buf = render(job);
  parentPort.postMessage({ i: job.i, buf }, [buf.buffer]);
});
