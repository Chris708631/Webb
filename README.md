# Money Trees Media — website

Portfolio and booking site for a photo & video studio in Greensboro, Durham and the Triangle.
Next.js (App Router) + TypeScript + Tailwind v4, GSAP (ScrollTrigger, SplitText), Lenis, OGL, sharp. Deploys to Vercel as a static page.

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
```

## Where things live

| What | Where |
| --- | --- |
| **All copy, links, prices, services, work, testimonials, FAQ** | `src/config.ts` (search for `TODO`) |
| Hero frame data (written by the pipeline) | `src/config.ts`, between `@hero-start` / `@hero-end` |
| Easing + durations (one file) | `src/lib/motion.ts` |
| Hero scroll choreography (phase ranges) | `PHASES` in `src/components/Hero.tsx` |
| Colours, type, grid, buttons | `src/app/globals.css` (`:root` + `.t-*` classes) |
| Fonts (self-hosted, no network at build) | `src/app/fonts.ts` — Archivo (wdth 125 / wght 800) + Instrument Serif Italic |

The brand name, wordmark and domain are only ever read from `config` — rebranding is a config change.
Every Book button uses `config.bookingUrl` (per-service overrides in `services[].bookingUrl`) and opens in a new tab.

## Swapping in real assets

### Hero video
1. Drop `hero-16x9.mp4` (required, ideally 4K) and optionally `hero-9x16.mp4` into `source/hero/`.
2. `npm run build:hero` (needs `ffmpeg`). It:
   - samples the background colour from the corners of 10 frames and writes it to config (the whole page uses it),
   - exports desktop (1600w, 180 frames) and mobile (900w, 120 frames) WebP sequences — mobile is centre-cropped from the 16:9 file if there is no 9:16,
   - exports poster/end frames, a back-and-forth idle loop (frames + MP4), autoplay MP4 (H.264 CRF 22, faststart) and WebM,
   - prints a size/frame-count report.
   Env: `HERO_FRAMES_DESKTOP`, `HERO_FRAMES_MOBILE`, `HERO_IDLE_FPS`, `HERO_AVIF=1` (adds AVIF frames, used when the browser supports them).
3. Open `public/hero/desktop-poster.webp` and `desktop-end.webp` (and the mobile ones) and set, in config:
   - `puddle.x / y` — puddle centre in the first frame (0–1), `puddle.w` — puddle width as a fraction of frame width (the loader droplet lands here),
   - `lens.x / y` — lens centre in the last frame (the shutter iris closes onto it).
   The script keeps these and `mode` when it rewrites the block.
4. `hero.mode`: `"scrub"` (scroll drives the sequence) or `"autoplay"` (plays once on load, holds on the camera, shutter stays on scroll).

### Portfolio + service media
1. Drop photos (`.jpg/.png/.webp/.tif`) and videos (`.mp4/.mov`) into `source/work/`.
2. `npm run build:work` → responsive AVIF + WebP (480–2400w, never upscaled), blurred placeholders, muted MP4 loops (max 1080w, 15s) with posters, and `src/data/media.json`.
3. Reference files by name (no extension) in `config.work[].media` and `config.services[].media`. Videos play muted on hover in the reel.

### Placeholders
`npm run placeholders` regenerates the code-rendered hero (a liquid blob that grows into a tree and folds into a camera) and the gray labelled frames. It never overwrites existing files unless you pass `--force`. Raw `source/` media is git-ignored; processed output in `public/` is committed so Vercel can serve it.

## Motion & performance notes
- Lenis runs from GSAP's ticker (one clock). Touch devices keep native scrolling for iOS reliability.
- Pinned sections use CSS `position: sticky` + ScrollTrigger progress — no pin-spacer reflow on mobile.
- Hero frames load in two passes (every 6th frame first, then the gaps), each `img.decode()`d before use; the canvas draws only in the ticker and only when the frame changes; DPR capped at 2; the index is lightly lerped.
- WebGL (reel ripple, services liquid dissolve, CTA metaballs) is created only near the viewport, paused off-screen, capped at 2× DPR; the metaballs render at 0.5–0.6× resolution.
- `prefers-reduced-motion`: no smooth scroll, no scrub/pin, no WebGL, final camera frame shown, simple fades only.
- Lighthouse (mobile, production build, placeholder assets): Performance 93, Accessibility 100, Best Practices 100, SEO 100; LCP 0.8 s, CLS 0.
