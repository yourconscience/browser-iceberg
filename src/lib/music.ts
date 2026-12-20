// Music for the iceberg, silent until the visitor turns it on. One theme, written for this site, sinks
// through the seven modes from the brightest to the darkest, one per depth: each level flattens one
// more note. The cursed look has its own tune, a cheerful stock jingle that rots like an old tape.
// Everything is synthesised while it plays: no recordings, nothing to download.
type Ctx = BaseAudioContext;
export type SceneId = `${"n" | "c"}${0 | 1 | 2 | 3 | 4 | 5 | 6}`;

const SEMI: Record<string, number> = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const hz = (n: string) => { const m = /^([A-G]#?)(\d)$/.exec(n)!; return 440 * 2 ** ((SEMI[m[1]] + 12 * (+m[2] + 1) - 69) / 12); };
const C4 = hz("C4");

// ---------- one-shot sounds, made once per context ----------
interface Samples { string: AudioBuffer; base: number; noise: AudioBuffer; room: AudioBuffer }
const made = new WeakMap<Ctx, Samples>();
function samples(c: Ctx): Samples {
  const had = made.get(c);
  if (had) return had;
  const sr = c.sampleRate;
  // A plucked string: noise going round a short loop that softens it on every turn.
  const P = Math.round(sr / C4), ring = new Float32Array(P), string = c.createBuffer(1, sr * 1.6, sr), d = string.getChannelData(0);
  for (let i = 0; i < P; i++) ring[i] = Math.random() * 2 - 1;
  for (let k = 0; k < 2; k++) for (let i = 0; i < P; i++) ring[i] = (ring[i] + ring[(i + 1) % P]) / 2;
  for (let i = 0; i < d.length; i++) { const p = i % P; d[i] = ring[p] * 1.6 * Math.min(1, (d.length - i) / 2000); ring[p] = 0.4975 * (ring[p] + ring[(p + 1) % P]); }
  const noise = c.createBuffer(1, sr * 4, sr), n = noise.getChannelData(0);
  for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1;
  const room = c.createBuffer(2, sr * 3.4, sr);
  for (let ch = 0; ch < 2; ch++) { const r = room.getChannelData(ch); let y = 0; for (let i = 0; i < r.length; i++) { const t = i / sr; y += (Math.random() * 2 - 1 - y) * (0.55 * Math.exp(-t * 1.1) + 0.06); r[i] = t < 0.012 ? 0 : y * Math.exp(-t * 2.1); } }
  const s = { string, base: sr / (P + 0.5), noise, room };
  made.set(c, s);
  return s;
}

// ---------- a band: the instruments of one scene and what its sound goes through ----------
interface Fx { vol: number; lp?: number; hp?: number; drive?: number; crush?: number; wow?: number; echo?: [time: number, back: number, mix: number] }
class Band {
  readonly in: GainNode; readonly out: GainNode; readonly wet: GainNode;
  private beds: AudioScheduledSourceNode[] = [];
  /** Playing speed of the tape: every pitch goes through it. */
  rate = 1;
  constructor(readonly c: Ctx, private s: Samples, to: AudioNode, room: AudioNode, fx: Fx) {
    this.in = c.createGain(); this.out = c.createGain(); this.wet = c.createGain();
    this.out.gain.value = 0; this.in.gain.value = 1;
    const chain: AudioNode[] = [this.in];
    const curve = (f: (x: number) => number) => { const w = c.createWaveShaper(), a = new Float32Array(2049); for (let i = 0; i < a.length; i++) a[i] = f(i / 1024 - 1); w.curve = a; return w; };
    const filter = (type: BiquadFilterType, f: number) => { const b = c.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = 0.6; return b; };
    if (fx.wow) { const d = c.createDelay(0.1); d.delayTime.value = 0.03; for (const [f, a] of [[0.7, 0.004], [5.1, 0.0004]]) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.value = a * fx.wow; o.connect(g).connect(d.delayTime); o.start(); this.beds.push(o); } chain.push(d); }
    if (fx.drive) chain.push(curve((x) => Math.tanh(x * fx.drive!) / Math.tanh(fx.drive!)));
    if (fx.crush) chain.push(curve((x) => Math.round(x * fx.crush!) / fx.crush!));
    if (fx.hp) chain.push(filter("highpass", fx.hp));
    if (fx.lp) chain.push(filter("lowpass", fx.lp), filter("lowpass", fx.lp));
    const vol = c.createGain(); vol.gain.value = fx.vol; chain.push(vol);
    chain.reduce((a, b) => a.connect(b)); vol.connect(this.out);
    if (fx.echo) { const [t, back, mix] = fx.echo, d = c.createDelay(2), f = c.createGain(), m = c.createGain(), l = filter("lowpass", 2600); d.delayTime.value = t; f.gain.value = back; m.gain.value = mix; vol.connect(d); d.connect(l).connect(f).connect(d); l.connect(m).connect(this.out); }
    // The way to the room fades together with the band itself.
    this.wet.gain.value = fx.vol; this.gate = c.createGain(); this.gate.gain.value = 0;
    this.wet.connect(this.gate).connect(room); this.out.connect(to);
  }
  private gate: GainNode;
  fade(to: number, t: number, sec: number) { for (const g of [this.out.gain, this.gate.gain]) { g.cancelScheduledValues(t); g.setTargetAtTime(to, t, sec / 3); } }
  end(t: number) { for (const b of this.beds) try { b.stop(t); } catch { /* already stopped */ } setTimeout(() => { this.out.disconnect(); this.gate.disconnect(); }, 400); }

  private put(src: AudioNode, g: GainNode, pan: number, send: number) {
    src.connect(g);
    let n: AudioNode = g;
    if (pan) { const p = this.c.createStereoPanner(); p.pan.value = pan; g.connect(p); n = p; }
    n.connect(this.in);
    if (send) { const s = this.c.createGain(); s.gain.value = send; n.connect(s).connect(this.wet); }
  }
  /** A tone that dies away (hit) or is held and let go. */
  tone(type: OscillatorType, f: number, t: number, dur: number, v: number, o: { a?: number; hold?: boolean; pan?: number; send?: number; det?: number; to?: number; vib?: number } = {}) {
    const c = this.c, s = c.createOscillator(), g = c.createGain(), a = o.a ?? 0.004;
    s.type = type; s.frequency.setValueAtTime(f * this.rate, t); if (o.to) s.frequency.exponentialRampToValueAtTime(o.to * this.rate, t + dur); if (o.det) s.detune.value = o.det;
    if (o.vib) { const l = c.createOscillator(), m = c.createGain(); l.frequency.value = 5.4; m.gain.setValueAtTime(0, t); m.gain.linearRampToValueAtTime(o.vib, t + 0.25); l.connect(m).connect(s.detune); l.start(t); l.stop(t + dur); }
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a);
    if (o.hold) { const r = Math.min(dur * 0.4, 0.9); g.gain.setValueAtTime(v, Math.max(t + a, t + dur - r)); g.gain.linearRampToValueAtTime(0, t + dur); } else g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    this.put(s, g, o.pan ?? 0, o.send ?? 0); s.start(t); s.stop(t + dur + 0.02);
  }
  /** Filtered noise: shakers, splashes, air. */
  hiss(t: number, dur: number, v: number, type: BiquadFilterType, f: number, o: { q?: number; to?: number; pan?: number; send?: number; a?: number } = {}) {
    const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), a = o.a ?? 0.002;
    s.buffer = this.s.noise; s.loop = true; b.type = type; b.Q.value = o.q ?? 0.8; b.frequency.setValueAtTime(f, t); if (o.to) b.frequency.exponentialRampToValueAtTime(o.to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(b); this.put(b, g, o.pan ?? 0, o.send ?? 0); s.start(t, Math.random() * 3); s.stop(t + dur + 0.02);
  }
  /** Noise that never stops and swells slowly: wind, waves, the weight of the water. */
  bed(type: BiquadFilterType, f: number, q: number, v: number, hzSwell: number, swell: number) {
    const c = this.c, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), l = c.createOscillator(), m = c.createGain(), m2 = c.createGain();
    s.buffer = this.s.noise; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = v; l.frequency.value = hzSwell; m.gain.value = v * swell; m2.gain.value = f * swell * 0.4;
    l.connect(m).connect(g.gain); l.connect(m2).connect(b.frequency); s.connect(b).connect(g).connect(this.in); s.start(); l.start(); this.beds.push(s, l);
  }
  hum(f: number, v: number, det = 0) { const o = this.c.createOscillator(), g = this.c.createGain(); o.frequency.value = f; o.detune.value = det; g.gain.value = v; o.connect(g).connect(this.in); o.start(); this.beds.push(o); }
  string(f: number, t: number, v: number, pan = 0, send = 0) { const s = this.c.createBufferSource(), g = this.c.createGain(); s.buffer = this.s.string; s.playbackRate.value = (f * this.rate) / this.s.base; g.gain.value = v; this.put(s, g, pan, send); s.start(t); }
  mallet(f: number, t: number, v: number, pan = 0, send = 0.4, dur = 1.5) { this.tone("sine", f, t, dur, v, { pan, send }); this.tone("sine", f * 2, t, dur * 0.4, v * 0.3, { pan, send }); this.tone("sine", f * 4.02, t, dur * 0.16, v * 0.12, { pan }); }
  pad(fs: number[], t: number, dur: number, v: number, cut: number, a = 0.8) {
    const c = this.c, b = c.createBiquadFilter(), g = c.createGain(); b.type = "lowpass"; b.frequency.value = cut; b.Q.value = 0.4;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v / fs.length, t + a); g.gain.setValueAtTime(v / fs.length, t + dur - 0.1); g.gain.linearRampToValueAtTime(0, t + dur + a);
    for (const f of fs) for (const [det, pan] of [[-6, -0.5], [6, 0.5]]) { const o = c.createOscillator(), p = c.createStereoPanner(); o.type = "sawtooth"; o.frequency.value = f * this.rate; o.detune.value = det; p.pan.value = pan; o.connect(p).connect(b); o.start(t); o.stop(t + dur + a + 0.05); }
    this.put(b, g, 0, 0.5);
  }
  bass(f: number, t: number, dur: number, v: number) { this.tone("sine", f, t, dur, v, { a: 0.012 }); this.tone("triangle", f, t, dur * 0.8, v * 0.35, { a: 0.012 }); }
  kick(t: number, v: number, f = 46) { this.tone("sine", f * 2.6, t, 0.09, v * 0.7, { to: f }); this.tone("sine", f, t, 0.26, v); }
  clap(t: number, v: number) { for (const o of [0, 0.011, 0.023]) this.hiss(t + o, o ? 0.16 : 0.03, v, "bandpass", 1700, { q: 0.9, send: 0.2 }); }
  hat(t: number, v: number, pan = 0.2) { this.hiss(t, 0.045, v, "highpass", 7600, { pan }); }
  whistle(f: number, t: number, dur: number, v: number) { this.tone("sine", f, t, dur, v, { a: 0.03, hold: true, vib: 14, send: 0.25, pan: -0.15 }); this.hiss(t, dur, v * 0.1, "bandpass", f * 2, { q: 4, a: 0.04 }); }
}

// ---------- the theme and its seven lights ----------
/** Lydian, Ionian, Mixolydian, Dorian, Aeolian, Phrygian, Locrian: from the sun to the seabed. */
const MODES = [[0, 2, 4, 6, 7, 9, 11], [0, 2, 4, 5, 7, 9, 11], [0, 2, 4, 5, 7, 9, 10], [0, 2, 3, 5, 7, 9, 10], [0, 2, 3, 5, 7, 8, 10], [0, 1, 3, 5, 7, 8, 10], [0, 1, 3, 5, 6, 8, 10]];
/** The root of each bar's chord, as a degree of the mode. */
const ROOTS = [[0, 4, 5, 1], [0, 4, 5, 3], [0, 6, 3, 0], [0, 3, 6, 4], [0, 5, 3, 4], [0, 1, 6, 0], [0, 0, 0, 0]];
/** Four bars: [sixteenth, degree]. */
const THEME = [[[0, 4], [4, 7], [6, 8], [8, 9]], [[0, 8], [6, 6], [8, 4]], [[0, 7], [4, 9], [6, 11], [8, 9], [12, 7]], [[0, 5], [6, 7], [8, 5], [12, 4]]];
const deg = (m: number, d: number) => C4 * 2 ** ((MODES[m][((d % 7) + 7) % 7] + 12 * Math.floor(d / 7)) / 12);
const chord = (m: number, bar: number, n = 4) => { const r = ROOTS[m][bar % 4]; return Array.from({ length: n }, (_, i) => deg(m, r + i * 2 - (r > 3 ? 7 : 0))); };
const root = (m: number, bar: number) => { const r = ROOTS[m][bar % 4]; return deg(m, r - (r > 3 ? 14 : 7)) / 2; };
const rnd = (a: number, b: number) => a + Math.random() * (b - a);

interface Scene { bpm: number; fx: Fx; start?(k: Band): void; step(k: Band, bar: number, s: number, t: number, d: number): void }
const theme = (k: Band, m: number, bar: number, s: number, f: (hz: number, k: Band) => void) => { for (const [at, g] of THEME[bar % 4]) if (at === s) f(deg(m, g), k); };

const NORMAL: Scene[] = [
  // Above the water: strings in the sun, wind, a gull now and then.
  { bpm: 88, fx: { vol: 1.5 }, start: (k) => k.bed("bandpass", 620, 0.5, 0.016, 0.09, 0.7),
    step(k, bar, s, t, d) {
      const c = chord(0, bar);
      if ([0, 6, 8, 14].includes(s)) (s % 8 ? [...c].reverse() : c).forEach((f, i) => k.string(f, t + i * 0.014, s ? 0.1 : 0.15, i * 0.2 - 0.3, 0.12));
      if (s === 0) k.bass(root(0, bar) * 2, t, d * 7, 0.1);
      if (bar % 8 < 6) theme(k, 0, bar, s, (f) => k.mallet(f * 2, t, 0.085, 0.25));
      if (s === 10 && bar % 8 === 7) for (let i = 0; i < 3; i++) k.tone("sine", 1500, t + i * 0.34, 0.26, 0.012, { to: 980, a: 0.05, pan: 0.6, send: 0.8 });
    } },
  // The surface: the same tune starts to walk.
  { bpm: 88, fx: { vol: 1.7 }, start: (k) => k.bed("lowpass", 520, 0.3, 0.03, 0.11, 0.6),
    step(k, bar, s, t, d) {
      const c = chord(1, bar);
      if (s === 0) k.pad(c, t, d * 16, 0.075, 1500, 0.4);
      if (s === 0 || s === 8 || (s === 11 && bar % 2)) k.kick(t, 0.2);
      if (s % 4 === 2) k.hat(t, 0.035); else if (s % 2 === 0 && s) k.hat(t, 0.014, -0.3);
      if ([0, 6, 10].includes(s)) k.bass(root(1, bar) * 2, t, d * (s ? 3 : 5), 0.15);
      if (s % 8 === 4) c.slice(1).forEach((f, i) => k.string(f * 2, t + i * 0.01, 0.055, 0.35 - i * 0.2, 0.2));
      if (bar % 8 !== 7) theme(k, 1, bar, s, (f) => k.mallet(f * 2, t, 0.08, -0.2));
    } },
  // Below the waterline: wide, slow, with bubbles.
  { bpm: 80, fx: { vol: 1.45, lp: 3200 }, start: (k) => k.bed("lowpass", 240, 0.5, 0.07, 0.07, 0.6),
    step(k, bar, s, t, d) {
      if (s === 0) { k.pad(chord(2, bar), t, d * 16, 0.12, 850); k.kick(t, 0.16, 40); k.bass(root(2, bar) * 2, t, d * 12, 0.16); }
      theme(k, 2, bar, s, (f) => k.mallet(f, t, 0.1, rnd(-0.4, 0.4), 0.9, 2.4));
      if (s % 5 === 3 && Math.random() < 0.28) { const f = rnd(420, 1100); for (let i = 0; i < 2 + Math.random() * 3; i++) k.tone("sine", f * (1 + i * 0.12), t + i * 0.07, 0.07, 0.022, { to: f * (1.5 + i * 0.15), pan: rnd(-0.7, 0.7), send: 0.6 }); }
    } },
  // Arc's heirs: one arpeggio and its copies, each a little quieter.
  { bpm: 84, fx: { vol: 1.5, echo: [(60 / 84) * 0.75, 0.62, 0.55] },
    step(k, bar, s, t, d) {
      const c = chord(3, bar, 5);
      if (s === 0) { k.pad(c.slice(0, 4), t, d * 16, 0.09, 1100); k.bass(root(3, bar) * 2, t, d * 14, 0.15); }
      if (s < 8 || bar % 4 === 3) k.tone("triangle", c[[0, 2, 1, 3, 2, 4, 3, 1][s % 8]] * 2, t, 0.34, 0.075, { pan: ((s % 4) - 1.5) * 0.35, send: 0.3 });
      if (bar % 8 > 3) theme(k, 3, bar, s, (f) => k.mallet(f, t, 0.075, 0.3, 0.7, 1.8));
    } },
  // The deep: a low version of the theme and sparks that answer it.
  { bpm: 70, fx: { vol: 1.15 }, start: (k) => { k.bed("lowpass", 150, 0.6, 0.12, 0.05, 0.6); k.hum(hz("C2"), 0.05); },
    step(k, bar, s, t, d) {
      if (s === 0) { k.pad(chord(4, bar).map((f) => f / 2), t, d * 16, 0.16, 520, 1.4); k.bass(root(4, bar) * 2, t, d * 15, 0.13); }
      theme(k, 4, bar, s, (f) => k.tone("sine", f / 2, t, 2.6, 0.11, { a: 0.05, send: 0.9 }));
      if (s % 3 === 1 && Math.random() < 0.16) k.mallet(deg(4, [0, 2, 4, 6, 7][Math.floor(Math.random() * 5)]) * 4, t, 0.018, rnd(-0.8, 0.8), 1.4, 1.6);
    } },
  // The abyss: an old machine still playing the tune to itself.
  { bpm: 70, fx: { vol: 1.55, lp: 2100, crush: 40 }, start: (k) => { k.bed("bandpass", 120, 0.8, 0.14, 0.04, 0.5); k.hum(60, 0.012); },
    step(k, bar, s, t, d) {
      const c = chord(5, bar, 3);
      if (s === 0) { k.pad(c.map((f) => f / 2), t, d * 16, 0.12, 380, 1.2); k.bass(root(5, bar) * 2, t, d * 14, 0.15); }
      if (s % 4 === 0) for (let i = 0; i < 3; i++) k.tone("square", c[i], t + i * d * 0.5, d * 0.5, 0.02, { pan: i * 0.3 - 0.3, send: 0.25 });
      theme(k, 5, bar, s, (f) => k.tone("square", f, t, 0.5, 0.032, { send: 0.5 }));
      if (bar % 8 === 5 && s === 8) for (let i = 0; i < 14; i++) k.tone("sine", [1200, 2200, 1650][i % 3], t + i * 0.045, 0.045, 0.012, { pan: 0.5, send: 0.5 });
    } },
  // The seabed: a drone, a heart, a ping that comes back. The theme is almost gone.
  { bpm: 54, fx: { vol: 1.25, lp: 2600 }, start: (k) => { k.bed("lowpass", 90, 0.7, 0.3, 0.03, 0.5); k.hum(hz("C2") / 2, 0.08); k.hum(hz("C2"), 0.07, 9); k.hum(hz("C3"), 0.022, -7); k.hum(hz("F#3"), 0.009); },
    step(k, bar, s, t) {
      if (s === 0) k.kick(t, 0.2, 36); if (s === 3) k.kick(t, 0.12, 34);
      if (s === 0 && bar % 2 === 0) k.pad([hz("C3"), hz("F#3"), hz("A#3")], t, 6.5, 0.1, 430, 2.4);
      if (s === 8 && bar % 2 === 0) k.tone("sine", 1046.5, t, 2.2, 0.026, { send: 2.2, pan: 0.3 });
      if (bar % 4 > 1) theme(k, 6, bar % 4 === 2 ? 0 : 1, s, (f) => k.tone("sine", f / 2, t, 3.2, 0.05, { a: 0.2, send: 1.6 }));
    } },
];

// ---------- the cursed tune ----------
const JCH = [["C4", "E4", "G4", "C5"], ["G3", "D4", "G4", "B4"], ["A3", "E4", "A4", "C5"], ["F3", "C4", "F4", "A4"]];
const JMEL: [number, string, number][] = [[0, "G5", 2], [2, "E5", 2], [4, "G5", 3], [7, "A5", 1], [8, "G5", 4], [12, "D5", 2], [14, "E5", 2], [16, "C5", 2], [18, "E5", 2], [20, "A5", 3], [23, "G5", 1], [24, "F5", 4], [28, "E5", 2], [30, "D5", 2]];
function jingle(rate: number, fx: Fx, start?: (k: Band) => void, extra?: Scene["step"]): Scene {
  return { bpm: 120 * rate, fx, start: (k) => { k.rate = rate; start?.(k); },
    step(k, bar, s, t, d) {
      for (const h of [0, 8]) {
        const c = JCH[(bar * 2 + h / 8) % 4], q = s - h;
        if ([0, 2, 4, 5, 6].includes(q)) (q % 4 ? [...c].reverse() : c).forEach((n, i) => k.string(hz(n), t + i * 0.009, q % 4 ? 0.09 : 0.13, i * 0.2 - 0.3, 0.06));
        if (q === 0) { k.bass(hz(c[0]) / 2, t, d * 4, 0.16); k.kick(t, 0.2); }
        if (q === 4) { k.bass(hz(c[0]) * 0.75, t, d * 3, 0.12); k.clap(t, 0.1); }
        if (q === 2 || q === 6) k.hat(t, 0.04);
      }
      for (const [at, n, len] of JMEL) if (at === (bar % 2) * 16 + s && bar % 8 < 6) k.whistle(hz(n), t, len * d * 0.95, 0.06);
      extra?.(k, bar, s, t, d);
    } };
}
const CURSED: Scene[] = [
  jingle(1, { vol: 1 }),
  jingle(0.95, { vol: 0.85, wow: 0.5, lp: 6000 }),
  jingle(0.86, { vol: 0.17, wow: 0.8, drive: 14, hp: 70 }),
  jingle(0.76, { vol: 0.66, wow: 1, lp: 3800, echo: [0.37, 0.72, 0.8] }),
  jingle(0.62, { vol: 0.65, wow: 1.4, hp: 420, lp: 1700, crush: 24 }, (k) => { k.hum(50, 0.05); k.hum(450, 0.012); k.bed("highpass", 2000, 0.5, 0.02, 0.2, 0.3); }, (k, bar, s, t) => { if (bar % 4 === 3 && s % 8 === 0) k.tone("sine", 1000 / k.rate, t, 0.1, 0.03); }),
  jingle(0.45, { vol: 1.1, wow: 2.2, lp: 950, crush: 12 }, (k) => k.bed("lowpass", 130, 0.6, 0.16, 0.05, 0.5), (k, bar, s, t) => { if (s === 0) k.pad([hz("A#2"), hz("B2"), hz("F3")].map((f) => f / k.rate), t, 1.6, 0.06, 420, 0.8); }),
  { bpm: 52, fx: { vol: 1, lp: 1500 }, start: (k) => { k.rate = 0.2; k.bed("lowpass", 90, 0.7, 0.34, 0.03, 0.6); k.hum(41.2, 0.09); k.hum(43.1, 0.08); k.hum(82.6, 0.05); k.hum(123.6, 0.02); k.hum(131, 0.014); },
    step(k, bar, s, t, d) { const r = k.rate; k.rate = 1; if (s === 0) k.kick(t, 0.26, 37); if (s === 3) k.kick(t, 0.16, 35); k.rate = r; if (bar % 2 === 0 && s % 4 === 0) k.whistle(hz(["G5", "E5", "D5", "C5"][s / 4]), t, d * 4, 0.11); if (bar % 4 === 3 && s === 4) k.pad([hz("E2"), hz("F2"), hz("B2")].map((f) => f / k.rate), t, 3, 0.1, 420, 1.4); } },
];
const scene = (id: SceneId) => (id[0] === "n" ? NORMAL : CURSED)[+id[1]];

/** Plays scenes into any context: the page's, or an offline one for checks. */
export class Player {
  private room: ConvolverNode;
  private list: { id: SceneId; s: Scene; k: Band; gone: number }[] = [];
  private step = 0;
  private at = -1;
  constructor(private c: Ctx, private to: AudioNode) { this.room = c.createConvolver(); this.room.buffer = samples(c).room; const g = c.createGain(); g.gain.value = 0.5; this.room.connect(g).connect(to); }
  get id() { return this.list.find((x) => !x.gone)?.id ?? null; }
  /** Cross-fades to a scene; null fades everything out. */
  select(id: SceneId | null, now: number, sec = 2.4) {
    if (this.id === id) return;
    for (const x of this.list) if (!x.gone) { x.k.fade(0, now, sec); x.gone = now + sec * 2; }
    if (!id) return;
    const s = scene(id), k = new Band(this.c, samples(this.c), this.to, this.room, s.fx);
    s.start?.(k); k.fade(1, now, sec * 0.7); this.list.push({ id, s, k, gone: 0 });
    if (this.at < now) { this.at = now + 0.06; this.step = Math.ceil(this.step / 16) * 16; }
  }
  /** Writes down every note up to the given time. */
  run(until: number) {
    for (const x of this.list.filter((x) => x.gone && x.gone < until - 0.5)) { x.k.end(until); this.list.splice(this.list.indexOf(x), 1); }
    const main = this.list.find((x) => !x.gone) ?? this.list[0];
    if (!main) return;
    while (this.at < until) {
      const d = 15 / main.s.bpm;
      for (const x of this.list) if (!x.gone || x.gone - 2 > this.at) x.s.step(x.k, this.step >> 4, this.step & 15, this.at, d);
      this.at += d; this.step++;
    }
  }
}

// ---------- on the page ----------
let ctx: AudioContext | null = null, out: GainNode | null = null, player: Player | null = null, meter: AnalyserNode | null = null, timer = 0, want: SceneId | null = null, hushed = false;
let data: Uint8Array<ArrayBuffer> | null = null;
function update() {
  if (!ctx || !player || !out) return;
  const on = !hushed && !document.hidden;
  // The room keeps ringing after the last note: the master fades with it, so the stop is never heard as a click.
  out.gain.cancelScheduledValues(ctx.currentTime); out.gain.setTargetAtTime(on && want ? 0.9 : 0, ctx.currentTime, on && want ? 0.1 : 0.13);
  player.select(on ? want : null, ctx.currentTime, on && want ? 2.4 : 0.5);
  if (on && want) { if (ctx.state === "suspended") void ctx.resume(); if (!timer) timer = window.setInterval(() => player!.run(ctx!.currentTime + (document.hidden ? 1.2 : 0.35)), 70); }
  else if (timer) { clearInterval(timer); timer = 0; const c = ctx; setTimeout(() => { if (!timer) void c.suspend(); }, 900); }
}
const unlock = () => { if (want && !ctx) boot(); update(); };
function boot() {
  ctx = new AudioContext({ latencyHint: "playback" });
  const comp = ctx.createDynamicsCompressor(); out = ctx.createGain(); out.gain.value = 0; comp.threshold.value = -16; comp.ratio.value = 3; comp.attack.value = 0.02; comp.release.value = 0.3;
  meter = ctx.createAnalyser(); meter.fftSize = 256; meter.smoothingTimeConstant = 0.6; data = new Uint8Array(meter.frequencyBinCount);
  out.connect(comp).connect(meter).connect(ctx.destination); player = new Player(ctx, out);
  document.addEventListener("visibilitychange", update);
  // A phone's ring switch should not mute music that was asked for.
  try { (navigator as any).audioSession && ((navigator as any).audioSession.type = "playback"); } catch { /* not there */ }
}
/** Which scene should sound; null is silence. The sound starts after a tap or a key, as browsers demand. */
export function music(id: SceneId | null) {
  if (id === want) return;
  want = id;
  if (want && !ctx) { if (navigator.userActivation?.hasBeenActive) boot(); else { for (const e of ["pointerup", "keydown"]) addEventListener(e, unlock, { once: true }); return; } }
  update();
}
/** Another sound has the floor, like the video. */
export function hush(on: boolean) { hushed = on; update(); }
/** 0..1: how loud the low end is now, for the light. */
export function pulse(): number {
  if (!meter || !data || !timer) return 0;
  meter.getByteFrequencyData(data);
  return Math.max(0, (data[0] + data[1]) / 510 - 0.45) * 1.8;
}
