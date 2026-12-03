"use client";
import type Lenis from "lenis";

/** Tiny app-wide state shared between otherwise independent client components. */
type Events = {
  loaded: void;
  heroLoad: number;
  heroProgress: number;
  heroPhase: "hero" | "shutter" | "after";
};
type Listener<T> = (v: T) => void;

const listeners: { [K in keyof Events]?: Set<Listener<Events[K]>> } = {};

export const app = {
  lenis: null as Lenis | null,
  loaded: false,
  heroProgress: 0,
  heroPhase: "hero" as Events["heroPhase"],
  /** frames of the hero sequence the loader is waiting for (0..1) */
  heroLoad: 0,
  /** puddle position on screen (CSS px), published by the hero for the loader hand-off */
  puddle: null as null | { x: number; y: number; w: number },
};

export function on<K extends keyof Events>(k: K, fn: Listener<Events[K]>) {
  (listeners[k] ??= new Set() as never).add(fn as never);
  return () => listeners[k]!.delete(fn as never);
}
export function emit<K extends keyof Events>(k: K, v: Events[K]) {
  listeners[k]?.forEach((fn) => (fn as Listener<Events[K]>)(v));
}

export function scrollToTarget(target: string | number | HTMLElement, opts: { offset?: number; immediate?: boolean } = {}) {
  let el: HTMLElement | number | null = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (el == null) return;
  // the portfolio heading lives at the end of the pinned hero: land exactly when the shutter has opened
  if (el instanceof HTMLElement && el.dataset.scrollTarget === "hero-end") {
    const hero = document.getElementById("hero");
    if (hero) el = hero.offsetTop + hero.offsetHeight - window.innerHeight;
  }
  if (app.lenis) app.lenis.scrollTo(el as HTMLElement | number, { offset: opts.offset ?? 0, immediate: opts.immediate, duration: 1.6 });
  else if (typeof el === "number") window.scrollTo({ top: el });
  else el.scrollIntoView();
}
