"use client";
import { useEffect, useRef, useState } from "react";
import { config, bookingHref } from "@/config";
import { app, heroEndY } from "@/lib/store";
import { gsap, ScrollTrigger, registerGsap } from "@/lib/motion";

/**
 * Wordmark left, nav centred with hairline dividers, outlined Book button right.
 * Over the dark hero: transparent with bone text. Past the hero: a solid bar, bone over light sections
 * and ink over dark ones. Always visible. Mobile: Menu opens a modal dialog.
 *
 * Every state change comes from ScrollTrigger boundaries (positions cached on refresh), so there is
 * no scroll handler, no elementFromPoint and no layout read while scrolling. A 1px green hairline along
 * the bottom edge shows page progress (transform only, no re-render).
 */
export function Header() {
  const ref = useRef<HTMLElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  const progress = useRef<HTMLDivElement>(null);
  const menuBtn = useRef<HTMLButtonElement>(null);
  const dialog = useRef<HTMLDivElement>(null);
  const [solid, setSolid] = useState(false);
  const [dark, setDark] = useState(true);
  const [open, setOpen] = useState(false);
  const [current, setCurrent] = useState<string | null>(null);
  const wasOpen = useRef(false);

  useEffect(() => {
    registerGsap();
    const band = () => (bar.current?.offsetHeight ?? 72) / 2; // the header's centre line
    const triggers: ScrollTrigger[] = [];

    // solid once the pinned hero has finished (hero-end cached on every refresh)
    const solidT = ScrollTrigger.create({
      start: () => Math.max(80, heroEndY() - 2),
      end: "max",
      onToggle: (self) => setSolid(self.isActive),
    });
    triggers.push(solidT);

    // light/dark: which [data-theme="dark"] section sits under the header line
    const darkActive = new Set<Element>();
    const darkTs: ScrollTrigger[] = [];
    document.querySelectorAll('main > [data-theme="dark"]').forEach((el) => {
      darkTs.push(ScrollTrigger.create({
        trigger: el,
        start: () => `top ${band()}px`,
        end: () => `bottom ${band()}px`,
        onToggle: (self) => {
          if (self.isActive) darkActive.add(el); else darkActive.delete(el);
          setDark(darkActive.size > 0);
        },
      }));
    });
    triggers.push(...darkTs);

    // current section for aria-current (Work = from the opened shutter to the end of the reel)
    const reel = document.querySelector(".work");
    const navTs: [string, ScrollTrigger][] = [];
    config.nav.forEach((n) => {
      const target = n.href === "#work" ? reel : document.querySelector(n.href);
      if (!target) return;
      navTs.push([n.href, ScrollTrigger.create({
        trigger: target,
        start: n.href === "#work" ? () => heroEndY() - window.innerHeight * 0.25 : "top 50%",
        end: "bottom 50%",
        onToggle: (self) => setCurrent((c) => (self.isActive ? n.href : c === n.href ? null : c)),
      })]);
    });
    triggers.push(...navTs.map(([, t]) => t));

    // a refresh (resize, orientation change, content swap) moves the boundaries without crossing
    // them, so onToggle never fires: re-derive every state from the triggers' cached isActive
    const sync = () => {
      setSolid(solidT.isActive);
      darkActive.clear();
      darkTs.forEach((t) => { if (t.isActive) darkActive.add(t.trigger!); });
      setDark(darkActive.size > 0);
      const active = navTs.filter(([, t]) => t.isActive).pop();
      setCurrent(active ? active[0] : null);
    };
    ScrollTrigger.addEventListener("refresh", sync);

    // page progress hairline
    const setX = gsap.quickSetter(progress.current, "scaleX");
    triggers.push(ScrollTrigger.create({ start: 0, end: "max", onUpdate: (self) => setX(self.progress) }));

    // the intro (drop-in) is CSS: html.intro-go in globals.css
    return () => { ScrollTrigger.removeEventListener("refresh", sync); triggers.forEach((t) => t.kill()); };
  }, []);

  // ---------- mobile menu: modal dialog ----------
  useEffect(() => {
    if (open) app.lenis?.stop(); else if (app.loaded) app.lenis?.start();
    document.documentElement.classList.toggle("menu-open", open);
    if (!open) {
      if (wasOpen.current) menuBtn.current?.focus({ preventScroll: true });
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    const d = dialog.current!;
    const focusables = () => Array.from(d.querySelectorAll<HTMLElement>("a[href], button:not([disabled])"));
    focusables()[1]?.focus({ preventScroll: true }); // first menu link (after the close button)
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); setOpen(false); return; }
      if (e.key !== "Tab") return;
      const f = focusables();
      const i = f.indexOf(document.activeElement as HTMLElement);
      if (e.shiftKey && i <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
      else if (!e.shiftKey && (i === f.length - 1 || i === -1)) { e.preventDefault(); f[0].focus(); }
    };
    d.addEventListener("keydown", onKey);
    return () => d.removeEventListener("keydown", onKey);
  }, [open]);

  const navLink = (n: (typeof config.nav)[number], cls: string, onClick?: () => void) => (
    <a href={n.href} className={cls} aria-current={current === n.href ? "true" : undefined} onClick={onClick}>{n.label}</a>
  );

  return (
    <header ref={ref} className={`header ${solid ? "is-solid" : ""} ${dark ? "is-dark" : ""}`}>
      <div ref={bar} className="header__bar">
        <a href="#top" className="header__mark t-small" aria-label={`${config.brandName}, back to top`}>
          {config.wordmark}
        </a>
        <nav className="header__nav" aria-label="Primary">
          <ul>
            {config.nav.map((n) => <li key={n.href}>{navLink(n, "t-small link-line")}</li>)}
          </ul>
        </nav>
        <div className="header__end">
          <a className="btn btn--outline btn--sm header__book" href={bookingHref()} target="_blank" rel="noopener noreferrer" data-cursor="book">
            Book a shoot
          </a>
          <button ref={menuBtn} type="button" className="header__menu t-small" aria-expanded={open} aria-controls="menu" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            Menu
          </button>
        </div>
        <div className="header__progress" aria-hidden="true"><div ref={progress} className="header__progress-bar" /></div>
      </div>

      <div ref={dialog} id="menu" className="menu" role="dialog" aria-modal="true" aria-label="Menu" hidden={!open}>
        <div className="menu__bar">
          <a href="#top" className="header__mark t-small" aria-label={`${config.brandName}, back to top`} onClick={() => setOpen(false)}>
            {config.wordmark}
          </a>
          <button type="button" className="header__menu menu__close t-small" onClick={() => setOpen(false)}>Close</button>
        </div>
        <nav aria-label="Menu">
          <ul>
            {config.nav.map((n) => <li key={n.href}>{navLink(n, "t-display menu__link", () => setOpen(false))}</li>)}
          </ul>
        </nav>
        <div className="menu__foot">
          <a className="btn btn--solid" href={bookingHref()} target="_blank" rel="noopener noreferrer">Book a shoot</a>
          <p className="t-small t-mute">{config.serviceArea}</p>
        </div>
      </div>
    </header>
  );
}
