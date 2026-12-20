// Generative music for the sidebar players (Opera, Opera GX) and GX background music: short pieces
// written for this site and played by a Web Audio scheduler. They are silent unless the visitor turned
// sounds on; the player itself (track, progress, queue) runs either way. $lib/audio has only one-shot sounds.
import type { Sim } from "$lib/sim.svelte";
import { prefs } from "$lib/prefs.svelte";

export interface Track { id: string; ru: string; en: string; by: [string, string]; bpm: number; bars: number; color: [string, string]; chords: number[][]; wave: OscillatorType; drums: number; arp: number }
const n = (...x: number[]) => x;
export const TRACKS: Track[] = [
  { id: "drift", ru: "Дрейф", en: "Drift", by: ["Морж и торосы", "Walrus & the Hummocks"], bpm: 84, bars: 24, color: ["#7b5cff", "#ff6aa1"], chords: [n(45, 52, 57, 60), n(41, 48, 53, 57), n(48, 55, 60, 64), n(43, 50, 55, 59)], wave: "triangle", drums: 0.4, arp: 0.5 },
  { id: "aurora", ru: "Полярная ночь", en: "Polar Night", by: ["Тюлень", "Seal"], bpm: 70, bars: 20, color: ["#12b3a6", "#1a3f8f"], chords: [n(50, 57, 62, 65), n(46, 53, 58, 62), n(41, 48, 53, 57), n(48, 55, 60, 64)], wave: "sine", drums: 0, arp: 0.8 },
  { id: "modem", ru: "Модем занят", en: "Modem Busy", by: ["Пингвин", "Penguin"], bpm: 128, bars: 40, color: ["#ff8a3d", "#d4145a"], chords: [n(40, 47, 52, 55), n(43, 50, 55, 59), n(45, 52, 57, 60), n(38, 45, 50, 54)], wave: "square", drums: 1, arp: 1 },
  { id: "melt", ru: "Талая вода", en: "Meltwater", by: ["Чайка", "Gull"], bpm: 98, bars: 28, color: ["#3fa7f5", "#8ef0c8"], chords: [n(43, 50, 55, 59), n(48, 55, 60, 64), n(45, 52, 57, 60), n(50, 57, 62, 66)], wave: "triangle", drums: 0.6, arp: 0.7 },
];
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export class Music {
  on = $state(false);
  i = $state(0);
  /** Seconds into the track. */
  pos = $state(0);
  vol = $state(0.6);
  shuffle = $state(false);
  repeat = $state(false);
  /** 0..1: how busy the visitor is. Adaptive music adds layers with it. */
  energy = $state(0);
  adaptive: boolean;
  #ctx: AudioContext | null = null;
  #out: GainNode | null = null;
  #timer: ReturnType<typeof setInterval> | null = null;
  #beat = 0;
  #next = 0;
  #last = 0;
  constructor(_sim: Sim, adaptive = false, vol = 0.6) { this.adaptive = adaptive; this.vol = vol; }
  get track() { return TRACKS[this.i]; }
  get len() { return (this.track.bars * 4 * 60) / this.track.bpm; }

  play(i = this.i) {
    if (i !== this.i) { this.i = i; this.pos = 0; }
    this.on = true;
    this.#beat = Math.floor((this.pos * this.track.bpm) / 30);
    this.#next = 0;
    this.#last = performance.now();
    this.#timer ??= setInterval(() => this.#tick(), 90);
  }
  pause() { this.on = false; if (this.#timer) clearInterval(this.#timer); this.#timer = null; this.#out?.gain.setTargetAtTime(0, this.#ctx!.currentTime, 0.04); }
  toggle() { if (this.on) this.pause(); else this.play(); }
  go(i: number) { const was = this.on; this.i = (i + TRACKS.length) % TRACKS.length; this.pos = 0; if (was) this.play(); }
  next() { this.go(this.shuffle ? this.i + 1 + Math.floor(Math.random() * (TRACKS.length - 1)) : this.i + 1); }
  prev() { if (this.pos > 3) this.seek(0); else this.go(this.i - 1); }
  seek(s: number) { this.pos = s; this.#beat = Math.floor((s * this.track.bpm) / 30); this.#next = 0; }
  stir(d = 0.12) { this.energy = Math.min(1, this.energy + d); }
  destroy() { this.pause(); void this.#ctx?.close(); this.#ctx = null; }

  #tick() {
    const now = performance.now();
    this.pos += (now - this.#last) / 1000;
    this.#last = now;
    this.energy = Math.max(0, this.energy - 0.006);
    if (this.pos >= this.len) { if (this.repeat || this.adaptive) this.seek(0); else this.next(); }
    if (!prefs.sound) { this.#out?.gain.setTargetAtTime(0, this.#ctx!.currentTime, 0.04); return; }
    try { this.#sound(); } catch { /* no audio here */ }
  }
  #sound() {
    if (!this.#ctx) { this.#ctx = new AudioContext(); this.#out = this.#ctx.createGain(); this.#out.gain.value = 0; this.#out.connect(this.#ctx.destination); }
    const c = this.#ctx;
    if (c.state === "suspended") void c.resume();
    this.#out!.gain.setTargetAtTime(this.vol * 0.5, c.currentTime, 0.08);
    const step = 30 / this.track.bpm; // eighth notes
    if (this.#next < c.currentTime) this.#next = c.currentTime + 0.05;
    while (this.#next < c.currentTime + 0.25) { this.#notes(this.#next, this.#beat++, step); this.#next += step; }
  }
  #notes(t: number, b: number, step: number) {
    const tr = this.track, chord = tr.chords[Math.floor(b / 8) % 4], k = this.adaptive ? this.energy : 1;
    if (b % 8 === 0) chord.slice(1).forEach((m) => this.#tone(hz(m + 12), t, step * 7.6, "sine", 0.05, 0.3));
    if (b % 4 === 0) this.#tone(hz(chord[0]), t, step * 3, tr.wave === "square" ? "sawtooth" : "triangle", 0.13, 0.01);
    if ((!this.adaptive || k > 0.15) && (b * 7) % 10 < 10 * tr.arp) this.#tone(hz(chord[(b * 3) % 4] + (b % 5 === 0 ? 36 : 24)), t, step * 1.6, tr.wave, 0.035 + 0.02 * k, 0.005);
    if (tr.drums && k > 0.35) { if (b % 4 === 0) this.#kick(t, 0.28 * tr.drums); if (b % 8 === 4) this.#hat(t, 0.12, 0.09 * tr.drums); if (b % 2 === 1) this.#hat(t, 0.03, 0.05 * tr.drums); }
  }
  #tone(f: number, t: number, d: number, type: OscillatorType, v: number, attack: number) {
    const c = this.#ctx!, o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
    o.type = type; o.frequency.value = f; lp.type = "lowpass"; lp.frequency.value = 1800;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + attack); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(lp).connect(g).connect(this.#out!); o.start(t); o.stop(t + d + 0.05);
  }
  #kick(t: number, v: number) {
    const c = this.#ctx!, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(130, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.12);
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.18);
    o.connect(g).connect(this.#out!); o.start(t); o.stop(t + 0.2);
  }
  #hat(t: number, d: number, v: number) {
    const c = this.#ctx!, buf = c.createBuffer(1, Math.ceil(c.sampleRate * d), c.sampleRate), x = buf.getChannelData(0);
    for (let i = 0; i < x.length; i++) x[i] = (Math.random() * 2 - 1) * (1 - i / x.length);
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = buf; f.type = "highpass"; f.frequency.value = 6000; g.gain.value = v;
    s.connect(f).connect(g).connect(this.#out!); s.start(t);
  }
}
