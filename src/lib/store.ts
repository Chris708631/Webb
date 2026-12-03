"use client";
import type Lenis from "lenis";

/** Tiny app-wide state shared between otherwise independent client components. */
type Events = {
  loaded: void;
};
type Listener<T> = (v: T) => void;

const listeners: { [K in keyof Events]?: Set<Listener<Events[K]>> } = {};

export const app = {
  lenis: null as Lenis | null,
  loaded: false,
};

export function on<K extends keyof Events>(k: K, fn: Listener<Events[K]>) {
  (listeners[k] ??= new Set() as never).add(fn as never);
  return () => listeners[k]!.delete(fn as never);
}
export function emit<K extends keyof Events>(k: K, v: Events[K]) {
  listeners[k]?.forEach((fn) => (fn as Listener<Events[K]>)(v));
}

/**
 * Scroll position at which the pinned hero has finished (the iris has opened onto the portfolio panel).
 * The single source of truth for scrollToTarget('hero-end') and the header's solid/transparent switch.
 */
export function heroEndY() {
  const hero = document.getElementById("hero");
  if (!hero) return 0;
  return Math.max(0, hero.offsetTop + hero.offsetHeight - window.innerHeight);
}

export function scrollToTarget(
  target: string | number | HTMLElement,
  opts: { offset?: number; immediate?: boolean; onComplete?: () => void } = {},
) {
  let el: HTMLElement | number | null = typeof target === "string" ? document.querySelector<HTMLElement>(target) : target;
  if (el == null) return;
  // the portfolio heading lives at the end of the pinned hero: land exactly when the shutter has opened
  if (el instanceof HTMLElement && el.dataset.scrollTarget === "hero-end" && document.documentElement.classList.contains("js-motion")) {
    el = heroEndY();
  }
  if (app.lenis) {
    // onComplete fires for immediate jumps and when already at the target, too
    app.lenis.scrollTo(el as HTMLElement | number, { offset: opts.offset ?? 0, immediate: opts.immediate, duration: 1.4, force: true, onComplete: () => opts.onComplete?.() });
  } else {
    if (typeof el === "number") window.scrollTo({ top: el });
    else el.scrollIntoView();
    opts.onComplete?.();
  }
}

/** Move focus to an element once it can take it (it may still be visibility:hidden for a frame or two). */
export function focusWhenReady(el: HTMLElement, tries = 10) {
  if (!el.hasAttribute("tabindex")) el.setAttribute("tabindex", "-1");
  const attempt = (n: number) => {
    el.focus({ preventScroll: true });
    if (document.activeElement !== el && n > 0) requestAnimationFrame(() => attempt(n - 1));
  };
  requestAnimationFrame(() => attempt(tries));
}
