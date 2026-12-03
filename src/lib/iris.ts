/**
 * 6-blade aperture geometry. The opening is a regular hexagon of circumradius r around (cx, cy).
 * Blade i is the region between the hexagon edge V_i→V_{i+1} and the extensions of edges i-1 and i
 * beyond their vertices — the six extensions never cross, so the blades tile everything outside
 * the opening with the pinwheel seams of a real iris. Works down to r = 0 (fully closed).
 */
export function irisBlades(cx: number, cy: number, r: number, rotation: number, far: number): string[] {
  const out: string[] = [];
  const step = Math.PI / 3;
  const V = (i: number) => {
    const a = rotation + i * step;
    return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
  };
  // direction of edge i (V_i -> V_{i+1}) for a regular hexagon: angle a_i + 120°
  const E = (i: number) => {
    const a = rotation + i * step + (2 * Math.PI) / 3;
    return [Math.cos(a), Math.sin(a)];
  };
  for (let i = 0; i < 6; i++) {
    const [ax, ay] = V(i);
    const [bx, by] = V(i + 1);
    const [ex, ey] = E(i);
    const [px, py] = E(i - 1);
    const pts = [
      [ax, ay],
      [bx, by],
      [bx + ex * far, by + ey * far],
      [ax + px * far, ay + py * far],
    ];
    out.push(pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" "));
  }
  return out;
}

/** radius at which the hexagon's inscribed circle clears every screen corner */
export function irisOpenRadius(cx: number, cy: number, w: number, h: number) {
  const d = Math.max(Math.hypot(cx, cy), Math.hypot(w - cx, cy), Math.hypot(cx, h - cy), Math.hypot(w - cx, h - cy));
  return d / Math.cos(Math.PI / 6) + 4;
}

/** the hexagonal opening itself (for the bone rim stroke), same vertices as irisBlades */
export function irisOpening(cx: number, cy: number, r: number, rotation: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 6; i++) {
    const a = rotation + (i * Math.PI) / 3;
    pts.push(`${(cx + r * Math.cos(a)).toFixed(1)},${(cy + r * Math.sin(a)).toFixed(1)}`);
  }
  return pts.join(" ");
}
