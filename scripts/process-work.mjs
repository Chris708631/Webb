#!/usr/bin/env node
// Portfolio media pipeline. Input: source/work/* (images + videos). Output: public/work/** and src/data/media.json.
//   images -> responsive AVIF + WebP (480..2400w, never upscaled) + tiny blurred placeholder
//   videos -> muted H.264 MP4 loop (max 1080w, CRF 26, faststart, max 15s) + WebP poster + placeholder
// Reference media in src/config.ts by file name without extension.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir, cpus } from "node:os";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const SRC = path.join(root, "source/work");
const OUT = path.join(root, "public/work");
const MANIFEST = path.join(root, "src/data/media.json");
const WIDTHS = [480, 800, 1200, 1800, 2400];
const IMG = /\.(jpe?g|png|webp|tiff?|avif|heic)$/i;
const VID = /\.(mp4|mov|m4v|webm)$/i;

mkdirSync(OUT, { recursive: true });
mkdirSync(path.dirname(MANIFEST), { recursive: true });
const files = existsSync(SRC) ? readdirSync(SRC).filter((f) => IMG.test(f) || VID.test(f)).sort() : [];
if (!files.length) { console.error("No media in source/work/. Run npm run placeholders or add files."); process.exit(1); }

const slug = (f) => path.parse(f).name.toLowerCase().replace(/[^a-z0-9-]+/g, "-");
const kb = (f) => statSync(f).size / 1024;
const blur = async (input) => "data:image/webp;base64," + (await sharp(input).resize(16).webp({ quality: 40 }).toBuffer()).toString("base64");

async function image(file) {
  const name = slug(file);
  const input = path.join(SRC, file);
  const base = sharp(input).rotate(); // respect EXIF orientation
  const meta = await base.metadata();
  const w0 = meta.autoOrient?.width ?? meta.width, h0 = meta.autoOrient?.height ?? meta.height;
  const widths = WIDTHS.filter((w) => w < w0);
  if (!widths.length || widths.at(-1) < Math.min(w0, 2400) * 0.9) widths.push(Math.min(w0, 2400));
  const dir = path.join(OUT, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const avif = [], webp = [];
  let bytes = 0;
  for (const w of widths) {
    const r = base.clone().resize({ width: w, withoutEnlargement: true });
    const a = path.join(dir, `${w}.avif`), b = path.join(dir, `${w}.webp`);
    await r.clone().avif({ quality: 52, effort: 4 }).toFile(a);
    await r.clone().webp({ quality: 78, effort: 5 }).toFile(b);
    avif.push({ w, src: `/work/${name}/${w}.avif` });
    webp.push({ w, src: `/work/${name}/${w}.webp` });
    bytes += kb(a) + kb(b);
  }
  return { name, entry: { type: "image", width: w0, height: h0, avif, webp, blur: await blur(await base.clone().toBuffer()) }, report: `${widths.length} sizes, ${bytes.toFixed(0)} KB` };
}

async function video(file) {
  const name = slug(file);
  const input = path.join(SRC, file);
  const dir = path.join(OUT, name);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const mp4 = path.join(dir, "loop.mp4");
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", input, "-t", "15", "-an",
    "-vf", "scale='min(1080,iw)':-2:flags=lanczos,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "26",
    "-profile:v", "high", "-movflags", "+faststart", mp4]);
  const tmpPng = path.join(tmpdir(), `mtm-${name}.png`);
  execFileSync("ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-i", mp4, "-frames:v", "1", tmpPng]);
  const meta = await sharp(tmpPng).metadata();
  await sharp(tmpPng).webp({ quality: 80 }).toFile(path.join(dir, "poster.webp"));
  const entry = { type: "video", width: meta.width, height: meta.height, src: `/work/${name}/loop.mp4`, poster: `/work/${name}/poster.webp`, blur: await blur(tmpPng) };
  rmSync(tmpPng, { force: true });
  return { name, entry, report: `mp4 ${kb(mp4).toFixed(0)} KB` };
}

const manifest = {};
const report = [];
let i = 0;
await Promise.all(Array.from({ length: Math.min(4, cpus().length) }, async () => {
  while (i < files.length) {
    const f = files[i++];
    const { name, entry, report: r } = IMG.test(f) ? await image(f) : await video(f);
    manifest[name] = entry;
    report.push([name, `${entry.type} ${entry.width}x${entry.height}`, r]);
  }
}));
const sorted = Object.fromEntries(Object.entries(manifest).sort(([a], [b]) => a.localeCompare(b)));
writeFileSync(MANIFEST, JSON.stringify(sorted, null, 2) + "\n");
report.sort((a, b) => a[0].localeCompare(b[0]));
const w0 = Math.max(...report.map((r) => r[0].length)), w1 = Math.max(...report.map((r) => r[1].length));
for (const r of report) console.log(`  ${r[0].padEnd(w0)}  ${r[1].padEnd(w1)}  ${r[2]}`);
console.log(`wrote ${Object.keys(sorted).length} entries to src/data/media.json`);
