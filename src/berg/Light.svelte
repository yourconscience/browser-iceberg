<!-- The living light of every depth (light.ts). Decoration only: no canvas, no harm. -->
<script lang="ts">
  import { prefs } from "$lib/prefs.svelte";
  import { pulse } from "$lib/music";
  import { FRAG } from "./light";

  interface Props { tops: number[]; kinds: number[]; peak: [number, number, number]; paused: boolean }
  let { tops, kinds, peak, paused }: Props = $props();
  let canvas: HTMLCanvasElement;
  let draw: (() => void) | null = null;

  function setup(el: HTMLCanvasElement) {
    const gl = el.getContext("webgl", { alpha: false, antialias: false, depth: false, powerPreference: "low-power" });
    if (!gl) return null;
    const sh = (type: number, src: string) => { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(p, s); return s; };
    const p = gl.createProgram()!;
    sh(gl.VERTEX_SHADER, "attribute vec2 a; void main(){ gl_Position = vec4(a, 0., 1.); }"); const f = sh(gl.FRAGMENT_SHADER, FRAG);
    gl.bindAttribLocation(p, 0, "a"); gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) { console.warn("light:", gl.getShaderInfoLog(f)); return null; }
    gl.useProgram(p); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    const u: Record<string, WebGLUniformLocation | null> = {}, at = (n: string) => (u[n] ??= gl.getUniformLocation(p, n));
    return { gl, at };
  }

  $effect(() => {
    const g = setup(canvas);
    if (!g) return;
    const { gl, at } = g, coarse = matchMedia("(pointer: coarse)").matches, el = canvas;
    let px = coarse ? 0.5 : 0.6, gap = coarse ? 30 : 15, late = 16, seen = 0;
    let raf = 0, last = 0, t = 40, was = 0, aim: [number, number] | null = null, ptr = [innerWidth * 0.6, innerHeight * 0.55], beat = 0;
    const move = (e: PointerEvent) => { if (e.pointerType === "mouse") aim = [e.clientX, e.clientY]; };
    const one = () => {
      const w = innerWidth, h = innerHeight, y = scrollY;
      if (el.width !== Math.round(w * px) || el.height !== Math.round(h * px)) { el.width = Math.round(w * px); el.height = Math.round(h * px); gl.viewport(0, 0, el.width, el.height); }
      // With no mouse the lamp looks around by itself.
      const to = aim ?? [w * (0.5 + 0.3 * Math.sin(t * 0.31)), h * (0.56 + 0.2 * Math.sin(t * 0.23 + 1))];
      ptr = ptr.map((v, i) => v + (to[i] - v) * 0.12); beat += (pulse() - beat) * 0.35;
      const T = tops, k = kinds; if (T.length < 3) return;
      gl.uniform2f(at("uRes"), w, h); gl.uniform1f(at("uPx"), el.height / h); gl.uniform1f(at("uScroll"), y); gl.uniform1f(at("uT"), t); gl.uniform1i(at("uN"), k.length);
      gl.uniform1fv(at("uTop[0]"), [...T, ...Array(8 - T.length).fill(T[T.length - 1])]); gl.uniform1fv(at("uKind[0]"), [...k, ...Array(7 - k.length).fill(6)]);
      gl.uniform1f(at("uDark"), prefs.dark ? 1 : 0); gl.uniform1f(at("uCursed"), prefs.cursed ? 1 : 0); gl.uniform1f(at("uBeat"), beat); gl.uniform1f(at("uWide"), w > 820 ? 1 : 0);
      gl.uniform2f(at("uPtr"), ptr[0], ptr[1]); gl.uniform3f(at("uPeak"), ...peak); gl.uniform2f(at("uSun"), w > 820 ? w * 0.88 : w * 0.87, w > 820 ? (T[1] - T[0]) * 0.18 : T[1] - T[0] - 455);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    };
    // A weak graphics chip: first fewer pixels, then fewer frames.
    const ease = (ms: number) => {
      if (ms > 250) return; // the tab was away
      late += (ms - late) * 0.05;
      if (++seen < 50 || late < 25) return;
      if (px > 0.25) px *= 0.7; else gap = 48;
      seen = 0; late = 16;
    };
    let tick = 0;
    const loop = (now: number) => { raf = requestAnimationFrame(loop); if (tick) ease(now - tick); tick = now; if (now - last < gap) return; t += Math.min(0.1, (now - (was || now)) / 1000); was = now; last = now; one(); };
    draw = one;
    const run = () => { cancelAnimationFrame(raf); was = 0; if (paused) return; if (prefs.reducedMotion) { raf = requestAnimationFrame(one); } else raf = requestAnimationFrame(loop); };
    run();
    const still = () => { if (prefs.reducedMotion && !paused) { cancelAnimationFrame(raf); raf = requestAnimationFrame(one); } };
    addEventListener("pointermove", move, { passive: true }); addEventListener("scroll", still, { passive: true }); addEventListener("resize", still);
    return () => { cancelAnimationFrame(raf); draw = null; removeEventListener("pointermove", move); removeEventListener("scroll", still); removeEventListener("resize", still); };
  });
  // New geometry or a new look: a still picture has to be drawn again.
  $effect(() => { tops; kinds; peak; prefs.dark; prefs.cursed; if (prefs.reducedMotion && !paused) requestAnimationFrame(() => draw?.()); });
</script>

<canvas bind:this={canvas} aria-hidden="true"></canvas>

<style>
  canvas { position: fixed; inset: 0; width: 100%; height: 100%; z-index: 2; pointer-events: none; mix-blend-mode: screen; }
</style>
