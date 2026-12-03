"use client";
/**
 * The single source of motion truth: easing, durations, and GSAP plugin registration.
 * Nothing bouncy, nothing linear.
 */
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { SplitText } from "gsap/SplitText";
import { CustomEase } from "gsap/CustomEase";

let registered = false;
export function registerGsap() {
  if (registered || typeof window === "undefined") return;
  gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
  // softer than power3 at both ends, used for anything tied to scroll position
  CustomEase.create("mtm.scroll", "M0,0 C0.32,0.06 0.18,1 1,1");
  gsap.defaults({ ease: ease.out, duration: dur.base });
  ScrollTrigger.config({ ignoreMobileResize: true });
  registered = true;
}

export const ease = {
  /** entrances */
  out: "expo.out",
  /** transitions between states */
  inOut: "power3.inOut",
  /** scroll-linked movement */
  scroll: "mtm.scroll",
} as const;

export const dur = {
  small: 0.6,
  base: 0.9,
  heading: 0.9,
  section: 1.0,
} as const;

export const stagger = { lines: 0.06 } as const;

/** ScrollTrigger start for scroll reveals: early enough that nothing waits on you */
export const revealStart = "top 94%";

export function prefersReducedMotion() {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (x: number, a = 0, b = 1) => Math.min(b, Math.max(a, x));
/** maps x from [a,b] to [0,1], clamped */
export const range = (x: number, a: number, b: number) => clamp((x - a) / (b - a));

export { gsap, ScrollTrigger, SplitText };
