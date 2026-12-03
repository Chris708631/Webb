"use client";
import { useEffect, useRef, useState } from "react";
import { config } from "@/config";
import { gsap, ScrollTrigger, ease, dur, registerGsap, prefersReducedMotion } from "@/lib/motion";

// ---------------------------------------------------------------------------
// About — short studio intro
// ---------------------------------------------------------------------------
export function About() {
  const a = config.about;
  return (
    <section id="about" className="section about" aria-labelledby="about-title">
      <div className="grid12">
        <p className="t-small t-mute about__eyebrow" data-reveal="fade">03 — About</p>
        <h2 id="about-title" className="t-display h-lg about__title" data-reveal="lines">
          {a.title.map((l, i) => <span key={i} style={{ display: "block" }}>{l}</span>)}
          <span className="t-serif about__accent">{a.accent}</span>
        </h2>
        <p className="t-body about__body" data-reveal="fade">{a.body}</p>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// How it works — outlined numerals that fill with ink as you pass
// ---------------------------------------------------------------------------
export function Process() {
  const root = useRef<HTMLElement>(null);
  useEffect(() => {
    registerGsap();
    if (!root.current) return;
    const fills = root.current.querySelectorAll<HTMLElement>(".step__fill");
    if (prefersReducedMotion()) { gsap.set(fills, { clipPath: "inset(0% 0 0 0)" }); return; }
    const ctx = gsap.context(() => {
      fills.forEach((f) => {
        gsap.fromTo(f, { clipPath: "inset(100% 0 0 0)" }, {
          clipPath: "inset(0% 0 0 0)", ease: "none",
          scrollTrigger: { trigger: f.parentElement, start: "top 80%", end: "bottom 45%", scrub: 0.6 },
        });
      });
    }, root);
    return () => ctx.revert();
  }, []);
  return (
    <section ref={root} className="section process" aria-labelledby="process-title">
      <div className="grid12">
        <p className="t-small t-mute process__eyebrow" data-reveal="fade">04 — How it works</p>
        <h2 id="process-title" className="t-display h-md process__title" data-reveal="lines">
          Three steps, <span className="t-serif">zero</span> guesswork
        </h2>
      </div>
      <ol className="grid12 process__steps" role="list">
        {config.process.map((s, i) => (
          <li key={s.title} className="step hair-t">
            <div className="step__num t-display" aria-hidden="true">
              <span className="step__outline">{String(i + 1).padStart(2, "0")}</span>
              <span className="step__fill">{String(i + 1).padStart(2, "0")}</span>
            </div>
            <h3 className="t-small step__title">{s.title}</h3>
            <p className="t-body t-mute step__body">{s.body}</p>
          </li>
        ))}
      </ol>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Proof — endless marquee of names + crossfading testimonials
// ---------------------------------------------------------------------------
export function Proof() {
  const [i, setI] = useState(0);
  const [paused, setPaused] = useState(false);
  const quotes = useRef<HTMLDivElement>(null);
  const t = config.testimonials;

  useEffect(() => {
    if (paused || prefersReducedMotion()) return;
    const id = setInterval(() => setI((n) => (n + 1) % t.length), 6500);
    return () => clearInterval(id);
  }, [paused, t.length]);

  useEffect(() => {
    const els = quotes.current?.querySelectorAll<HTMLElement>(".quote");
    if (!els) return;
    els.forEach((el, k) => {
      gsap.to(el, { autoAlpha: k === i ? 1 : 0, y: k === i ? 0 : -12, duration: k === i ? dur.section : dur.small, ease: k === i ? ease.out : ease.inOut, delay: k === i ? 0.25 : 0 });
    });
  }, [i]);

  const names = [...config.clients, ...config.clients];
  return (
    <section className="section proof" aria-labelledby="proof-title">
      <div className="grid12">
        <p className="t-small t-mute proof__eyebrow" data-reveal="fade">05 — Trusted by</p>
        <h2 id="proof-title" className="sr-only">Clients and testimonials</h2>
      </div>
      <p className="sr-only">Clients and partners: {config.clients.join(", ")}</p>
      <div className="marquee">
        <div className="marquee__track" aria-hidden="true">
          {[0, 1].map((k) => (
            <div key={k} className="marquee__group">
              {names.map((n, j) => (
                <span key={j} className="marquee__item t-display">{n}<span className="marquee__sep" /></span>
              ))}
            </div>
          ))}
        </div>
      </div>
      <div className="grid12 proof__quotes">
        <div ref={quotes} className="quotes" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
          {t.map((q, k) => (
            <figure key={k} className="quote" aria-hidden={k !== i} style={k === 0 ? undefined : { opacity: 0, visibility: "hidden" }}>
              <blockquote className="quote__text t-serif">“{q.quote}”</blockquote>
              <figcaption className="t-small"><span>{q.name}</span> <span className="t-mute">— {q.role}</span></figcaption>
            </figure>
          ))}
        </div>
        <div className="quotes__nav" role="group" aria-label="Choose testimonial">
          {t.map((_, k) => (
            <button key={k} className="quotes__dot" aria-label={`Testimonial ${k + 1}`} aria-pressed={k === i} onClick={() => { setI(k); setPaused(true); }}>
              <span />
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// FAQ — native <details>, animated height-free (opacity/transform only)
// ---------------------------------------------------------------------------
export function Faq() {
  return (
    <section id="faq" className="section faq" aria-labelledby="faq-title">
      <div className="grid12">
        <p className="t-small t-mute faq__eyebrow" data-reveal="fade">06 — FAQ</p>
        <h2 id="faq-title" className="t-display h-md faq__title" data-reveal="lines">
          Good <span className="t-serif">questions</span>
        </h2>
        <div className="faq__list">
          {config.faq.map((f, i) => (
            <details key={i} className="faq__item hair-t" data-reveal="fade">
              <summary className="faq__q">
                <span className="t-small t-mute">{String(i + 1).padStart(2, "0")}</span>
                <span className="faq__qtext">{f.q}</span>
                <span className="faq__icon" aria-hidden="true" />
              </summary>
              <p className="t-body t-mute faq__a">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}

// refresh triggers once fonts settle (heights change)
export function RefreshOnFonts() {
  useEffect(() => { document.fonts?.ready.then(() => ScrollTrigger.refresh()); }, []);
  return null;
}
