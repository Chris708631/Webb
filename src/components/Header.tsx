"use client";
import { useEffect, useRef, useState } from "react";
import { config, bookingHref } from "@/config";
import { on, app } from "@/lib/store";
import { gsap, ease, dur } from "@/lib/motion";

/**
 * Wordmark left, nav centred with hairline dividers, outlined Book button right.
 * Transparent over the hero; bone fill + hairline once the hero is behind you.
 * Steps aside while the shutter closes. Mobile: Menu overlay.
 */
export function Header() {
  const ref = useRef<HTMLElement>(null);
  const [solid, setSolid] = useState(false);
  const [dark, setDark] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const check = () => {
      const hero = document.getElementById("hero");
      const end = hero ? hero.offsetTop + hero.offsetHeight - window.innerHeight * 0.98 : 80;
      const isSolid = window.scrollY > Math.max(80, end);
      setSolid(isSolid);
      // over a dark section, the solid bar turns ink
      if (isSolid && ref.current) {
        const h = ref.current.offsetHeight;
        ref.current.style.pointerEvents = "none";
        const under = document.elementFromPoint(window.innerWidth / 2, h + 1);
        ref.current.style.pointerEvents = "";
        setDark(!!under?.closest('[data-theme="dark"]'));
      } else setDark(false);
    };
    check();
    window.addEventListener("scroll", check, { passive: true });
    window.addEventListener("resize", check);
    const off = on("heroPhase", (p) => setHidden(p === "shutter"));
    const offLoaded = on("loaded", () => {
      gsap.fromTo(ref.current, { yPercent: -100, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: dur.section, ease: ease.out, delay: 0.25 });
    });
    return () => { window.removeEventListener("scroll", check); window.removeEventListener("resize", check); off(); offLoaded(); };
  }, []);

  useEffect(() => {
    if (open) app.lenis?.stop(); else if (app.loaded) app.lenis?.start();
    document.documentElement.classList.toggle("menu-open", open);
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <header ref={ref} className={`header ${solid ? "is-solid" : ""} ${dark ? "is-dark" : ""} ${hidden && !open ? "is-hidden" : ""} ${open ? "is-open" : ""}`}>
      <div className="header__bar">
        <a href="#top" className="header__mark t-small" aria-label={`${config.brandName}, back to top`} onClick={() => setOpen(false)}>
          {config.wordmark}
        </a>
        <nav className="header__nav" aria-label="Primary">
          <ul>
            {config.nav.map((n) => (
              <li key={n.href}><a href={n.href} className="t-small link-line">{n.label}</a></li>
            ))}
          </ul>
        </nav>
        <div className="header__end">
          <a className="btn btn--outline btn--sm header__book" href={bookingHref()} target="_blank" rel="noopener noreferrer" data-cursor="book">
            Book a shoot
          </a>
          <button className="header__menu t-small" aria-expanded={open} aria-controls="menu" onClick={() => setOpen((o) => !o)}>
            {open ? "Close" : "Menu"}
          </button>
        </div>
      </div>
      <div id="menu" className="menu" hidden={!open}>
        <ul>
          {config.nav.map((n) => (
            <li key={n.href}>
              <a href={n.href} className="t-display menu__link" onClick={() => setOpen(false)}>{n.label}</a>
            </li>
          ))}
        </ul>
        <div className="menu__foot">
          <a className="btn btn--solid" href={bookingHref()} target="_blank" rel="noopener noreferrer">Book a shoot</a>
          <p className="t-small t-mute">{config.serviceArea}</p>
        </div>
      </div>
    </header>
  );
}
