#!/usr/bin/env node
// Generates placeholder source media so the whole site can be built and tested before real assets exist:
//   source/hero/hero-16x9.mp4 + hero-9x16.mp4  (liquid blob -> tree -> camera, rendered in code)
//   source/work/*.jpg                           (neutral gray frames with labels at the right aspect)
// Real files are never overwritten unless you pass --force.
// Afterwards run: npm run build:hero && npm run build:work
import { Worker } from "node:worker_threads";
import { spawn } from "node:child_process";
import { existsSync, mkdirSync } from "node:fs";
import { cpus } from "node:os";
import path from "node:path";
import sharp from "sharp";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const force = process.argv.includes("--force");
const only = process.argv.find((a) => a.startsWith("--only="))?.split("=")[1];
const FPS = 24;
const SECONDS = 9;

async function renderVideo({ W, H, floorY, out }) {
  if (existsSync(out) && !force) return console.log(`skip ${path.relative(root, out)} (exists; --force to overwrite)`);
  const total = FPS * SECONDS;
  const ff = spawn("ffmpeg", ["-y", "-loglevel", "error", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", `${W}x${H}`, "-r", String(FPS), "-i", "-",
    "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-pix_fmt", "yuv420p", out], { stdio: ["pipe", "inherit", "inherit"] });
  const n = Math.max(1, cpus().length);
  const workers = Array.from({ length: n }, () => new Worker(new URL("./placeholder-hero-worker.mjs", import.meta.url)));
  const done = new Map();
  let next = 0, written = 0;
  await new Promise((resolve, reject) => {
    const feed = (w) => {
      if (next >= total) return;
      const i = next++;
      w.postMessage({ i, W, H, floorY, t: i / (total - 1) });
    };
    for (const w of workers) {
      w.on("message", ({ i, buf }) => {
        done.set(i, Buffer.from(buf));
        while (done.has(written)) {
          ff.stdin.write(done.get(written));
          done.delete(written);
          written++;
          if (written % 24 === 0) process.stdout.write(`\r${path.basename(out)} ${written}/${total}`);
        }
        if (written === total) { ff.stdin.end(); resolve(); } else feed(w);
      });
      w.on("error", reject);
      feed(w);
    }
  });
  await Promise.all(workers.map((w) => w.terminate()));
  await new Promise((r) => ff.on("close", r));
  console.log(`\nwrote ${path.relative(root, out)}`);
}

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

mkdirSync(path.join(root, "source/hero"), { recursive: true });
if (!only || only === "work") await renderWork();
if (!only || only === "hero") {
  await renderVideo({ W: 1920, H: 1080, floorY: 0.74, out: path.join(root, "source/hero/hero-16x9.mp4") });
  await renderVideo({ W: 1080, H: 1920, floorY: 0.78, out: path.join(root, "source/hero/hero-9x16.mp4") });
}
