// Period sounds, synthesised with Web Audio: no recordings, nothing copied. Silent unless the user
// turned sounds on (prefs.sound).
import { prefs } from "./prefs.svelte";

export type SoundName =
  | "click" | "click-retro" | "key" | "nav" | "error" | "modem" | "boot-next" | "boot-win" | "boot-mac" | "boot-linux"
  | "beep" | "whoosh" | "chime" | "done";

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
const live = new Set<AudioScheduledSourceNode>();

function ac() {
  if (!ctx) {
    ctx = new AudioContext();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  }
  if (ctx.state === "suspended") void ctx.resume();
  return ctx;
}

function tone(freq: number, start: number, dur: number, type: OscillatorType = "sine", vol = 0.2, glideTo?: number) {
  const c = ac();
  const o = c.createOscillator();
  const g = c.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, c.currentTime + start);
  if (glideTo) o.frequency.exponentialRampToValueAtTime(glideTo, c.currentTime + start + dur);
  g.gain.setValueAtTime(0, c.currentTime + start);
  g.gain.linearRampToValueAtTime(vol, c.currentTime + start + Math.min(0.01, dur / 4));
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  o.connect(g).connect(master!);
  o.start(c.currentTime + start);
  o.stop(c.currentTime + start + dur + 0.02);
  live.add(o);
  o.onended = () => live.delete(o);
}

function noise(start: number, dur: number, vol = 0.1, filter?: { type: BiquadFilterType; f: number; to?: number; q?: number }) {
  const c = ac();
  const len = Math.max(1, Math.floor(c.sampleRate * dur));
  const buf = c.createBuffer(1, len, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = buf;
  const g = c.createGain();
  g.gain.setValueAtTime(vol, c.currentTime + start);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + start + dur);
  let node: AudioNode = s;
  if (filter) {
    const f = c.createBiquadFilter();
    f.type = filter.type;
    f.Q.value = filter.q ?? 1;
    f.frequency.setValueAtTime(filter.f, c.currentTime + start);
    if (filter.to) f.frequency.exponentialRampToValueAtTime(filter.to, c.currentTime + start + dur);
    node = s.connect(f);
  }
  node.connect(g).connect(master!);
  s.start(c.currentTime + start);
  live.add(s);
  s.onended = () => live.delete(s);
}

const DTMF: Record<string, [number, number]> = {
  "1": [697, 1209], "2": [697, 1336], "3": [697, 1477], "4": [770, 1209], "5": [770, 1336], "6": [770, 1477],
  "7": [852, 1209], "8": [852, 1336], "9": [852, 1477], "0": [941, 1336],
};

const SOUNDS: Record<SoundName, () => void> = {
  click: () => tone(2200, 0, 0.025, "sine", 0.05),
  "click-retro": () => { tone(1400, 0, 0.012, "square", 0.05); noise(0, 0.015, 0.05, { type: "highpass", f: 3000 }); },
  key: () => noise(0, 0.012, 0.06, { type: "bandpass", f: 2500, q: 2 }),
  nav: () => { noise(0, 0.03, 0.08, { type: "bandpass", f: 1800, q: 3 }); tone(900, 0.005, 0.03, "triangle", 0.05); },
  error: () => { tone(220, 0, 0.18, "square", 0.08); tone(196, 0.2, 0.25, "square", 0.08); },
  beep: () => tone(880, 0, 0.12, "square", 0.06),
  done: () => tone(1320, 0, 0.06, "sine", 0.04),
  // A dial-up handshake: dial tone, seven digits, answer tone, then the training noise.
  modem: () => {
    tone(350, 0, 0.5, "sine", 0.07); tone(440, 0, 0.5, "sine", 0.07);
    [..."5550173"].forEach((d, i) => { const [a, b] = DTMF[d]; tone(a, 0.6 + i * 0.12, 0.08, "sine", 0.08); tone(b, 0.6 + i * 0.12, 0.08, "sine", 0.08); });
    tone(2100, 1.6, 0.7, "sine", 0.06);
    tone(980, 2.35, 0.25, "sine", 0.05); tone(1180, 2.35, 0.25, "sine", 0.05);
    noise(2.6, 0.5, 0.06, { type: "bandpass", f: 1800, to: 2400, q: 1.5 });
    tone(1650, 2.7, 0.35, "sawtooth", 0.025, 2300);
    noise(3.1, 0.9, 0.05, { type: "bandpass", f: 1200, to: 3000, q: 0.8 });
  },
  // Startup chords, written for this site: each family gets its own mood, none copies a real chime.
  "boot-next": () => [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, i * 0.09, 1.6 - i * 0.2, "sine", 0.06)),
  "boot-win": () => [392, 493.88, 587.33, 739.99, 987.77].forEach((f, i) => tone(f, i * 0.16, 1.8, "triangle", 0.045)),
  "boot-mac": () => [261.63, 329.63, 440, 523.25].forEach((f) => tone(f, 0, 1.8, "sine", 0.05)),
  "boot-linux": () => [440, 554.37, 659.25].forEach((f, i) => tone(f, i * 0.12, 0.6, "triangle", 0.05)),
  whoosh: () => noise(0, 0.45, 0.07, { type: "bandpass", f: 300, to: 3200, q: 0.7 }),
  // Two tones, like doors on an underground line, for travelling along the iceberg.
  chime: () => { tone(659.25, 0, 0.35, "sine", 0.06); tone(523.25, 0.32, 0.5, "sine", 0.06); },
};

export function play(name: SoundName) {
  if (!prefs.sound) return;
  try { SOUNDS[name](); } catch { /* audio unavailable */ }
}

export function stopAll() {
  for (const s of live) { try { s.stop(); } catch { /* already stopped */ } }
  live.clear();
}
