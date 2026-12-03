#!/usr/bin/env node
// Hero asset pipeline: one camera still (+ an optional "emerge" clip) -> public/hero/<version>/ and the hero block in src/config.ts.
//
// Input (source/hero/):
//   camera-16x9.(png|jpg|jpeg|tif|tiff|webp)   required. Desktop still.
//   camera-9x16.(same)                         optional. Mobile still; centre-cropped from the 16:9 one if missing.
//   hero.mp4                                   optional. Emerge clip, played once on load (poster = the still), holds its last frame.
//   hero-9x16.mp4                              optional. Mobile emerge clip; centre-cropped from hero.mp4 if missing.
//
// Output (public/hero/<version>/, a fresh folder per build so URLs never go stale under the immutable cache header):
//   desktop-{1280,1920,2560}.{avif,webp}, mobile-{720,1080}.{avif,webp} (never upscaled),
//   a tiny blurred placeholder (inlined in config), optional emerge-{desktop,mobile}.{mp4,webm}.
// Older version folders are deleted. The hero block in src/config.ts is rewritten; hand-set `lens` values are kept.
// The site palette (--bone etc.) lives in config.colors and is NEVER derived from the hero.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(root, "source/hero");
const OUT_ROOT = path.join(root, "public/hero");
const CONFIG = path.join(root, "src/config.ts");
const EXT = ["png", "jpg", "jpeg", "tif", "tiff", "webp"];
const DESKTOP_W = [1280, 1920, 2560];
const MOBILE_W = [720, 1080];

const find = (base) => EXT.map((e) => path.join(SRC, `${base}.${e}`)).find(existsSync) ?? null;
const still16 = find("camera-16x9");
const still916 = find("camera-9x16");
const clip16 = existsSync(path.join(SRC, "hero.mp4")) ? path.join(SRC, "hero.mp4") : null;
const clip916 = existsSync(path.join(SRC, "hero-9x16.mp4")) ? path.join(SRC, "hero-9x16.mp4") : null;

if (!still16) {
  console.error(`Missing source/hero/camera-16x9.(${EXT.join("|")}). Drop your desktop still there (or run: npm run placeholders -- --only=hero).`);
  process.exit(1);
}

const kb = (f) => statSync(f).size / 1024;
const rel = (f) => path.relative(root, f);
const version = Date.now().toString(36);
const OUT = path.join(OUT_ROOT, version);
const url = (f) => `/hero/${version}/${f}`;
mkdirSync(OUT, { recursive: true });
const report = [];

// ---------- background: hero section only, sampled from the still's corners ----------
async function sampleBackground(file) {
  const { data, info } = await sharp(file).resize(480).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  const P = 12, inset = 4, samples = [];
  for (const [cx, cy] of [[inset, inset], [info.width - P - inset, inset], [inset, info.height - P - inset], [info.width - P - inset, info.height - P - inset]]) {
    for (let y = cy; y < cy + P; y++) for (let x = cx; x < cx + P; x++) {
      const o = (y * info.width + x) * 3;
      samples.push([data[o], data[o + 1], data[o + 2]]);
    }
  }
  const avg = [0, 1, 2].map((c) => Math.round(samples.reduce((s, p) => s + p[c], 0) / samples.length));
  const spread = Math.max(...[0, 1, 2].map((c) => Math.max(...samples.map((p) => Math.abs(p[c] - avg[c])))));
  if (spread > 10) console.warn(`  ! corner colours vary by up to ${spread}/255: the still's background is not flat, so the edges may show against the hero background.`);
  const lum = (0.2126 * avg[0] + 0.7152 * avg[1] + 0.0722 * avg[2]) / 255;
  if (lum > 0.12) console.warn(`  ! the sampled background (${avg}) is not dark. The hero copy is bone-on-dark; check its contrast.`);
  return "#" + avg.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

// ---------- stills ----------
async function exportStill(name, file, widths, aspect) {
  let img = sharp(file).rotate();
  const meta = await img.metadata();
  let w0 = meta.autoOrient?.width ?? meta.width, h0 = meta.autoOrient?.height ?? meta.height;
  if (aspect && Math.abs(w0 / h0 - aspect) > 0.01) {
    // centre-crop to the wanted aspect (mobile from the 16:9 still)
    const cw = Math.min(w0, Math.round(h0 * aspect)), ch = Math.min(h0, Math.round(w0 / aspect));
    img = sharp(await img.toBuffer()).extract({ left: Math.round((w0 - cw) / 2), top: Math.round((h0 - ch) / 2), width: cw, height: ch });
    w0 = cw; h0 = ch;
    console.log(`  ${name}: centre-cropped ${cw}x${ch} from ${rel(file)}`);
  }
  const base = sharp(await img.png().toBuffer());
  let ws = widths.filter((w) => w <= w0);
  if (!ws.length) ws = [w0];
  if (ws.length < widths.length) console.warn(`  ! ${name} source is ${w0}px wide; skipped larger sizes (never upscaled). Export bigger for sharp retina screens.`);
  for (const w of ws) {
    const r = base.clone().resize({ width: w });
    const a = path.join(OUT, `${name}-${w}.avif`), b = path.join(OUT, `${name}-${w}.webp`);
    await r.clone().avif({ quality: 55, effort: 5 }).toFile(a);
    await r.clone().webp({ quality: 82, effort: 5 }).toFile(b);
    report.push([`${name}-${w}`, `${w}x${Math.round((w * h0) / w0)}`, `avif ${kb(a).toFixed(0)} KB, webp ${kb(b).toFixed(0)} KB`]);
  }
  const blur = "data:image/webp;base64," + (await base.clone().resize(24).webp({ quality: 40 }).toBuffer()).toString("base64");
  return { width: ws.at(-1), height: Math.round((ws.at(-1) * h0) / w0), widths: ws, path: url(name), blur };
}

// ---------- optional emerge clip ----------
function exportClip(name, file, crop, width) {
  const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
  const vf = [crop, `scale='min(${width},iw)':-2:flags=lanczos`, "format=yuv420p"].filter(Boolean).join(",");
  const mp4 = path.join(OUT, `${name}.mp4`), webm = path.join(OUT, `${name}.webm`);
  ff(["-i", file, "-vf", vf, "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "22", "-profile:v", "high", "-movflags", "+faststart", mp4]);
  ff(["-i", file, "-vf", vf, "-an", "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", webm]);
  report.push([name, "", `mp4 ${kb(mp4).toFixed(0)} KB, webm ${kb(webm).toFixed(0)} KB`]);
  return { mp4: url(`${name}.mp4`), webm: url(`${name}.webm`) };
}

// ---------- config ----------
function writeConfig(next) {
  const src = readFileSync(CONFIG, "utf8");
  const re = /(@hero-start\s*\*\/\s*hero:\s*)(\{[\s\S]*?\n  \})(,\s*\/\*\* @hero-end \*\/)/;
  const m = src.match(re);
  if (!m) throw new Error("Could not find the @hero-start/@hero-end block in src/config.ts");
  let prev = {};
  try { prev = JSON.parse(m[2]); } catch { /* first run after a format change */ }
  const lens = (set, fallback) => prev[set]?.lens ?? fallback;
  next.desktop.lens = lens("desktop", { x: 0.5, y: 0.5 });
  next.mobile.lens = lens("mobile", { x: 0.5, y: 0.6 });
  const body = JSON.stringify(next, null, 2).split("\n").map((l, i) => (i === 0 ? l : "  " + l)).join("\n");
  writeFileSync(CONFIG, src.replace(re, `$1${body}$3`));
  return next;
}

// ---------- run ----------
const t0 = Date.now();
console.log(`hero build ${version}`);
console.log(`  desktop still: ${rel(still16)}`);
console.log(`  mobile still:  ${still916 ? rel(still916) : "(none: centre-cropping from the 16:9 still)"}`);
const background = await sampleBackground(still16);
console.log(`  background:    ${background} (hero section only; the site palette is config.colors)`);
const desktop = await exportStill("desktop", still16, DESKTOP_W, 16 / 9);
const mobile = await exportStill("mobile", still916 ?? still16, MOBILE_W, 9 / 16);

let video = null;
if (clip16) {
  try { execFileSync("ffmpeg", ["-version"], { stdio: "ignore" }); } catch { console.error("hero.mp4 found but ffmpeg is not installed (brew install ffmpeg / apt install ffmpeg)."); process.exit(1); }
  console.log("  emerge clip:   encoding…");
  video = {
    desktop: exportClip("emerge-desktop", clip16, null, 1920),
    mobile: clip916 ? exportClip("emerge-mobile", clip916, null, 1080) : exportClip("emerge-mobile", clip16, "crop=trunc(ih*9/16/2)*2:ih", 1080),
  };
}

const { desktop: d, mobile: mo } = writeConfig({
  version,
  background,
  desktop: { width: desktop.width, height: desktop.height, widths: desktop.widths, path: desktop.path, blur: desktop.blur },
  mobile: { width: mobile.width, height: mobile.height, widths: mobile.widths, path: mobile.path, blur: mobile.blur },
  video,
});

// delete older version folders (and the pre-versioning frame-sequence layout)
for (const f of readdirSync(OUT_ROOT)) {
  if (f === version) continue;
  rmSync(path.join(OUT_ROOT, f), { recursive: true, force: true });
  console.log(`  removed public/hero/${f}`);
}

// ---------- report ----------
const total = readdirSync(OUT).reduce((s, f) => s + kb(path.join(OUT, f)), 0);
report.push(["total", "", `${total.toFixed(0)} KB in public/hero/${version}`]);
const w0 = Math.max(...report.map((r) => r[0].length)), w1 = Math.max(...report.map((r) => r[1].length));
for (const r of report) console.log(`  ${r[0].padEnd(w0)}  ${r[1].padEnd(w1)}  ${r[2]}`);
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s.`);
console.log("");
console.log("  !!! CHECK THE LENS POSITION !!!");
console.log(`  The iris closes onto hero.desktop.lens (${d.lens.x}, ${d.lens.y}) and hero.mobile.lens (${mo.lens.x}, ${mo.lens.y}) in src/config.ts,`);
console.log("  as fractions (0..1) of each still's width/height. They were kept from the previous build: if the source");
console.log(`  image changed, open public/hero/${version}/desktop-${desktop.widths[0]}.webp and mobile-${mobile.widths[0]}.webp and update them.`);
