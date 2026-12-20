// Recognises a shape drawn with one stroke: the stroke is resampled, scaled and compared with saved
// ones point by point, with a small allowance for tilt. Closed shapes match from any starting point
// and in both directions, so a circle is a circle however it was drawn.
export type Pt = [number, number];
export interface Gesture { id: string; pts: Pt[]; /** "cmd:reload" or "url:wiki.ice/" */ act: string }
const N = 48;

export function norm(p: Pt[]): Pt[] {
  let len = 0;
  for (let i = 1; i < p.length; i++) len += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]);
  if (p.length < 2 || len < 1e-3) return [];
  const step = len / (N - 1), out: Pt[] = [p[0]];
  let d = 0, prev = p[0];
  for (let i = 1; i < p.length; ) {
    const s = Math.hypot(p[i][0] - prev[0], p[i][1] - prev[1]);
    if (d + s >= step && s > 0) { const t = (step - d) / s; prev = [prev[0] + t * (p[i][0] - prev[0]), prev[1] + t * (p[i][1] - prev[1])]; out.push(prev); d = 0; if (out.length >= N) break; }
    else { d += s; prev = p[i]; i++; }
  }
  while (out.length < N) out.push(p[p.length - 1]);
  const xs = out.map((q) => q[0]), ys = out.map((q) => q[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) || 1;
  const cx = xs.reduce((a, b) => a + b, 0) / N, cy = ys.reduce((a, b) => a + b, 0) / N;
  return out.map(([x, y]) => [Math.round(((x - cx) / size) * 1000) / 1000, Math.round(((y - cy) / size) * 1000) / 1000]);
}
const closed = (p: Pt[]) => Math.hypot(p[0][0] - p[N - 1][0], p[0][1] - p[N - 1][1]) < 0.3;
const turn = (p: Pt[], a: number): Pt[] => { const c = Math.cos(a), s = Math.sin(a); return p.map(([x, y]) => [x * c - y * s, x * s + y * c]); };
function dist(a: Pt[], b: Pt[], shift = 0, back = false) {
  let d = 0;
  for (let i = 0; i < N; i++) { const q = b[(((back ? N - 1 - i : i) + shift) % N + N) % N]; d += Math.hypot(a[i][0] - q[0], a[i][1] - q[1]); }
  return d / N;
}
/** Mean distance between two shapes; 0 is the same, more than 0.14 is another shape. */
export function compare(a: Pt[], b: Pt[]): number {
  if (a.length !== N || b.length !== N) return 1;
  let best = 1;
  for (const r of [-0.3, -0.15, 0, 0.15, 0.3]) {
    const t = turn(a, r);
    best = Math.min(best, dist(t, b));
    if (closed(a) && closed(b)) for (let s = 0; s < N; s += 3) best = Math.min(best, dist(t, b, s), dist(t, b, s, true));
  }
  return best;
}
export const LIMIT = 0.14;
export function recognise(p: Pt[], list: Gesture[]): { g: Gesture; d: number }[] {
  const a = norm(p);
  return list.map((g) => ({ g, d: compare(a, g.pts) })).sort((x, y) => x.d - y.d);
}
/** The line as an SVG path in a 100 by 100 box. */
export function path(p: Pt[]): string {
  if (!p.length) return "";
  const xs = p.map((q) => q[0]), ys = p.map((q) => q[1]), x0 = (Math.min(...xs) + Math.max(...xs)) / 2, y0 = (Math.min(...ys) + Math.max(...ys)) / 2;
  return "M" + p.map(([x, y]) => `${Math.round(50 + (x - x0) * 74)} ${Math.round(50 + (y - y0) * 74)}`).join("L");
}
const ring = Array.from({ length: 33 }, (_, i): Pt => [Math.sin((-i * Math.PI) / 16), -Math.cos((i * Math.PI) / 16)]);
const ess = Array.from({ length: 33 }, (_, i): Pt => { const t = i / 32; return t < 0.5 ? [0.5 + 0.32 * Math.cos(-0.5 - t * 8.2), 0.26 + 0.26 * Math.sin(-0.5 - t * 8.2)] : [0.5 + 0.32 * Math.cos(-1.5 + (t - 0.5) * 8.2), 0.76 + 0.26 * Math.sin(-1.5 + (t - 0.5) * 8.2)]; });
export const DEFAULTS: Gesture[] = ([
  ["ring", ring, "cmd:reload"], ["n", [[0, 1], [0, 0], [0.7, 1], [0.7, 0]], "cmd:newtab"], ["z", [[0, 0], [0.9, 0], [0, 1], [0.9, 1]], "cmd:close"],
  ["lt", [[0.6, 0], [0, 0.5], [0.6, 1]], "cmd:back"], ["gt", [[0, 0], [0.6, 0.5], [0, 1]], "cmd:fwd"], ["up", [[0, 0.8], [0.45, 0], [0.9, 0.8]], "cmd:top"], ["dn", [[0, 0], [0.45, 0.8], [0.9, 0]], "cmd:bottom"],
  ["w", [[0, 0], [0.28, 0.9], [0.55, 0.15], [0.82, 0.9], [1.1, 0]], "url:wiki.ice/"], ["s", ess, "cmd:search"],
] as [string, Pt[], string][]).map(([id, p, act]) => ({ id, pts: norm(p), act }));
