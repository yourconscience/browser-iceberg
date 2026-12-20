// A small QR encoder: byte mode, error correction L, versions 1 to 9, mask 0. Enough for an address.
const ECC = [0, 7, 10, 15, 20, 26, 18, 20, 24, 30];
const BLOCKS = [0, 1, 1, 1, 1, 1, 2, 2, 2, 2];
const TOTAL = [0, 26, 44, 70, 100, 134, 172, 196, 242, 292];
const ALIGN: number[][] = [[], [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46]];

const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x = x & 128 ? (x << 1) ^ 0x11d : x << 1; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a: number, b: number) => (a && b ? EXP[LOG[a] + LOG[b]] : 0);

function rs(data: number[], n: number) {
  let gen = [1];
  for (let i = 0; i < n; i++) { const g = new Array(gen.length + 1).fill(0); gen.forEach((c, j) => { g[j] ^= c; g[j + 1] ^= mul(c, EXP[i]); }); gen = g; }
  const r = [...data, ...new Array(n).fill(0)];
  for (let i = 0; i < data.length; i++) { const c = r[i]; if (c) gen.forEach((g, j) => (r[i + j] ^= mul(g, c))); }
  return r.slice(data.length);
}

export function qr(text: string): boolean[][] {
  let bytes = [...new TextEncoder().encode(text)];
  const cap = (v: number) => TOTAL[v] - ECC[v] * BLOCKS[v];
  if (bytes.length > cap(9) - 2) bytes = bytes.slice(0, cap(9) - 2);
  let v = 1;
  while (cap(v) - 2 < bytes.length) v++;
  const bits: number[] = [];
  const put = (x: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((x >> i) & 1); };
  put(4, 4); put(bytes.length, 8); bytes.forEach((b) => put(b, 8));
  put(0, Math.min(4, cap(v) * 8 - bits.length));
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let p = 0xec; data.length < cap(v); p ^= 0xec ^ 0x11) data.push(p);
  const nb = BLOCKS[v], short = Math.floor(data.length / nb), longs = data.length % nb;
  const ds: number[][] = [];
  for (let i = 0, at = 0; i < nb; i++) { const n = short + (i >= nb - longs ? 1 : 0); ds.push(data.slice(at, at + n)); at += n; }
  const es = ds.map((d) => rs(d, ECC[v]));
  const out: number[] = [];
  for (let i = 0; i <= short; i++) ds.forEach((d) => { if (i < d.length) out.push(d[i]); });
  for (let i = 0; i < ECC[v]; i++) es.forEach((e) => out.push(e[i]));

  const N = 17 + 4 * v;
  const g: (boolean | null)[][] = Array.from({ length: N }, () => new Array(N).fill(null));
  const set = (x: number, y: number, on: boolean) => { if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = on; };
  for (const [cx, cy] of [[3, 3], [N - 4, 3], [3, N - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(cx + x, cy + y, d !== 2 && d !== 4); }
  for (const ay of ALIGN[v]) for (const ax of ALIGN[v]) { if (g[ay][ax] !== null) continue; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(ax + x, ay + y, Math.max(Math.abs(x), Math.abs(y)) !== 1); }
  for (let i = 8; i < N - 8; i++) { g[6][i] ??= i % 2 === 0; g[i][6] ??= i % 2 === 0; }
  // Format bits for level L, mask 0; version bits from version 7.
  const fmt = 0x77c4, F = (i: number) => ((fmt >> i) & 1) === 1;
  for (let i = 0; i < 6; i++) set(8, i, F(i));
  set(8, 7, F(6)); set(8, 8, F(7)); set(7, 8, F(8));
  for (let i = 9; i < 15; i++) set(14 - i, 8, F(i));
  for (let i = 0; i < 8; i++) set(N - 1 - i, 8, F(i));
  for (let i = 8; i < 15; i++) set(8, N - 15 + i, F(i));
  set(8, N - 8, true);
  if (v >= 7) { let r = v; for (let i = 0; i < 12; i++) r = (r << 1) ^ ((r >> 11) * 0x1f25); const b = (v << 12) | r; for (let i = 0; i < 18; i++) { const on = ((b >> i) & 1) === 1, a = N - 11 + (i % 3), c = Math.floor(i / 3); set(a, c, on); set(c, a, on); } }
  let k = 0;
  for (let right = N - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let t = 0; t < N; t++) for (let j = 0; j < 2; j++) {
      const x = right - j, up = ((right + 1) & 2) === 0, y = up ? N - 1 - t : t;
      if (g[y][x] !== null) continue;
      const bit = k < out.length * 8 ? ((out[k >> 3] >> (7 - (k & 7))) & 1) === 1 : false;
      k++;
      g[y][x] = bit !== ((x + y) % 2 === 0);
    }
  }
  return g.map((r) => r.map((c) => !!c));
}
