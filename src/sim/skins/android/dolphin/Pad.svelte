<!-- The gesture layer: draw a shape anywhere on the dimmed page. Below it the saved gestures, which can be tapped too. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import { recognise, path, LIMIT, type Gesture, type Pt } from "./gesture";
  interface Props { m: Mob<any>; list: Gesture[]; name: (act: string) => string; run: (act: string) => void; close: () => void; onlist?: () => void; onsonar?: () => void;
    /** Teaching: hand over the line instead of recognising it. */
    teach?: (p: Pt[]) => void }
  let { m, list, name, run, close, onlist, onsonar, teach }: Props = $props();
  let box: HTMLDivElement;
  let pts = $state<Pt[]>([]);
  let drawing = $state(false);
  let hit = $state<Gesture | null>(null);
  let near = $state<Gesture[]>([]);
  let timer: ReturnType<typeof setTimeout> | undefined;
  $effect(() => () => clearTimeout(timer));
  function at(e: PointerEvent): Pt { const r = box.getBoundingClientRect(), k = r.width / box.offsetWidth; return [(e.clientX - r.left) / k, (e.clientY - r.top) / k]; }
  function down(e: PointerEvent) { if (hit) return; box.setPointerCapture(e.pointerId); near = []; pts = [at(e)]; drawing = true; }
  function move(e: PointerEvent) { if (drawing) { const p = at(e), q = pts[pts.length - 1]; if (Math.hypot(p[0] - q[0], p[1] - q[1]) > 2) pts = [...pts, p]; } }
  function up() {
    if (!drawing) return;
    drawing = false;
    const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
    if (pts.length < 4 || Math.max(...xs) - Math.min(...xs) + Math.max(...ys) - Math.min(...ys) < 40) { pts = []; return; }
    if (teach) return;
    const r = recognise($state.snapshot(pts) as Pt[], list);
    if (r[0] && r[0].d < LIMIT) { hit = r[0].g; timer = setTimeout(() => { const a = hit!.act; close(); run(a); }, 480); }
    else near = r.slice(0, 2).map((x) => x.g);
  }
  const line = $derived(pts.length ? "M" + pts.map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L") : "");
</script>

<div class="pad" role="dialog" aria-label={m.t("Жесты", "Gestures")}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="field" bind:this={box} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up}>
    <svg aria-hidden="true"><path d={line} class:ok={!!hit} class:no={near.length > 0} /></svg>
    {#if hit}<p class="res"><b>{name(hit.act)}</b></p>
    {:else if !pts.length}<p class="res dim">{teach ? m.t("Нарисуйте знак одной линией", "Draw a symbol with one line") : m.t("Нарисуйте жест", "Draw a gesture")}</p>{/if}
  </div>
  {#if teach}
    <div class="foot two"><button onclick={() => (pts.length ? (pts = []) : close())}>{pts.length ? m.t("Заново", "Redo") : m.t("Отмена", "Cancel")}</button><button disabled={pts.length < 4} onclick={() => teach($state.snapshot(pts) as Pt[])}>{m.t("Дальше", "Continue")}</button></div>
  {:else}
    {#if near.length && !drawing}
      <div class="ask"><p>{m.t("Такого жеста нет. Возможно, это:", "No such gesture. Did you mean:")}</p>
        {#each near as g (g.id)}<button onclick={() => { close(); run(g.act); }}><svg viewBox="0 0 100 100" aria-hidden="true"><path d={path(g.pts)} /></svg>{name(g.act)}</button>{/each}
        <button onclick={() => (pts = near = [])}><Icon name="arrow-counter-clockwise" size="20px" />{m.t("Ещё раз", "Try again")}</button></div>
    {:else}<div class="saved" aria-label={m.t("Сохранённые жесты", "Saved gestures")}>{#each list as g (g.id)}<button onclick={() => { close(); run(g.act); }}><svg viewBox="0 0 100 100" aria-hidden="true"><path d={path(g.pts)} /></svg><span>{name(g.act)}</span></button>{/each}</div>{/if}
    <div class="foot"><button onclick={close} aria-label={m.t("Закрыть", "Close")}><Icon name="x" size="24px" /></button><button class="mic" onclick={onsonar} aria-label="Sonar"><Icon name="microphone" size="26px" /></button><button onclick={onlist} aria-label={m.t("Список жестов", "Gesture list")}><Icon name="gear" size="24px" /></button></div>
  {/if}
</div>

<style>
  .pad { position: absolute; inset: 0; z-index: 50; display: flex; flex-direction: column; padding: var(--sb, 0) 0 var(--nb, 0); background: rgba(16, 18, 16, .86); color: #fff; animation: f .15s; } @keyframes f { from { opacity: 0; } }
  .field { position: relative; flex: 1; min-height: 0; margin: 12px 12px 6px; border: 1px dashed rgba(255, 255, 255, .35); border-radius: 4px; touch-action: none; cursor: crosshair; background: radial-gradient(rgba(255, 255, 255, .13) 1px, transparent 1.4px) 0 0 / 18px 18px; }
  .field svg { position: absolute; inset: 0; width: 100%; height: 100%; } .field path { fill: none; stroke: var(--h-acc); stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; filter: drop-shadow(0 0 7px var(--h-acc)); } .field .no { stroke: #ffb13b; filter: none; } .field .ok { stroke: #fff; }
  .res { position: absolute; left: 0; right: 0; top: 14px; margin: 0; text-align: center; font-size: 20px; pointer-events: none; } .dim { top: 46%; opacity: .75; } .res b { padding: 8px 16px; background: var(--h-acc); border-radius: 3px; font-weight: 500; }
  .saved { flex: none; display: flex; gap: 4px; overflow-x: auto; padding: 4px 12px; } .saved button { flex: none; width: 78px; display: grid; justify-items: center; gap: 3px; padding: 6px 2px; border: 0; border-radius: 3px; background: rgba(255, 255, 255, .1); color: inherit; } .saved span { max-width: 100%; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } button svg { width: 34px; height: 34px; } button path { fill: none; stroke: var(--h-acc); stroke-width: 9; stroke-linecap: round; stroke-linejoin: round; }
  .ask { flex: none; display: flex; flex-wrap: wrap; gap: 6px; padding: 2px 12px; } .ask p { width: 100%; margin: 0 0 2px; font-size: 14px; } .ask button { display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 0 12px 0 6px; border: 0; border-radius: 3px; background: rgba(255, 255, 255, .14); color: inherit; font-size: 14.5px; } .ask svg { width: 28px; height: 28px; }
  .foot { flex: none; display: flex; align-items: center; justify-content: space-between; height: 62px; padding: 0 14px; } .foot button { min-width: 48px; height: 48px; border: 0; border-radius: 3px; background: transparent; color: inherit; display: grid; place-items: center; } .foot button:active { background: rgba(255, 255, 255, .2); } .foot .mic { width: 52px; height: 52px; border-radius: 50%; background: var(--h-acc); } .two button { flex: 1; font-size: 17px; } .two button:disabled { opacity: .4; }
</style>
