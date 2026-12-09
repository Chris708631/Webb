import * as THREE from "three";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { getMedia, textureSrc } from "@/components/Media";

/* Each photo is a flat plane that the vertex shader wraps onto a cylinder seen from inside. */
const vertex = /* glsl */ `
  uniform float uX, uRadius;
  uniform vec2 uSize;
  varying vec2 vUv;
  varying float vAngle;
  void main() {
    vUv = uv;
    float x = position.x * uSize.x + uX;
    float a = x / uRadius;
    vAngle = a;
    vec3 p = vec3(sin(a) * uRadius, position.y * uSize.y, (1.0 - cos(a)) * uRadius);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
  }
`;
const fragment = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uSize;
  uniform float uAlpha;
  varying vec2 vUv;
  varying float vAngle;
  void main() {
    vec2 q = abs((vUv - 0.5) * uSize) - uSize * 0.5 + 0.06;
    float corner = 1.0 - smoothstep(-0.004, 0.004, length(max(q, 0.0)) - 0.06);
    float shade = 1.0 - smoothstep(0.35, 1.1, abs(vAngle)) * 0.55;
    gl_FragColor = vec4(texture2D(uMap, vUv).rgb * shade, corner * uAlpha);
  }
`;

const HEIGHT = 3;
const GAP = 0.16;
const RADIUS = 7;
const FOV = 35;

export function mountWall({ section, canvas, names, onReady }: {
  section: HTMLElement;
  canvas: HTMLCanvasElement;
  names: readonly string[];
  onReady: (ready: boolean) => void;
}) {
  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch {
    return; // no WebGL: the strip stays
  }
  gsap.registerPlugin(ScrollTrigger);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 50);
  const geometry = new THREE.PlaneGeometry(1, 1, 24, 1);
  const loader = new THREE.TextureLoader();
  const state = { intro: 1, scroll: 0, drag: 0 };
  let dirty = true;
  let alive = true;
  let total = 0;

  const planes = names.map((name) => {
    const m = getMedia(name);
    const width = HEIGHT * (m ? m.width / m.height : 2 / 3);
    const material = new THREE.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: true,
      uniforms: {
        uMap: { value: null },
        uX: { value: 0 },
        uRadius: { value: RADIUS },
        uSize: { value: new THREE.Vector2(width, HEIGHT) },
        uAlpha: { value: 0 },
      },
    });
    const mesh = new THREE.Mesh(geometry, material);
    mesh.frustumCulled = false;
    mesh.visible = false;
    scene.add(mesh);
    const center = total + width / 2;
    total += width + GAP;
    loader.load(textureSrc(name, 800), (texture) => {
      if (!alive) return texture.dispose();
      texture.generateMipmaps = false;
      texture.minFilter = THREE.LinearFilter;
      material.uniforms.uMap.value = texture;
      mesh.visible = true;
      gsap.to(material.uniforms.uAlpha, { value: 1, duration: 0.5, onUpdate: () => { dirty = true; } });
      onReady(true);
    });
    return { mesh, material, center };
  });

  const render = () => {
    if (!dirty) return;
    dirty = false;
    const offset = state.scroll + state.drag - state.intro * 5;
    for (const p of planes) {
      // wrap around so the wall never runs out
      const x = ((((p.center - offset) % total) + total * 1.5) % total) - total / 2;
      p.material.uniforms.uX.value = x;
    }
    renderer.render(scene, camera);
  };
  gsap.ticker.add(render);

  const resize = () => {
    const { clientWidth: w, clientHeight: h } = canvas;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // wall fills the stage height on wide screens and steps back on narrow ones
    const fit = (HEIGHT * 1.3) / (2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)));
    camera.position.z = camera.aspect < 0.9 ? fit * 1.08 : fit;
    camera.updateProjectionMatrix();
    dirty = true;
  };
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);

  // The one authored moment: the wall sweeps into place, then scrolling turns it.
  const ctx = gsap.context(() => {
    gsap.to(state, { intro: 0, duration: 2.2, ease: "expo.out", onUpdate: () => { dirty = true; } });
    gsap.to(state, {
      scroll: 12,
      ease: "none",
      onUpdate: () => { dirty = true; },
      scrollTrigger: { trigger: section, start: () => `top ${document.querySelector<HTMLElement>(".header")?.offsetHeight ?? 0}px`, end: "+=110%", pin: true, scrub: 0.6 },
    });
  });

  // sideways drag; vertical swipes still scroll the page
  let last: number | null = null;
  const down = (e: PointerEvent) => { last = e.clientX; canvas.setPointerCapture(e.pointerId); };
  const move = (e: PointerEvent) => {
    if (last === null) return;
    state.drag -= (e.clientX - last) * (HEIGHT / canvas.clientHeight);
    last = e.clientX;
    dirty = true;
  };
  const up = () => { last = null; };
  canvas.addEventListener("pointerdown", down);
  canvas.addEventListener("pointermove", move);
  canvas.addEventListener("pointerup", up);
  canvas.addEventListener("pointercancel", up);

  return () => {
    alive = false;
    ctx.revert();
    gsap.ticker.remove(render);
    observer.disconnect();
    canvas.removeEventListener("pointerdown", down);
    canvas.removeEventListener("pointermove", move);
    canvas.removeEventListener("pointerup", up);
    canvas.removeEventListener("pointercancel", up);
    for (const p of planes) {
      (p.material.uniforms.uMap.value as THREE.Texture | null)?.dispose();
      p.material.dispose();
    }
    geometry.dispose();
    renderer.dispose();
    onReady(false);
  };
}
