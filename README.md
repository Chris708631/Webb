# Money Trees Media — website

Portfolio and booking site for a photo & video studio in Greensboro, Durham and the Triangle.
Next.js (App Router) + TypeScript + Tailwind v4, sharp. Builds to static files in `out/`, hosted on Cloudflare (`npm run deploy`, settings in `wrangler.jsonc`).

```bash
npm install
npm run dev          # http://localhost:3000
npm run build && npm start
```

## Where things live

| What | Where |
| --- | --- |
| All copy, links, prices, services, work, testimonials, FAQ | `src/config.ts` (search for `TODO`) |
| Colors, type, layout | `src/app/globals.css` |
| Design rules | `.ux-profile.md` |

## Adding media

**Portfolio and services:** drop photos and videos into `source/work/`, run `npm run build:work`, then reference each file by name (no extension) in `config.work[].media` and `config.services[].media`.

**Hero film:** put an MP4 and a poster image in `public/film/` and set `heroVideo` in `src/config.ts`. Visitors who prefer reduced motion see no film.
