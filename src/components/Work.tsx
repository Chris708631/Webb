"use client";
import { useEffect, useRef, useState } from "react";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { config, type WorkItem } from "@/config";
import { Media, getMedia } from "./Media";

/** Photos at their own shape, in columns. A photo opens in a native <dialog> (focus trap, Esc, focus return). */
export function Work() {
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const items = config.work.filter((w) => filter === "all" || w.category === filter) as WorkItem[];
  const item = open === null ? null : items[open];
  const meta = item ? getMedia(item.media) : undefined;

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);

  // filtering changes the page height
  useEffect(() => { ScrollTrigger.refresh(); }, [filter]);

  const step = (n: number) => setOpen((i) => (i === null ? i : (i + n + items.length) % items.length));

  return (
    <section id="work" className="section" aria-labelledby="work-title">
      <div className="wrap">
        <div className="head">
          <h2 id="work-title" className="h2">Recent work</h2>
          <div className="chips" role="group" aria-label="Filter photos">
            {config.workFilters.map((f) => (
              <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
            ))}
          </div>
        </div>
        <ul className="masonry">
          {items.map((w, i) => {
            const m = getMedia(w.media);
            return (
              <li key={w.media}>
                <button type="button" className="shot" onClick={() => setOpen(i)}>
                  <span className="shot__frame" style={{ aspectRatio: m ? `${m.width} / ${m.height}` : "2 / 3" }}>
                    <Media name={w.media} alt="" sizes="(max-width: 899px) 50vw, 33vw" />
                  </span>
                  <span className="shot__title">{w.title}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
      <dialog
        ref={dialog}
        className="lb"
        data-lenis-prevent
        aria-label={item?.title ?? "Photo"}
        onClose={() => setOpen(null)}
        onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}
      >
        {item && (
          <>
            <div className="lb__fig" style={{ ["--ar" as string]: meta ? meta.width / meta.height : 2 / 3 }}>
              <Media key={item.media} name={item.media} alt={item.title} sizes="90vw" fit="contain" priority />
            </div>
            <p className="lb__title">{item.title}</p>
            <div className="actions lb__actions">
              <button type="button" className="btn btn--line" onClick={() => step(-1)}>Previous</button>
              <button type="button" className="btn btn--line" onClick={() => step(1)}>Next</button>
              <button type="button" className="btn btn--mint" onClick={() => setOpen(null)}>Close</button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
