"use client";
import { useEffect, useState } from "react";
import { app, emit } from "@/lib/store";

/**
 * Ink screen with a bone tabular counter (00–100) and a 1px bone hairline that fills while the hero
 * still decodes. The markup is server-rendered; the counter, the fade and the hand-over are run by the
 * pre-hydration intro script (src/lib/introScript.ts), which adds html.intro-go and fires "mtm:intro".
 * This component only tells the rest of the app ("loaded") and unmounts the screen.
 * Skipped entirely (CSS) on repeat visits in the session and with reduced motion.
 */
export function Loader() {
  const [gone, setGone] = useState(false);

  useEffect(() => {
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      if (!app.loaded) {
        app.loaded = true;
        app.lenis?.start();
        emit("loaded", undefined);
      }
      setGone(true);
    };
    if (document.documentElement.classList.contains("intro-go")) { finish(); return; }
    window.addEventListener("mtm:intro", finish, { once: true });
    return () => window.removeEventListener("mtm:intro", finish);
  }, []);

  if (gone) return null;
  return (
    <div className="loader" aria-hidden="true">
      <div className="loader__inner">
        <p className="loader__count t-small"><span suppressHydrationWarning>00</span></p>
        <div className="loader__track"><div className="loader__line" suppressHydrationWarning /></div>
      </div>
    </div>
  );
}
