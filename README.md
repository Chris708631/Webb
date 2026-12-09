# Money Trees Media — website

Portfolio and booking site for a photo & video studio in Greensboro, Durham and the Triangle.
Next.js (App Router) + TypeScript + Tailwind v4, GSAP (ScrollTrigger, SplitText), Lenis, OGL, sharp. Builds to static files in `out/`, hosted on Cloudflare (`npm run deploy`, settings in `wrangler.jsonc`).

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
```

## Where things live

| What | Where |
| --- | --- |
| **All copy, links, prices, services, work, testimonials, FAQ** | `src/config.ts` (search for `TODO`) |
| Hero asset data: version, sizes, background, lens (written by the pipeline) | `src/config.ts`, between `@hero-start` / `@hero-end` |
| Easing + durations (one file) | `src/lib/motion.ts` |
| Hero scroll choreography (phase ranges) | `PHASES` in `src/components/Hero.tsx` |
| Brand colours (bone / ink / green) | `config.colors` in `src/config.ts` |
| Type, grid, buttons, hero emerge keyframes | `src/app/globals.css` (`:root` + `.t-*` classes) |
| Loader + emerge trigger (runs before hydration) | `src/lib/introScript.ts` |
| Fonts (self-hosted, no network at build) | `src/app/fonts.ts` — Archivo (wdth 125 / wght 800) + Instrument Serif Italic |

The brand name, wordmark and domain are only ever read from `config` — rebranding is a config change.
Every Book button uses `config.bookingUrl` (per-service overrides in `services[].bookingUrl`) and opens in a new tab.

## Swapping in real assets

### Hero (camera still + optional emerge clip)
1. Drop `camera-16x9.(png|jpg|tif|webp)` (required; ideally 3840×2160, camera on a near-black ground) and optionally `camera-9x16.*` into `source/hero/`. Optional: `hero.mp4` (+ `hero-9x16.mp4`), a short "emerge" clip played once on load that holds on its last frame.
2. `npm run build:hero` (`ffmpeg` is only needed when there is a clip). It:
   - writes everything to a new versioned folder `public/hero/<version>/` (so a new build always changes the asset URLs and never fights a cached old file) and deletes the previous version folders,
   - exports desktop 1280/1920/2560w and mobile 720/1080w in AVIF + WebP (never upscaled; mobile is centre-cropped from the 16:9 still if there is no 9:16), an inlined blur placeholder, and the optional clip as MP4/WebM,
   - samples the hero background from the still's corners into `hero.background` (the hero, loader and theme colour use it; `--bone` always comes from `config.colors` and is never touched),
   - rewrites the block between `@hero-start` / `@hero-end` in `src/config.ts` and prints a size report.
3. Set `hero.desktop.lens` / `hero.mobile.lens` (0–1, the lens centre in each still). The iris closes onto it and the light pool is centred on it. The script keeps these when it rewrites the block and prints a loud warning to check them.

### Portfolio + service media
1. Drop photos (`.jpg/.png/.webp/.tif`) and videos (`.mp4/.mov`) into `source/work/`.
2. `npm run build:work` → responsive AVIF + WebP (480–2400w, never upscaled), blurred placeholders, muted MP4 loops (max 1080w, 15s) with posters, and `src/data/media.json`.
3. Reference files by name (no extension) in `config.work[].media` and `config.services[].media`. Videos play muted on hover in the reel.

### Placeholders
`npm run placeholders` regenerates the code-rendered hero stills (`source/hero/camera-16x9.png` and `camera-9x16.png`: a graphite camera on ink with a soft rim light) and the gray labelled work frames; run `npm run build:hero` afterwards. `--only=hero|work` limits it, and it never overwrites existing files unless you pass `--force`. Raw `source/` media is git-ignored; processed output in `public/` is committed so the host can serve it.

## Motion & performance notes
- Landing: a 200vh pin. The loader (ink, bone counter + hairline, never longer than 1.8 s, skipped on repeat visits in the session) and the camera emerging from black are an inline script + CSS keyframes, so they never wait for React to hydrate. On scroll the headline exits, a graphite iris (bone seams and rim) closes on the lens and opens with a flash onto the dark portfolio panel. "Skip intro" jumps straight there and focuses it.
- Lenis runs from GSAP's ticker (one clock). Touch devices keep native scrolling.
- Pinned sections use CSS `position: sticky` + ScrollTrigger progress. Reel and services pin only on desktop (fine pointer, ≥768 / ≥900px); on mobile the reel is a native snap row and services a stacked list. Pinned scroll is ~37% of the page at 1440×900 and ~9% at 390×844.
- No scroll listeners in the header: solid/dark/current-section/progress all come from ScrollTriggers (no `elementFromPoint`, no forced layout).
- WebGL (reel ripple, services liquid dissolve, CTA metaballs) is created lazily, draws only while on screen, is fully freed on unmount (`disposeGl`), and caches textures. The CTA title is drawn into the GL composite so every glyph keeps ≥4.5:1 over the blob without blend modes.
- `prefers-reduced-motion`: no loader, no pin, no smooth scroll, no WebGL, no custom cursor, static hero; "View the work" and anchors still move focus.
- Lighthouse (mobile, production build, placeholder assets): Performance 98, Accessibility 100, Best Practices 100, SEO 100; LCP 0.8 s, TBT 150 ms, CLS 0.
