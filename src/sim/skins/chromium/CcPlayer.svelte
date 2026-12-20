<!-- A clip of "Floe TV" playing: a drawn scene with a penguin, controls, speed, and a floating mode over other tabs. -->
<script lang="ts" module>
  export interface Clip { id: string; scene: string; n: [string, string]; len: number }
  export const CLIPS: Clip[] = [
    { id: "aurora", scene: "aurora", n: ["Сияние над льдиной", "Aurora over the floe"], len: 84 },
    { id: "morning", scene: "dawn", n: ["Утро Пингвина", "Penguin's morning"], len: 125 },
    { id: "sunset", scene: "dusk", n: ["Закат у полыньи", "Sunset by the ice hole"], len: 100 },
  ];
  export class Player {
    clip = $state<Clip>(CLIPS[0]);
    playing = $state(false);
    pos = $state(0);
    rate = $state(1);
    pip = $state(false);
    open(c: Clip) { this.clip = c; this.pos = 0; this.playing = true; }
    tick(dt: number) { if (!this.playing) return; this.pos = Math.min(this.clip.len, this.pos + dt * this.rate); if (this.pos >= this.clip.len) this.playing = false; }
    toggle() { if (this.pos >= this.clip.len) this.pos = 0; this.playing = !this.playing; }
  }
  export const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import CrScene from "./CrScene.svelte";
  import type { Cr } from "./kit.svelte";
  let { cr, p, mini = false, onback }: { cr: Cr; p: Player; mini?: boolean; onback?: () => void } = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
  let at = $state({ x: 24, y: 24 });
  function drag(e: PointerEvent) {
    if (!mini || (e.target as Element).closest("button, input")) return;
    const s = { x: e.clientX, y: e.clientY, ...{ ax: at.x, ay: at.y } };
    const mv = (ev: PointerEvent) => (at = { x: Math.max(4, s.ax - (ev.clientX - s.x)), y: Math.max(4, s.ay - (ev.clientY - s.y)) });
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
  // The penguin crosses the shore once per clip and hops while it plays.
  const px = $derived(6 + (p.pos / p.clip.len) * 84);
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="pl" class:mini class:run={p.playing} style:right={mini ? at.x + "px" : null} style:bottom={mini ? at.y + "px" : null} onpointerdown={drag}>
  <CrScene id={p.clip.scene} still={!p.playing} />
  <svg class="pg" viewBox="0 0 64 70" style:left="{px}%" aria-hidden="true"><ellipse cx="32" cy="40" rx="18" ry="22" fill="#151a24" /><ellipse cx="32" cy="44" rx="11" ry="16" fill="#fff" /><circle cx="32" cy="20" r="12" fill="#151a24" /><circle cx="27" cy="18" r="3" fill="#fff" /><circle cx="37" cy="18" r="3" fill="#fff" /><path d="M28 24h8l-4 5Z" fill="#ff9f1a" /><ellipse cx="24" cy="63" rx="6" ry="2.500" fill="#ff9f1a" /><ellipse cx="40" cy="63" rx="6" ry="2.500" fill="#ff9f1a" /></svg>
  {#if !p.playing}<button class="big" onclick={() => p.toggle()} aria-label={t("Смотреть", "Play")}><Icon name="play" size={mini ? "26px" : "44px"} /></button>{/if}
  <div class="ct">
    <button onclick={() => p.toggle()} aria-label={p.playing ? t("Пауза", "Pause") : t("Играть", "Play video")}><Icon name={p.playing ? "pause" : "play"} size="18px" /></button>
    <input type="range" min="0" max={p.clip.len} step="0.5" value={p.pos} oninput={(e) => (p.pos = +(e.target as HTMLInputElement).value)} aria-label={t("Перемотка", "Seek")} />
    <span>{clock(p.pos)} / {clock(p.clip.len)}</span>
    {#if !mini}<button class="tx" onclick={() => (p.rate = p.rate === 1 ? 1.5 : p.rate === 1.5 ? 2 : 1)} aria-label={t("Скорость", "Speed")}>{p.rate}x</button>{/if}
    <button onclick={() => (onback ? onback() : (p.pip = !p.pip))} aria-label={mini ? t("Вернуть на страницу", "Back to the page") : t("Поверх других вкладок", "Float over other tabs")} title={mini ? t("Вернуть на страницу", "Back to the page") : t("Поверх других вкладок", "Float over other tabs")} aria-pressed={p.pip}><Icon name="picture-in-picture" size="18px" /></button>
    {#if mini}<button onclick={() => { p.pip = false; p.playing = false; }} aria-label={t("Закрыть видео", "Close video")}><Icon name="x" size="16px" /></button>{/if}
  </div>
</div>

<style>
  .pl { position: relative; width: 100%; aspect-ratio: 16 / 9; overflow: hidden; border-radius: 14px; background: #000; color: #fff; font: 13px/1 var(--cr-font, system-ui); }
  .pl.mini { position: absolute; z-index: 48; width: min(340px, 70%); border-radius: 12px; box-shadow: 0 16px 50px rgba(0, 0, 0, .5); cursor: grab; touch-action: none; }
  .pg { position: absolute; bottom: 20%; width: 9%; transform: translateX(-50%); } .run .pg { animation: hop .7s ease-in-out infinite alternate; } @keyframes hop { to { transform: translate(-50%, -14%) rotate(4deg); } }
  .big { position: absolute; left: 50%; top: 50%; width: 84px; height: 84px; margin: -42px; padding: 0; border: 0; border-radius: 50%; background: rgba(0, 177, 79, .92); color: #fff; display: grid; place-items: center; cursor: pointer; } .mini .big { width: 52px; height: 52px; margin: -26px; } .big:hover { filter: brightness(1.1); }
  .ct { position: absolute; left: 0; right: 0; bottom: 0; display: flex; align-items: center; gap: 8px; padding: 22px 12px 8px; background: linear-gradient(transparent, rgba(0, 0, 0, .7)); } .ct input { flex: 1; min-width: 0; accent-color: #00b14f; } .ct span { font-variant-numeric: tabular-nums; white-space: nowrap; }
  .ct button { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: #fff; display: grid; place-items: center; font: 600 13px/1 var(--cr-font, system-ui); cursor: default; flex: none; } .ct button:hover { background: rgba(255, 255, 255, .2); } .mini .ct span { display: none; }
  @media (pointer: coarse) { .ct button { width: 40px; height: 40px; } }
  @media (prefers-reduced-motion: reduce) { .run .pg { animation: none; } }
</style>
