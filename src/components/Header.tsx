"use client";
import { useRef } from "react";
import { config, bookingHref } from "@/config";

/** Solid bar. On narrow screens the links move into a native modal <dialog>. */
export function Header() {
  const menu = useRef<HTMLDialogElement>(null);
  const close = () => menu.current?.close();
  return (
    <header className="header">
      <div className="wrap header__bar">
        <a href="#top" className="header__mark">{config.brandName}</a>
        <nav className="header__nav" aria-label="Primary">
          {config.nav.map((n) => <a key={n.href} href={n.href}>{n.label}</a>)}
        </nav>
        <a className="btn btn--mint btn--sm header__book" href={bookingHref()} target="_blank" rel="noopener noreferrer">Book</a>
        <button type="button" className="header__menu" aria-haspopup="dialog" onClick={() => menu.current?.showModal()}>Menu</button>
      </div>
      <dialog ref={menu} data-lenis-prevent className="menu" aria-label="Menu">
        <button type="button" className="header__menu menu__close" onClick={close}>Close</button>
        <nav aria-label="Menu">
          {config.nav.map((n) => <a key={n.href} href={n.href} onClick={close}>{n.label}</a>)}
        </nav>
        <a className="btn btn--mint" href={bookingHref()} target="_blank" rel="noopener noreferrer">Book a shoot</a>
      </dialog>
    </header>
  );
}
