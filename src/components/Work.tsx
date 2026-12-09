"use client";
import { useEffect, useRef, useState } from "react";
import { config, type WorkItem } from "@/config";
import { Media } from "./Media";

const label = (w: WorkItem) => [w.title, w.client].filter(Boolean).join(", ");

/** Filterable portfolio grid. A tile opens in a native <dialog> (focus trap, Esc and focus return built in). */
export function Work() {
  const [filter, setFilter] = useState("all");
  const [open, setOpen] = useState<number | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const items = config.work.filter((w) => filter === "all" || w.category === filter) as WorkItem[];
  const item = open === null ? null : items[open];

  useEffect(() => {
    const d = dialog.current;
    if (!d) return;
    if (item && !d.open) d.showModal();
    if (!item && d.open) d.close();
  }, [item]);

  const step = (n: number) => setOpen((i) => (i === null ? i : (i + n + items.length) % items.length));

  return (
    <section id="work" className="section" aria-labelledby="work-title">
      <div className="wrap">
        <h2 id="work-title" className="h2">Selected work</h2>
        <div className="chips" role="group" aria-label="Filter work by category">
          {config.workFilters.map((f) => (
            <button key={f.id} type="button" className="chip" aria-pressed={filter === f.id} onClick={() => setFilter(f.id)}>{f.label}</button>
          ))}
        </div>
        <ul className="grid">
          {items.map((w, i) => (
            <li key={w.id}>
              <button type="button" className="tile" onClick={() => setOpen(i)}>
                <span className="tile__frame">
                  <Media name={w.media} alt={label(w)} sizes="(max-width: 699px) 50vw, 33vw" playOnHover />
                </span>
                <span className="tile__title">{w.title}</span>
              </button>
            </li>
          ))}
        </ul>
      </div>
      <dialog
        ref={dialog}
        className="lb"
        aria-label={item ? label(item) : "Project"}
        onClose={() => setOpen(null)}
        onKeyDown={(e) => { if (e.key === "ArrowRight") step(1); if (e.key === "ArrowLeft") step(-1); }}
      >
        {item && (
          <>
            <div className="lb__fig" style={{ ["--ar" as string]: item.aspect.replace(":", " / ") }}>
              <Media name={item.media} alt={label(item)} sizes="90vw" fit="contain" />
            </div>
            <p className="lb__title">{label(item)}</p>
            <div className="actions lb__actions">
              <button type="button" className="btn btn--quiet" onClick={() => step(-1)}>Previous</button>
              <button type="button" className="btn btn--quiet" onClick={() => step(1)}>Next</button>
              <button type="button" className="btn btn--white" onClick={() => setOpen(null)}>Close</button>
            </div>
          </>
        )}
      </dialog>
    </section>
  );
}
