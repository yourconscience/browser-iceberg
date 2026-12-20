<!--
  Two small games on canvas. "jump": a penguin runs over the ice and jumps blocks (Opera's offline
  game). "catch": catch falling fish with the stick or arrows, A to dash (Puffin's gamepad demo).
  The skin may drive it: call key("left" | "right" | "a", pressed).
-->
<script lang="ts">
  import { prefs } from "$lib/prefs.svelte";
  import type { Mob } from "./mob.svelte";
  interface Props { m: Mob<any>; mode: "jump" | "catch"; h?: number; /** Pixel size: 1 = sharp, more = the lower quality of a stream. */ px?: number; onscore?: (n: number) => void; best?: number }
  let { m, mode, h = 190, px = 1, onscore, best = 0 }: Props = $props();
  let cv: HTMLCanvasElement;
  let w = $state(360);
  let on = $state(false);
  let over = $state(false);
  let score = $state(0);
  let raf = 0, last = 0, t = 0;
  let y = 0, vy = 0, x = 0.5, dash = 0;
  let things: { x: number; y: number; s: number; bad?: boolean }[] = [];
  const keys = { left: false, right: false, a: false };
  export function key(k: "left" | "right" | "a", down: boolean) {
    keys[k] = down;
    if (!down) return;
    if (!on) start(); else if (mode === "jump" && y === 0) vy = 560; else if (k === "a") dash = 0.18;
  }
  function start() { on = true; over = false; score = 0; things = []; y = 0; vy = 0; x = 0.5; t = 0; last = performance.now(); cancelAnimationFrame(raf); raf = requestAnimationFrame(tick); }
  function end() { on = false; over = true; m.sim.sound("error"); onscore?.(score); }
  function tick(now: number) {
    const dt = Math.min(0.04, (now - last) / 1000); last = now; t += dt;
    const speed = prefs.reducedMotion ? 0.7 : 1;
    if (mode === "jump") {
      vy -= 1500 * dt; y = Math.max(0, y + vy * dt); if (y === 0 && vy < 0) vy = 0;
      if (!things.length || things[things.length - 1].x < w - 190 - ((t * 97) % 130)) things.push({ x: w + 20, y: 0, s: 18 + ((t * 53) % 16) });
      for (const o of things) o.x -= (190 + t * 5) * dt * speed;
      if (things[0]?.x < -40) { things.shift(); score++; }
      if (things.some((o) => Math.abs(o.x - 58) < o.s * 0.5 + 10 && y < o.s)) { draw(); end(); return; }
    } else {
      const v = (dash > 0 ? 1.9 : 0.85) * dt; dash -= dt;
      if (keys.left) x -= v; if (keys.right) x += v; x = Math.max(0.05, Math.min(0.95, x));
      if (!things.length || things[things.length - 1].y > 46) things.push({ x: ((Math.sin(t * 12.9) * 43758.5) % 1 + 1) % 1 * (w - 40) + 20, y: -14, s: 12, bad: (Math.floor(t * 3) % 4) === 3 });
      for (const o of things) o.y += (95 + t * 4) * dt * speed;
      const c = things.find((o) => o.y > h - 46 && o.y < h - 16 && Math.abs(o.x - x * w) < 26);
      if (c) { things = things.filter((o) => o !== c); if (c.bad) { draw(); end(); return; } score++; m.sim.sound("click"); }
      things = things.filter((o) => o.y < h + 20);
    }
    draw();
    raf = requestAnimationFrame(tick);
  }
  function peng(g: CanvasRenderingContext2D, cx: number, cy: number) {
    g.fillStyle = "#161b26"; g.beginPath(); g.ellipse(cx, cy - 17, 13, 18, 0, 0, 7); g.fill();
    g.fillStyle = "#fff"; g.beginPath(); g.ellipse(cx + 2, cy - 14, 8, 13, 0, 0, 7); g.fill(); g.beginPath(); g.arc(cx + 5, cy - 28, 3, 0, 7); g.fill();
    g.fillStyle = "#161b26"; g.beginPath(); g.arc(cx + 6, cy - 28, 1.4, 0, 7); g.fill();
    g.fillStyle = "#ff9f1a"; g.beginPath(); g.moveTo(cx + 9, cy - 27); g.lineTo(cx + 18, cy - 24); g.lineTo(cx + 9, cy - 22); g.fill(); g.fillRect(cx - 8, cy - 2, 7, 3); g.fillRect(cx + 2, cy - 2, 7, 3);
  }
  function draw() {
    const g = cv?.getContext("2d");
    if (!g) return;
    g.setTransform(1 / px, 0, 0, 1 / px, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, h); sky.addColorStop(0, "#8fd0f2"); sky.addColorStop(1, "#e8f7ff"); g.fillStyle = sky; g.fillRect(0, 0, w, h);
    g.fillStyle = "#bfe3f5"; for (let i = 0; i < 4; i++) { const bx = ((i * 140 - t * 26) % (w + 160) + w + 160) % (w + 160) - 80; g.beginPath(); g.moveTo(bx, h - 24); g.lineTo(bx + 34, h - 74 - i * 9); g.lineTo(bx + 78, h - 24); g.fill(); }
    g.fillStyle = "#2c88b8"; g.fillRect(0, h - 12, w, 12); g.fillStyle = "#fff"; g.fillRect(0, h - 24, w, 13);
    if (mode === "jump") { for (const o of things) { g.fillStyle = "#4fb0dc"; g.fillRect(o.x - o.s / 2, h - 24 - o.s, o.s, o.s); g.fillStyle = "#a9e0f7"; g.fillRect(o.x - o.s / 2 + 3, h - 21 - o.s, o.s * 0.35, o.s * 0.5); } peng(g, 58, h - 24 - y); }
    else { for (const o of things) { if (o.bad) { g.fillStyle = "#b3261e"; g.beginPath(); g.arc(o.x, o.y, 11, 0, 7); g.fill(); g.fillStyle = "#fff"; g.fillRect(o.x - 6, o.y - 2, 12, 4); } else { g.fillStyle = "#ff8a3c"; g.beginPath(); g.ellipse(o.x, o.y, 12, 7, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(o.x - 9, o.y); g.lineTo(o.x - 19, o.y - 7); g.lineTo(o.x - 19, o.y + 7); g.fill(); g.fillStyle = "#222"; g.fillRect(o.x + 5, o.y - 3, 2, 2); } } peng(g, x * w, h - 24); }
    g.fillStyle = "#14324a"; g.font = "700 20px system-ui"; g.textAlign = "right"; g.fillText(String(score), w - 12, 28);
  }
  $effect(() => { w; h; px; if (!on) queueMicrotask(draw); });
  $effect(() => () => cancelAnimationFrame(raf));
  function tap(e: PointerEvent) {
    if (!on) { start(); return; }
    if (mode === "jump") { if (y === 0) vy = 560; } else { const r = cv.getBoundingClientRect(); x = (e.clientX - r.left) / r.width; }
  }
</script>

<div class="gm" bind:clientWidth={w} style:height="{h}px">
  <canvas bind:this={cv} width={Math.max(10, Math.round(w / px))} height={Math.max(10, Math.round(h / px))} onpointerdown={tap} onpointermove={(e) => mode === "catch" && on && e.buttons && tap(e)}></canvas>
  {#if !on}<button onclick={start}>{#if over}<b>{m.t(`Счёт: ${score}`, `Score: ${score}`)}</b>{/if}<span>{over ? m.t("Ещё раз", "Play again") : mode === "jump" ? m.t("Прыгать: касание", "Tap to jump") : m.t("Ловить рыбу", "Catch the fish")}</span>{#if best}<small>{m.t(`Рекорд: ${Math.max(best, score)}`, `Best: ${Math.max(best, score)}`)}</small>{/if}</button>{/if}
</div>

<style>
  .gm { position: relative; width: 100%; overflow: hidden; } canvas { width: 100%; height: 100%; display: block; touch-action: none; image-rendering: pixelated; }
  button { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -58%); display: grid; justify-items: center; gap: 2px; min-height: 48px; padding: 9px 22px !important; border: 0; border-radius: 26px; background: rgba(13, 36, 54, .86); color: #fff !important; align-content: center; } small { opacity: .75; } span { font-weight: 600; }
</style>
