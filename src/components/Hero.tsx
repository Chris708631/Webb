"use client";
import { useEffect, useRef, useState } from "react";
import { config, bookingHref } from "@/config";
import { Media } from "./Media";
import { mountWall } from "@/lib/wall";

const title = (name: string) => config.work.find((w) => w.media === name)?.title ?? "";

/**
 * Headline and booking over a curved wall of real photos. The server renders a plain
 * scrollable strip; the WebGL wall replaces it only when motion is welcome and WebGL works.
 */
export function Hero() {
  const section = useRef<HTMLElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [live, setLive] = useState(false);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    return mountWall({ section: section.current!, canvas: canvas.current!, names: config.wall, onReady: setLive });
  }, []);

  return (
    <section ref={section} className={`hero ${live ? "hero--live" : ""}`} aria-labelledby="hero-title">
      <div className="wrap hero__copy">
        <h1 id="hero-title" className="hero__title">{config.headline}</h1>
        <div className="hero__side">
          <p>{config.intro}</p>
          <div className="actions">
            <a className="btn btn--mint" href={bookingHref()} target="_blank" rel="noopener noreferrer">Book a shoot</a>
            <a className="btn btn--line" href="#services">See prices</a>
          </div>
        </div>
      </div>
      <div className="hero__stage">
        <canvas ref={canvas} className="hero__canvas" aria-hidden="true" />
        <ul className="strip" aria-label="Recent photos" tabIndex={live ? -1 : 0}>
          {config.wall.map((n, i) => (
            <li key={n}><Media name={n} alt={title(n)} sizes="(max-width: 699px) 60vw, 25vw" priority={i < 4} /></li>
          ))}
        </ul>
      </div>
    </section>
  );
}
