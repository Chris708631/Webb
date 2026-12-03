#!/usr/bin/env node
// Hero asset pipeline. Input: source/hero/hero-16x9.mp4 (required), source/hero/hero-9x16.mp4 (optional).
// Output: public/hero/** and the hero block in src/config.ts.
//
//   1. samples the background colour from the corners of 10 frames and writes it to config
//   2. exports desktop (1600w) and mobile (900w) WebP frame sequences (AVIF too with HERO_AVIF=1)
//      - no 9:16 file? the mobile set is cropped from the centre of the 16:9 file
//   3. exports poster + end frames and a back-and-forth idle loop from the first second
//   4. exports autoplay MP4 (H.264, CRF 22, faststart) and WebM (VP9)
//   5. prints a size / frame-count report
//
// Env overrides: HERO_FRAMES_DESKTOP (180), HERO_FRAMES_MOBILE (120), HERO_IDLE_FPS (24), HERO_AVIF (0)
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir, cpus } from "node:os";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(root, "source/hero");
const OUT = path.join(root, "public/hero");
const CONFIG = path.join(root, "src/config.ts");
const src16 = path.join(SRC, "hero-16x9.mp4");
const src916 = path.join(SRC, "hero-9x16.mp4");
const N_DESK = +(process.env.HERO_FRAMES_DESKTOP || 180);
const N_MOB = +(process.env.HERO_FRAMES_MOBILE || 120);
const IDLE_FPS = +(process.env.HERO_IDLE_FPS || 24);
const AVIF = process.env.HERO_AVIF === "1";
const WEBP_Q = 80;

if (!existsSync(src16)) {
  console.error(`Missing ${path.relative(root, src16)}. Drop your 16:9 hero video there (or run npm run placeholders).`);
  process.exit(1);
}

const ff = (args) => execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", ...args], { stdio: ["ignore", "inherit", "inherit"] });
const probe = (file) => {
  const out = execFileSync("ffprobe", ["-v", "error", "-select_streams", "v:0", "-show_entries", "stream=width,height:format=duration", "-of", "json", file]).toString();
  const j = JSON.parse(out);
  return { w: j.streams[0].width, h: j.streams[0].height, duration: +j.format.duration };
};
const tmp = path.join(tmpdir(), `mtm-hero-${process.pid}`);
mkdirSync(tmp, { recursive: true });
const kb = (f) => statSync(f).size / 1024;

async function pool(items, fn, n = cpus().length) {
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => { while (i < items.length) { const k = i++; await fn(items[k], k); } }));
}

// ---------- 1. background colour ----------
async function sampleBackground(file, info) {
  const dir = path.join(tmp, "bg");
  mkdirSync(dir, { recursive: true });
  const samples = [];
  for (let k = 0; k < 10; k++) {
    const t = ((k + 0.5) / 10) * info.duration;
    const f = path.join(dir, `${k}.png`);
    ff(["-ss", t.toFixed(3), "-i", file, "-frames:v", "1", "-vf", "scale=480:-2", f]);
    const { data, info: m } = await sharp(f).removeAlpha().raw().toBuffer({ resolveWithObject: true });
    const P = 12, inset = 4;
    for (const [cx, cy] of [[inset, inset], [m.width - P - inset, inset], [inset, m.height - P - inset], [m.width - P - inset, m.height - P - inset]]) {
      for (let y = cy; y < cy + P; y++) for (let x = cx; x < cx + P; x++) {
        const o = (y * m.width + x) * 3;
        samples.push([data[o], data[o + 1], data[o + 2]]);
      }
    }
  }
  const avg = [0, 1, 2].map((c) => Math.round(samples.reduce((s, p) => s + p[c], 0) / samples.length));
  const spread = Math.max(...[0, 1, 2].map((c) => Math.max(...samples.map((p) => Math.abs(p[c] - avg[c])))));
  if (spread > 10) console.warn(`  ! corner colours vary by up to ${spread}/255 — the studio background is not flat; the CSS mask will hide edges but check the footage.`);
  return "#" + avg.map((v) => v.toString(16).padStart(2, "0")).join("").toUpperCase();
}

// ---------- 2. frame sequences ----------
async function exportSequence({ name, file, info, crop, width, count }) {
  const raw = path.join(tmp, name);
  rmSync(raw, { recursive: true, force: true });
  mkdirSync(raw, { recursive: true });
  const fps = count / info.duration;
  const vf = [crop, `fps=${fps.toFixed(6)}`, `scale=${width}:-2:flags=lanczos`].filter(Boolean).join(",");
  ff(["-i", file, "-vf", vf, "-frames:v", String(count), path.join(raw, "%04d.png")]);
  const pngs = readdirSync(raw).filter((f) => f.endsWith(".png")).sort();
  const dest = path.join(OUT, name);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  await pool(pngs, async (f, i) => {
    const base = String(i).padStart(4, "0");
    const img = sharp(path.join(raw, f));
    await img.clone().webp({ quality: WEBP_Q, effort: 5, smartSubsample: true }).toFile(path.join(dest, `${base}.webp`));
    if (AVIF) await img.clone().avif({ quality: 55, effort: 4 }).toFile(path.join(dest, `${base}.avif`));
  });
  const meta = await sharp(path.join(raw, pngs[0])).metadata();
  // ---------- 3. poster / end ----------
  await sharp(path.join(raw, pngs[0])).webp({ quality: 86 }).toFile(path.join(OUT, `${name}-poster.webp`));
  await sharp(path.join(raw, pngs.at(-1))).webp({ quality: 86 }).toFile(path.join(OUT, `${name}-end.webp`));
  return { frames: pngs.length, width: meta.width, height: meta.height };
}

async function exportIdle({ name, file, crop, width }) {
  const raw = path.join(tmp, `${name}-idle`);
  rmSync(raw, { recursive: true, force: true });
  mkdirSync(raw, { recursive: true });
  const vf = [crop, `fps=${IDLE_FPS}`, `scale=${width}:-2:flags=lanczos`].filter(Boolean).join(",");
  ff(["-t", "1", "-i", file, "-vf", vf, path.join(raw, "%04d.png")]);
  const pngs = readdirSync(raw).filter((f) => f.endsWith(".png")).sort();
  const dest = path.join(OUT, `${name}-idle`);
  rmSync(dest, { recursive: true, force: true });
  mkdirSync(dest, { recursive: true });
  await pool(pngs, (f, i) => sharp(path.join(raw, f)).webp({ quality: WEBP_Q }).toFile(path.join(dest, `${String(i).padStart(4, "0")}.webp`)));
  // back-and-forth loop as a video, too (useful for social / fallback)
  ff(["-t", "1", "-i", file, "-filter_complex", `[0:v]${crop ? crop + "," : ""}scale=${width}:-2,split[a][b];[b]reverse[r];[a][r]concat=n=2:v=1,format=yuv420p[v]`,
    "-map", "[v]", "-an", "-c:v", "libx264", "-crf", "22", "-movflags", "+faststart", path.join(OUT, `${name}-idle.mp4`)]);
  return pngs.length;
}

// ---------- 4. autoplay video ----------
function exportVideo({ name, file, crop, width }) {
  const vf = [crop, `scale=${width}:-2:flags=lanczos`, "format=yuv420p"].filter(Boolean).join(",");
  ff(["-i", file, "-vf", vf, "-an", "-c:v", "libx264", "-preset", "slow", "-crf", "22", "-profile:v", "high", "-movflags", "+faststart", path.join(OUT, `${name}.mp4`)]);
  ff(["-i", file, "-vf", vf, "-an", "-c:v", "libvpx-vp9", "-crf", "34", "-b:v", "0", "-row-mt", "1", "-deadline", "good", "-cpu-used", "2", path.join(OUT, `${name}.webm`)]);
}

// ---------- config ----------
function writeConfig(patch) {
  const src = readFileSync(CONFIG, "utf8");
  const re = /(@hero-start\s*\*\/\s*hero:\s*)(\{[\s\S]*?\n  \})(,\s*\/\*\* @hero-end \*\/)/;
  const m = src.match(re);
  if (!m) throw new Error("Could not find the @hero-start/@hero-end block in src/config.ts");
  const prev = JSON.parse(m[2]);
  const keep = (set) => ({ puddle: prev[set]?.puddle ?? { x: 0.5, y: 0.75, w: 0.12 }, lens: prev[set]?.lens ?? { x: 0.5, y: 0.6 } });
  const next = {
    mode: prev.mode ?? "scrub",
    ...patch,
    desktop: { ...patch.desktop, ...keep("desktop") },
    mobile: { ...patch.mobile, ...keep("mobile") },
  };
  const body = JSON.stringify(next, null, 2).split("\n").map((l, i) => (i === 0 ? l : "  " + l)).join("\n");
  writeFileSync(CONFIG, src.replace(re, `$1${body}$3`));
}

// ---------- run ----------
const t0 = Date.now();
mkdirSync(OUT, { recursive: true });
const i16 = probe(src16);
const has916 = existsSync(src916);
const i916 = has916 ? probe(src916) : null;
const mobileFile = has916 ? src916 : src16;
const mobileInfo = has916 ? i916 : i16;
const mobileCrop = has916 ? null : "crop=trunc(ih*9/16/2)*2:ih";
console.log(`16:9  ${i16.w}x${i16.h}  ${i16.duration.toFixed(2)}s`);
console.log(has916 ? `9:16  ${i916.w}x${i916.h}  ${i916.duration.toFixed(2)}s` : "9:16  (none — cropping mobile from the centre of the 16:9 file)");
if (!has916 && i16.h < 1600) console.warn(`  ! 16:9 source is only ${i16.h}px tall; the mobile crop will be upscaled. Export at 4K for a sharp mobile set.`);

console.log("1/5 sampling background…");
const background = await sampleBackground(src16, i16);
console.log(`    ${background}`);
console.log("2/5 exporting frame sequences…");
const desktop = await exportSequence({ name: "desktop", file: src16, info: i16, width: 1600, count: N_DESK });
const mobile = await exportSequence({ name: "mobile", file: mobileFile, info: mobileInfo, crop: mobileCrop, width: 900, count: N_MOB });
console.log("3/5 idle loops…");
const idleFrames = Math.min(
  await exportIdle({ name: "desktop", file: src16, width: 1600 }),
  await exportIdle({ name: "mobile", file: mobileFile, crop: mobileCrop, width: 900 }),
);
console.log("4/5 autoplay video…");
exportVideo({ name: "hero", file: src16, width: Math.min(1920, i16.w) });
exportVideo({ name: "hero-mobile", file: mobileFile, crop: mobileCrop, width: 1080 });

const version = Date.now().toString(36);
writeConfig({
  background,
  desktop: { ...desktop, path: "/hero/desktop", ext: "webp", avif: AVIF },
  mobile: { ...mobile, path: "/hero/mobile", ext: "webp", avif: AVIF },
  idle: { frames: idleFrames, fps: IDLE_FPS },
  poster: { desktop: "/hero/desktop-poster.webp", mobile: "/hero/mobile-poster.webp" },
  end: { desktop: "/hero/desktop-end.webp", mobile: "/hero/mobile-end.webp" },
  video: { desktop: { mp4: "/hero/hero.mp4", webm: "/hero/hero.webm" }, mobile: { mp4: "/hero/hero-mobile.mp4", webm: "/hero/hero-mobile.webm" } },
  version,
});
rmSync(tmp, { recursive: true, force: true });

// ---------- 5. report ----------
console.log("5/5 report");
const dirSize = (d, ext) => readdirSync(d).filter((f) => f.endsWith(ext)).reduce((s, f) => s + kb(path.join(d, f)), 0);
const rows = [];
for (const set of ["desktop", "mobile"]) {
  const d = path.join(OUT, set);
  const info = set === "desktop" ? desktop : mobile;
  const w = dirSize(d, ".webp");
  rows.push([`${set} frames`, `${info.frames} × ${info.width}x${info.height}`, `${(w / 1024).toFixed(2)} MB webp (avg ${(w / info.frames).toFixed(0)} KB)` + (AVIF ? `, ${(dirSize(d, ".avif") / 1024).toFixed(2)} MB avif` : "")]);
  rows.push([`${set} first pass`, `${Math.ceil(info.frames / 6)} frames`, `~${((w / info.frames) * Math.ceil(info.frames / 6) / 1024).toFixed(2)} MB`]);
  rows.push([`${set} idle`, `${idleFrames} @ ${IDLE_FPS}fps`, `${(dirSize(path.join(OUT, `${set}-idle`), ".webp")).toFixed(0)} KB`]);
}
for (const f of ["desktop-poster.webp", "desktop-end.webp", "mobile-poster.webp", "mobile-end.webp", "desktop-idle.mp4", "mobile-idle.mp4", "hero.mp4", "hero.webm", "hero-mobile.mp4", "hero-mobile.webm"]) {
  rows.push([f, "", `${kb(path.join(OUT, f)).toFixed(0)} KB`]);
}
rows.push(["background", background, "written to src/config.ts"]);
const w0 = Math.max(...rows.map((r) => r[0].length)), w1 = Math.max(...rows.map((r) => r[1].length));
for (const r of rows) console.log(`  ${r[0].padEnd(w0)}  ${r[1].padEnd(w1)}  ${r[2]}`);
console.log(`done in ${((Date.now() - t0) / 1000).toFixed(1)}s. Check puddle/lens positions in src/config.ts against the new poster/end frames.`);
