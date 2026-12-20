<!--
  "Fish rain": a small arcade that stands for a Flash game played through Puffin. The quality switch of
  the theatre changes what a cloud browser changes: the resolution of the picture and its frame rate.
-->
<script lang="ts">
  import type { PadState } from "./Gamepad.svelte";
  interface Props { pad: PadState; q: number; t: (ru: string, en: string) => string; best: number; onbest: (n: number) => void; sound: (s: "click" | "error" | "done") => void }
  let { pad, q, t, best, onbest, sound }: Props = $props();
  const W = 320, H = 200, RES = [0.25, 0.4, 0.65, 1, 2], FPS = [12, 18, 24, 30, 60];
  let cv: HTMLCanvasElement;
  let phase = $state<"ready" | "play" | "pause" | "over">("ready");
  let score = $state(0);
  let lives = $state(3);
  interface Thing { x: number; y: number; v: number; ice: boolean; r: number }
  let things: Thing[] = [], px = 160, vy = 0, py = 0, next = 0, hurt = 0, time = 0;
  const keys: Record<string, boolean> = {};
  /** Start, or pause and go on. */
  export function start() { if (phase === "play") { phase = "pause"; return; } if (phase === "pause") { phase = "play"; return; } things = []; px = 160; py = vy = 0; score = 0; lives = 3; time = 0; next = 0.4; phase = "play"; }
  function step(dt: number) {
    time += dt;
    const dir = Math.max(-1, Math.min(1, pad.x + (keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)));
    px = Math.max(16, Math.min(W - 16, px + dir * 170 * dt));
    if ((pad.a || keys[" "] || keys.ArrowUp) && py === 0) vy = 190;
    py = Math.max(0, py + vy * dt); vy = py > 0 ? vy - 520 * dt : 0;
    hurt = Math.max(0, hurt - dt);
    next -= dt;
    if (next <= 0) { things.push({ x: 14 + Math.random() * (W - 28), y: -10, v: 62 + time * 1.6 + Math.random() * 40, ice: Math.random() < 0.3, r: Math.random() * 6 }); next = Math.max(0.32, 0.95 - time * 0.011); }
    for (const o of things) { o.y += o.v * dt; o.r += dt * 3; }
    things = things.filter((o) => {
      if (Math.abs(o.x - px) < 15 && Math.abs(o.y - (150 - py)) < 22) { if (o.ice) { if (hurt > 0) return true; lives--; hurt = 1; sound("error"); if (lives <= 0) { phase = "over"; if (score > best) onbest(score); } } else { score++; sound("click"); } return false; }
      return o.y < 190;
    });
  }
  function paint() {
    const g = cv.getContext("2d")!, k = RES[q - 1];
    if (cv.width !== W * k) { cv.width = W * k; cv.height = H * k; }
    g.setTransform(k, 0, 0, k, 0, 0);
    const sky = g.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, "#1c3f78"); sky.addColorStop(0.75, "#9fd4ee"); g.fillStyle = sky; g.fillRect(0, 0, W, H);
    g.fillStyle = "#e9f5fb"; g.beginPath(); g.moveTo(0, 132); for (const [x, y] of [[40, 104], [70, 124], [118, 92], [160, 126], [214, 100], [250, 122], [290, 98], [320, 120]]) g.lineTo(x, y); g.lineTo(W, 170); g.lineTo(0, 170); g.fill();
    g.fillStyle = "#2a7fa8"; g.fillRect(0, 176, W, 24); g.fillStyle = "#fff"; g.fillRect(0, 168, W, 10);
    for (const o of things) {
      g.save(); g.translate(o.x, o.y);
      if (o.ice) { g.rotate(o.r); g.fillStyle = "#d8f3ff"; g.strokeStyle = "#5fb4dc"; g.beginPath(); g.moveTo(-9, -6); g.lineTo(4, -10); g.lineTo(10, 3); g.lineTo(-2, 10); g.closePath(); g.fill(); g.stroke(); }
      else { g.rotate(Math.sin(o.r) * 0.4 + 1.57); g.fillStyle = "#ff9a3d"; g.beginPath(); g.ellipse(0, 0, 10, 5, 0, 0, 7); g.fill(); g.beginPath(); g.moveTo(-8, 0); g.lineTo(-15, -6); g.lineTo(-15, 6); g.fill(); g.fillStyle = "#16191c"; g.fillRect(4, -2, 2, 2); }
      g.restore();
    }
    if (hurt === 0 || Math.floor(hurt * 10) % 2) { g.save(); g.translate(px, 152 - py); g.fillStyle = "#1a1f27"; g.beginPath(); g.ellipse(0, 0, 11, 17, 0, 0, 7); g.fill(); g.beginPath(); g.arc(0, -17, 8, 0, 7); g.fill(); g.fillStyle = "#fff"; g.beginPath(); g.ellipse(0, 3, 7, 12, 0, 0, 7); g.fill(); g.fillRect(-4, -20, 2, 2); g.fillRect(3, -20, 2, 2); g.fillStyle = "#ffb02e"; g.beginPath(); g.moveTo(-3, -16); g.lineTo(3, -16); g.lineTo(0, -11); g.fill(); g.fillRect(-9, 15, 7, 3); g.fillRect(2, 15, 7, 3); g.restore(); }
  }
  $effect(() => {
    let id = 0, last = performance.now(), drawn = 0;
    const loop = (now: number) => { id = requestAnimationFrame(loop); const dt = Math.min(0.05, (now - last) / 1000); last = now; if (phase === "play") step(dt); if (now - drawn >= 1000 / FPS[q - 1] - 3) { drawn = now; paint(); } };
    id = requestAnimationFrame(loop);
    const dn = (e: KeyboardEvent) => { if (/^(Arrow(Left|Right|Up)| )$/.test(e.key)) { keys[e.key] = true; e.preventDefault(); if (phase !== "play" && e.key === " " && !e.repeat) start(); } }, up = (e: KeyboardEvent) => (keys[e.key] = false);
    addEventListener("keydown", dn); addEventListener("keyup", up);
    return () => { cancelAnimationFrame(id); removeEventListener("keydown", dn); removeEventListener("keyup", up); };
  });
</script>

<div class="gm">
  <canvas bind:this={cv} class:px={q < 4} aria-label={t("Игра «Рыбный дождь»", "The game Fish rain")}></canvas>
  <div class="hud"><span>{t("Рыба", "Fish")} {score}</span><span>{t("Рекорд", "Best")} {Math.max(best, score)}</span><span>{"●".repeat(Math.max(0, lives))}{"○".repeat(3 - Math.max(0, lives))}</span></div>
  {#if phase !== "play"}<div class="msg"><b>{phase === "pause" ? t("Пауза", "Paused") : phase === "over" ? t("Лёд победил", "The ice won") : t("Рыбный дождь", "Fish rain")}</b><p>{t("Ловите рыбу, прыгайте через лёд. Стик или стрелки ходят, A прыгает.", "Catch fish, jump over ice. The stick or arrows walk, A jumps.")}</p><button onclick={start}>{phase === "pause" ? t("Продолжить", "Continue") : phase === "over" ? t("Ещё раз", "Play again") : t("Играть", "Play")}</button></div>{/if}
</div>

<style>
  .gm { position: relative; width: 100%; aspect-ratio: 320 / 200; background: #000; overflow: hidden; } canvas { display: block; width: 100%; height: 100%; } .px { image-rendering: pixelated; }
  .hud { position: absolute; left: 0; right: 0; top: 0; display: flex; justify-content: space-between; padding: 6px 10px; color: #fff; font-size: 13px; font-weight: 500; text-shadow: 0 1px 2px #000; pointer-events: none; }
  .msg { position: absolute; inset: 0; display: grid; align-content: center; justify-items: center; gap: 6px; padding: 12px 24px; background: rgba(8, 16, 32, .62); color: #fff; text-align: center; } .msg b { font-size: 22px; font-weight: 500; } .msg p { margin: 0 0 4px; font-size: 13.5px; } .msg button { min-height: 44px; padding: 0 26px; border: 0; border-radius: 3px; background: var(--h-acc); font-size: 16px; }
</style>
