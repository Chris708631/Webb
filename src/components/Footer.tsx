"use client";
import { useEffect, useRef } from "react";
import { config } from "@/config";
import { scrollToTarget } from "@/lib/store";

export function Footer() {
  const year = new Date().getFullYear();
  const [first, ...rest] = config.wordmark.split(" ");
  const mark = useRef<HTMLSpanElement>(null);
  // fit the giant wordmark to the width, whatever the brand name becomes
  useEffect(() => {
    const el = mark.current!;
    const box = el.parentElement!;
    const fit = () => {
      el.style.fontSize = "100px";
      const avail = box.clientWidth - parseFloat(getComputedStyle(box).paddingLeft) * 2;
      el.style.fontSize = `${(100 * avail) / el.scrollWidth}px`;
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(box);
    document.fonts?.ready.then(fit);
    return () => ro.disconnect();
  }, []);
  return (
    <footer className="footer">
      <div className="grid12 footer__top">
        <div className="footer__col">
          <p className="t-small t-mute">Studio</p>
          <p className="t-small">{config.serviceArea}</p>
        </div>
        <div className="footer__col">
          <p className="t-small t-mute">Contact</p>
          <a className="t-small link-line" href={`mailto:${config.email}`}>{config.email}</a>
          <a className="t-small link-line" href={`tel:${config.phone.replace(/[^+\d]/g, "")}`}>{config.phone}</a>
        </div>
        <div className="footer__col">
          <p className="t-small t-mute">Follow</p>
          <a className="t-small link-line" href={config.instagram} target="_blank" rel="noopener noreferrer">Instagram {config.instagramHandle}</a>
        </div>
        <div className="footer__col footer__col--end">
          <button className="t-small link-line" onClick={() => { scrollToTarget(0); document.getElementById("top")?.focus({ preventScroll: true }); }}>
            Back to top ↑
          </button>
        </div>
      </div>
      <div className="grid12 footer__legal t-small t-mute">
        <p>© {year} {config.brandName}. {config.legal}</p>
        <p className="footer__made">Made to look like <span className="footer__accent">money</span>.</p>
      </div>
      <div className="footer__mark" aria-hidden="true">
        <span ref={mark} className="t-display">{first}{rest.length ? <> {rest.join(" ")}</> : null}</span>
      </div>
    </footer>
  );
}
