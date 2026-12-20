<!-- "Penguin Run": a small runner for GX Corner's free games. Space, arrow up or a tap jumps. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { Persist } from "./store.svelte";
  let { sim }: { sim: Sim } = $props();
  let cv: HTMLCanvasElement;
  let on = $state(false);
  let over = $state(false);
  let score = $state(0);
  // svelte-ignore state_referenced_locally
  const best = new Persist(sim, "penguin-run", 0);
  let y = 0, v = 0, sp = 4.6, t = 0, raf = 0, ob: { x: number; h: number }[] = [];
  const W = 720, G = 200;
  function start() { y = 0; v = 0; sp = 4.6; t = 0; score = 0; ob = [{ x: W, h: 34 }]; over = false; on = true; cv.focus(); cancelAnimationFrame(raf); last = performance.now(); raf = requestAnimationFrame(loop); }
  let last = 0;
  function jump() { if (!on) { start(); return; } if (y === 0) { v = 11.6; sim.sound("click"); } }
  function loop(now: number) {
    const k = Math.min(3, (now - last) / 16.7); last = now; t += k;
    v -= 0.62 * k; y = Math.max(0, y + v * k); if (y === 0 && v < 0) v = 0;
    sp += 0.0016 * k; ob.forEach((o) => (o.x -= sp * k));
    if (ob[0] && ob[0].x < -50) ob.shift();
    const l = ob[ob.length - 1];
    if (!l || l.x < W - 230 - Math.random() * 260) ob.push({ x: W + 20, h: 24 + Math.random() * 30 });
    score = Math.floor(t / 6);
    draw();
    if (ob.some((o) => o.x < 92 && o.x + 30 > 66 && y < o.h - 6)) { on = false; over = true; if (score > best.v) best.v = score; sim.sound("error"); return; }
    raf = requestAnimationFrame(loop);
  }
  function draw() {
    const c = cv?.getContext("2d");
    if (!c) return;
    const acc = getComputedStyle(cv).getPropertyValue("--k-acc") || "#fa1e4e";
    c.fillStyle = "#0b0a14"; c.fillRect(0, 0, W, 260);
    c.strokeStyle = acc; c.globalAlpha = 0.25; for (let i = 0; i < 12; i++) { const x = W - ((t * sp * 0.4 + i * 70) % (W + 70)); c.beginPath(); c.moveTo(x, G); c.lineTo(x + 40, 60 + (i % 4) * 24); c.lineTo(x + 80, G); c.stroke(); }
    c.globalAlpha = 1; c.fillStyle = "#dff4ff"; c.fillRect(0, G, W, 3); c.fillStyle = "#16324a"; c.fillRect(0, G + 3, W, 60);
    for (const o of ob) { c.fillStyle = "#9bdcff"; c.beginPath(); c.moveTo(o.x, G); c.lineTo(o.x + 14, G - o.h); c.lineTo(o.x + 30, G); c.fill(); c.fillStyle = "#fff"; c.beginPath(); c.moveTo(o.x + 8, G - o.h * .6); c.lineTo(o.x + 14, G - o.h); c.lineTo(o.x + 19, G - o.h * .7); c.fill(); }
    const py = G - y, st = y === 0 && on ? Math.sin(t * .5) * 3 : 0;
    c.fillStyle = "#1c1c28"; c.beginPath(); c.ellipse(78, py - 22, 14, 21, 0, 0, 7); c.fill(); c.strokeStyle = acc; c.lineWidth = 1.5; c.stroke(); c.fillStyle = "#fff"; c.beginPath(); c.ellipse(81, py - 18, 8, 14, 0, 0, 7); c.fill();
    c.fillStyle = "#ffa726"; c.beginPath(); c.moveTo(88, py - 34); c.lineTo(99, py - 31); c.lineTo(88, py - 28); c.fill(); c.fillRect(70 + st, py - 3, 8, 3); c.fillRect(80 - st, py - 3, 8, 3); c.fillStyle = "#fff"; c.fillRect(83, py - 37, 3, 3);
  }
  $effect(() => { draw(); return () => cancelAnimationFrame(raf); });
  // The waiting screen follows the accent colour when a mod or the colour picker changes it.
  $effect(() => { if (on) return; const id = setInterval(draw, 400); return () => clearInterval(id); });
</script>

<div class="gm">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <canvas bind:this={cv} width={W} height="260" tabindex="0" aria-label={sim.t("Игра: бег пингвина", "Game: Penguin Run")} onpointerdown={jump} onkeydown={(e) => { if (e.key === " " || e.key === "ArrowUp") { e.preventDefault(); e.stopPropagation(); jump(); } }}></canvas>
  <span class="sc">{score} · {sim.t("рекорд", "best")} {best.v}</span>
  {#if !on}<div class="ov"><b>{over ? sim.t("Бульк!", "Splash!") : sim.t("Бег пингвина", "Penguin Run")}</b><button onclick={start}>{over ? sim.t("Ещё раз", "Play again") : sim.t("Играть", "Play")}</button><small>{sim.t("Пробел, стрелка вверх или касание: прыжок", "Space, arrow up or a tap: jump")}</small></div>{/if}
</div>

<style>
  .gm { position: relative; border: 1px solid var(--k-acc); overflow: hidden; } canvas { display: block; width: 100%; height: auto; outline: 0; touch-action: none; }
  .sc { position: absolute; right: 12px; top: 8px; color: #fff; font: 600 14px/1.4 var(--font-m, monospace); } .ov { position: absolute; inset: 0; display: grid; place-content: center; justify-items: center; gap: 10px; background: rgba(6, 5, 12, .6); color: #fff; }
  .ov b { font: 800 24px/1 var(--font-d, system-ui); } small { opacity: .75; } button { height: 40px; padding: 0 26px; border: 0; background: var(--k-acc); color: var(--k-acc-ink, #fff) !important; font-weight: 700; cursor: pointer; }
</style>
