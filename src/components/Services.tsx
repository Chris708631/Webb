"use client";
import { useEffect, useRef, useState } from "react";
import { config, bookingHref } from "@/config";
import { Media, textureSrc, getMedia } from "./Media";
import { gsap, ScrollTrigger, ease, dur, registerGsap, prefersReducedMotion } from "@/lib/motion";
import { createFullscreen, loadImage, observeVisibility, textureFrom, webglAvailable, coverScale, disposeGl, NOISE, useNear } from "@/lib/gl";
import type { Texture } from "ogl";
import { scrollToTarget } from "@/lib/store";

/** Liquid-mask dissolve: the same displacement idea as the reel ripple, used as a transition. */
const LIQUID_FRAG = /* glsl */ `
precision highp float;
uniform sampler2D tA;
uniform sampler2D tB;
uniform vec2 uScaleA;
uniform vec2 uScaleB;
uniform float uProgress;
uniform float uTime;
varying vec2 vUv;
${NOISE}
void main(){
  vec2 uv = vUv;
  float n = noise(uv * 2.2 + vec2(0.0, uTime * 0.08)) * 0.5 + noise(uv * 5.0 - uTime * 0.05) * 0.25;
  // the liquid front rises from the bottom with a wobbling, noisy edge
  float front = uProgress * 1.6 - 0.3;
  float edge = smoothstep(front - 0.12, front + 0.12, (1.0 - uv.y) * 0.65 + n * 0.55 + 0.1);
  float m = 1.0 - edge;
  vec2 dispA = vec2(n * 0.06, n * 0.12) * m;
  vec2 dispB = vec2(-n * 0.06, -n * 0.12) * (1.0 - m);
  vec3 a = texture2D(tA, (uv - 0.5) * uScaleA + 0.5 + dispA).rgb;
  vec3 b = texture2D(tB, (uv - 0.5) * uScaleB + 0.5 + dispB).rgb;
  // thin glossy meniscus along the front
  float rim = smoothstep(0.0, 0.5, m) * smoothstep(1.0, 0.5, m);
  vec3 col = mix(a, b, m) - rim * 0.12;
  gl_FragColor = vec4(col, 1.0);
}`;

/** pinned, scroll-driven list with the liquid media transition: wide screens only */
const PIN_MQ = "(min-width: 900px)";

export function Services() {
  const [pinned, setPinned] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia(PIN_MQ);
    const set = () => setPinned(mq.matches && !prefersReducedMotion());
    set();
    mq.addEventListener("change", set);
    return () => mq.removeEventListener("change", set);
  }, []);
  return pinned ? <ServicesPinned /> : <ServicesStack />;
}

/** Phones, tablets and reduced motion: a plain stacked list, every service complete in place. */
function ServicesStack() {
  return (
    <section id="services" className="services services--stack section" aria-labelledby="services-title">
      <div className="grid12">
        <header className="services__head">
          <p className="t-small t-mute" data-reveal="fade">02 — Services</p>
          <h2 id="services-title" className="sr-only">Services</h2>
        </header>
        <ol className="services__stack" role="list">
          {config.services.map((s, i) => (
            <li key={s.id} className="svc hair-t">
              <div className="svc__media" data-reveal="image">
                <Media name={s.media} alt={s.name} sizes="(max-width: 899px) 90vw, 40vw" />
              </div>
              <div className="svc__body">
                <p className="t-small t-mute svc__idx">{String(i + 1).padStart(2, "0")}</p>
                <h3 className="t-display svc__name">{s.name}</h3>
                <p className="t-body svc__desc">{s.description}</p>
                <div className="services__row">
                  {s.startingAt ? <p className="t-small"><span className="t-mute">Starting at</span> {s.startingAt}</p> : <span />}
                  <a className="t-small link-line services__book" href={bookingHref(s.bookingUrl)} target="_blank" rel="noopener noreferrer" data-cursor="book">
                    Book this <span aria-hidden="true">→</span><span className="sr-only">: {s.name}</span>
                  </a>
                </div>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function ServicesPinned() {
  const [active, setActive] = useState(0);
  const section = useRef<HTMLElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const glState = useRef<{ show: (i: number) => void } | null>(null);
  const services = config.services;
  const near = useNear(section);

  // active service follows scroll position
  useEffect(() => {
    registerGsap();
    if (!section.current) return;
    const st = ScrollTrigger.create({
      trigger: section.current,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => setActive(Math.min(services.length - 1, Math.floor(self.progress * services.length * 0.9999))),
    });
    ScrollTrigger.refresh();
    return () => st.kill();
  }, [services.length]);

  // WebGL liquid transition between service media
  useEffect(() => {
    if (!near || prefersReducedMotion() || !webglAvailable() || !frame.current) return;
    let disposed = false;
    // the canvas belongs to this effect (a fresh WebGL context each mount; safe under StrictMode)
    const canvas = document.createElement("canvas");
    canvas.className = "services__canvas";
    canvas.setAttribute("aria-hidden", "true");
    frame.current.appendChild(canvas);
    const { renderer, gl: ctx, program, mesh } = createFullscreen({
      canvas,
      fragment: LIQUID_FRAG,
      alpha: false,
      uniforms: { tA: { value: null }, tB: { value: null }, uScaleA: { value: [1, 1] }, uScaleB: { value: [1, 1] }, uProgress: { value: 0 }, uTime: { value: 0 } },
    });
    const textures: (Texture | null)[] = services.map(() => null);
    const loading: (Promise<Texture> | null)[] = services.map(() => null);
    const aspects: number[] = services.map((s) => { const m = getMedia(s.media); return m ? m.width / m.height : 0.8; });
    // `current` is what tA shows; `target` is where the scroll wants to be. They differ while a
    // transition runs, so a quick back-scroll queues another transition instead of being lost.
    let current = 0;
    let target = 0;
    let visible = true;
    let animating = false;
    const prog = { v: 0 };
    const box = () => frame.current!.getBoundingClientRect();
    const resize = () => {
      const r = box();
      renderer.setSize(r.width, r.height);
      render();
    };
    const render = () => {
      if (!program.uniforms.tA.value) return;
      const r = box();
      program.uniforms.uScaleA.value = coverScale(r.width / r.height, aspects[current]);
      renderer.render({ scene: mesh });
    };
    const tick = (t: number) => {
      if (!visible || !animating) return;
      program.uniforms.uTime.value = t;
      program.uniforms.uProgress.value = prog.v;
      renderer.render({ scene: mesh });
    };
    const load = (i: number) => {
      if (textures[i]) return Promise.resolve(textures[i]!);
      return (loading[i] ??= loadImage(textureSrc(services[i].media, 1200)).then((img) => (textures[i] = textureFrom(ctx, img))));
    };
    const step = async () => {
      if (animating || disposed || target === current) return;
      animating = true;
      const to = target;
      let a: Texture, b: Texture;
      try { [a, b] = await Promise.all([load(current), load(to)]); } catch { animating = false; return; }
      if (disposed) return;
      const r = box();
      program.uniforms.tA.value = a;
      program.uniforms.tB.value = b;
      program.uniforms.uScaleA.value = coverScale(r.width / r.height, aspects[current]);
      program.uniforms.uScaleB.value = coverScale(r.width / r.height, aspects[to]);
      prog.v = 0;
      gsap.to(prog, {
        v: 1, duration: dur.section * 0.8, ease: ease.inOut,
        onComplete: () => {
          current = to;
          program.uniforms.tA.value = b;
          program.uniforms.uScaleA.value = program.uniforms.uScaleB.value;
          prog.v = 0;
          program.uniforms.uProgress.value = 0;
          renderer.render({ scene: mesh });
          animating = false;
          step(); // always end on the active image
        },
      });
    };
    const show = (i: number) => { target = i; step(); };
    load(0).then((t) => {
      if (disposed) return;
      program.uniforms.tA.value = t;
      program.uniforms.tB.value = t;
      resize();
      canvas.classList.add("is-on");
      // warm the rest in the background
      services.forEach((_, i) => i && load(i).catch(() => {}));
      step();
    }).catch(() => {});
    glState.current = { show };
    gsap.ticker.add(tick);
    const ro = new ResizeObserver(resize);
    ro.observe(frame.current);
    const offVis = observeVisibility(frame.current, (v) => (visible = v));
    return () => {
      disposed = true;
      gsap.killTweensOf(prog);
      gsap.ticker.remove(tick);
      ro.disconnect();
      offVis();
      disposeGl(ctx, { textures, programs: [program], meshes: [mesh] });
      canvas.remove();
      glState.current = null;
    };
  }, [services, near]);

  useEffect(() => { glState.current?.show(active); }, [active]);

  const jump = (i: number) => {
    setActive(i);
    const s = section.current!;
    scrollToTarget(s.offsetTop + ((s.offsetHeight - window.innerHeight) * (i + 0.5)) / services.length);
  };

  const svc = services[active];
  return (
    <section ref={section} id="services" className="services services--pinned" aria-labelledby="services-title" style={{ ["--n" as string]: services.length }}>
      <div className="services__sticky grid12">
        <header className="services__head">
          <p className="t-small t-mute">02 — Services</p>
          <h2 id="services-title" className="sr-only">Services</h2>
        </header>
        <ol className="services__list" role="list">
          {services.map((s, i) => (
            <li key={s.id}>
              <button className={`services__name t-display ${i === active ? "is-active" : ""}`} aria-current={i === active ? "true" : undefined} onClick={() => jump(i)}>
                <span className="services__dot" aria-hidden="true" />
                {s.name}
              </button>
            </li>
          ))}
        </ol>
        <div className="services__media">
          <div ref={frame} className="services__frame">
            {/* DOM images: first paint before GL is ready, and the no-WebGL path */}
            {services.map((s, i) => (
              <div key={s.id} className={`services__img ${i === active ? "is-active" : ""}`} aria-hidden={i !== active}>
                <Media name={s.media} alt={s.name} sizes="40vw" />
              </div>
            ))}
          </div>
          <div className="services__info" aria-live="polite">
            <p className="services__desc">{svc.description}</p>
            <div className="services__row">
              {svc.startingAt ? <p className="t-small"><span className="t-mute">Starting at</span> {svc.startingAt}</p> : <span />}
              <a className="t-small link-line services__book" href={bookingHref(svc.bookingUrl)} target="_blank" rel="noopener noreferrer" data-cursor="book">
                Book this <span aria-hidden="true">→</span><span className="sr-only">: {svc.name}</span>
              </a>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
