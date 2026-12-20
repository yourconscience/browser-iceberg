// The iceberg is drawn around the browsers: a faceted block whose outline follows the rows of chips.
// Pure geometry: boxes in, SVG paths out. Deterministic, so it never jumps between redraws.
export interface Box { x: number; w: number; top: number; bot: number }
export interface Ice { W: number; H: number; water: number; outline: string; lit: [number, string][]; shade: [number, string][]; cracks: string }

const rnd = (seed: number) => { const x = Math.sin(seed * 9301 + 49297) * 233280; return x - Math.floor(x); };
type Pt = [number, number];
const f1 = (n: number) => n.toFixed(1);
const poly = (pts: Pt[]) => "M" + pts.map((p) => `${f1(p[0])} ${f1(p[1])}`).join("L") + "Z";

/** Columns of the facet grid, as fractions of the width. */
const COLS = [0, 0.2, 0.42, 0.6, 0.8, 1];

export function carve(boxes: Box[], water: number, W: number, H: number): Ice {
  const narrow = W < 820;
  const pad = narrow ? 8 : 40;
  const max = W / 2 - (narrow ? 2 : 4);
  const half = (w: number, more = 0) => Math.min(max, w / 2 + pad + more);

  // Key rows: y, half width, centre. Widest just under the water, like the real ones.
  const b0 = boxes[0];
  const peak = b0.top - (narrow ? 72 : 210);
  const keys: [number, number, number][] = [
    [peak, 0, b0.x + (narrow ? 22 : 46)],
    [peak + (b0.top - peak) * 0.4, half(b0.w) * 0.26, b0.x + (narrow ? 14 : 34)],
    [peak + (b0.top - peak) * 0.74, half(b0.w) * 0.5, b0.x + (narrow ? 8 : 14)],
    [b0.top + 6, half(b0.w) * (narrow ? 0.98 : 0.76), b0.x + (narrow ? 0 : 6)],
    [b0.top + (b0.bot - b0.top) * 0.45, half(b0.w, -6), b0.x],
    [water - 4, half(b0.w, narrow ? 8 : 26), b0.x],
  ];
  boxes.slice(1).forEach((b, i) => {
    const wide = i === 0 ? (narrow ? 8 : 40) : 0;
    keys.push([b.top - 6, half(b.w, wide), b.x], [b.bot + 10, half(b.w, wide + 6), b.x]);
  });
  const last = boxes[boxes.length - 1];
  keys.push([last.bot + 70, half(last.w) * 0.52, last.x - 10], [last.bot + 150, 0, last.x - 34]);

  // The grid of points: rows about 80 px apart, every inner point nudged.
  const rows: Pt[][] = [];
  for (let i = 0; i < keys.length; i++) {
    const [y1, h1, x1] = keys[i];
    const next = keys[i + 1];
    const steps = next ? Math.max(1, Math.round((next[0] - y1) / (narrow ? 70 : 84))) : 1;
    for (let s = 0; s < steps; s++) {
      const f = next ? s / steps : 0;
      const y = next ? y1 + (next[0] - y1) * f : y1;
      const hw = next ? h1 + (next[1] - h1) * f : h1;
      const cx = next ? x1 + (next[2] - x1) * f : x1;
      const r = rows.length;
      const free = hw > 40 ? 1 : 0;
      rows.push(COLS.map((c, k) => {
        const edge = k === 0 || k === COLS.length - 1;
        const jx = free * (rnd(r * 17 + k * 5 + 3) - 0.5) * (edge ? (narrow ? 12 : 44) : hw * 0.16);
        const jy = free * (rnd(r * 11 + k * 7 + 9) - 0.5) * (edge ? 22 : 46);
        const x = Math.max(cx - max, Math.min(cx + max, cx + (c * 2 - 1) * hw + jx));
        return [x, y + jy] as Pt;
      }));
    }
  }
  const N = COLS.length - 1;
  const outline = poly([...rows.map((r) => r[0]), ...rows.map((r) => r[N]).reverse()]);

  // Facets: light falls from the upper left, so the left faces are lit and the right ones are in
  // shade. Under water everything gets fainter. Grouped by strength to keep the SVG small.
  const lit = new Map<number, string[]>(), shade = new Map<number, string[]>();
  for (let r = 0; r < rows.length - 1; r++) {
    for (let k = 0; k < N; k++) {
      const a = rows[r][k], b = rows[r][k + 1], c = rows[r + 1][k + 1], d = rows[r + 1][k];
      const flip = rnd(r * 3 + k) > 0.5;
      const tris: Pt[][] = flip ? [[a, b, c], [a, c, d]] : [[a, b, d], [b, c, d]];
      tris.forEach((t, i) => {
        const y = (t[0][1] + t[1][1] + t[2][1]) / 3;
        const side = (k + 0.5) / N - 0.5;
        const v = side * 0.9 + (rnd(r * 29 + k * 13 + i * 7) - 0.5) * 0.7;
        const deep = y < water ? 1 : Math.max(0.32, 0.75 - (y - water) / 5200);
        const s = Math.round(Math.abs(v) * deep * 10) / 10;
        if (s < 0.1) return;
        const m = v > 0 ? shade : lit;
        (m.get(s) ?? m.set(s, []).get(s)!).push(poly(t));
      });
    }
  }
  const join = (m: Map<number, string[]>) => [...m].map(([s, d]) => [s, d.join("")] as [number, string]);

  // Long cracks running down from the lit edge.
  const cracks = Array.from({ length: narrow ? 6 : 10 }, (_, i) => {
    const r = 3 + Math.floor(rnd(i * 13 + 2) * (rows.length - 7));
    const p = [rows[r][1], rows[r + 1][2], rows[r + 2]?.[2], rows[r + 3]?.[i % 2 ? 3 : 1]].filter(Boolean) as Pt[];
    return "M" + p.map((q) => `${f1(q[0])} ${f1(q[1])}`).join("L");
  }).join("");
  return { W, H, water, outline, lit: join(lit), shade: join(shade), cracks };
}
