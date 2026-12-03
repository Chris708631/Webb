"use client";
import { useEffect, useRef } from "react";
import { gsap, prefersReducedMotion } from "@/lib/motion";

/**
 * Desktop cursor: an ink dot that eases toward the pointer, grows into a labelled ring over
 * [data-cursor="view"|"book"], and turns bone over dark sections ([data-theme="dark"]).
 * Off with reduced motion or without a fine pointer (the system cursor stays).
 *
 * No scroll handler and no elementFromPoint: when content scrolls under a still pointer the browser
 * fires pointerover/pointerout for the new element itself, so we just listen to those.
 */
export function Cursor() {
  const root = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const fine = window.matchMedia("(hover: hover) and (pointer: fine)").matches;
    if (!fine || prefersReducedMotion() || !root.current) return;
    document.documentElement.classList.add("has-cursor");
    const el = root.current;
    const xTo = gsap.quickTo(el, "x", { duration: 0.45, ease: "power3.out" });
    const yTo = gsap.quickTo(el, "y", { duration: 0.45, ease: "power3.out" });
    let lastTarget: Element | null = null;

    const update = (target: Element | null) => {
      if (target === lastTarget) return;
      lastTarget = target;
      const t = target?.closest<HTMLElement>("[data-cursor]");
      const kind = t?.dataset.cursor;
      el.classList.toggle("is-active", !!kind && kind !== "none");
      if (label.current) label.current.textContent = kind === "book" ? "Book" : kind === "view" ? "View" : kind === "drag" ? "Drag" : "";
      el.classList.toggle("is-dark", !!target?.closest('[data-theme="dark"]'));
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return;
      xTo(e.clientX); yTo(e.clientY);
      el.classList.remove("is-hidden");
    };
    const over = (e: PointerEvent) => { if (e.pointerType === "mouse") update(e.target as Element); };
    const leave = () => el.classList.add("is-hidden");
    window.addEventListener("pointermove", move, { passive: true });
    window.addEventListener("pointerover", over, { passive: true });
    document.documentElement.addEventListener("pointerleave", leave);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerover", over);
      document.documentElement.removeEventListener("pointerleave", leave);
      document.documentElement.classList.remove("has-cursor");
    };
  }, []);

  return (
    <div ref={root} className="cursor is-hidden" aria-hidden="true">
      <div className="cursor__ring"><span ref={label} className="t-small" style={{ fontSize: 10 }} /></div>
      <div className="cursor__dot" />
    </div>
  );
}
