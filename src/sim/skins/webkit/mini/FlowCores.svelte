<!--
  The panel under a Flow page. "Cores": an illustration of parallel layout made from the real blocks
  of the page on screen: every free core takes the next block, a block costs as much as its area, and
  a short last step that only one core can do puts the heights together. "Animation": moving shapes
  with the frame rate measured in the visitor's own browser. Both are labelled as what they are.
-->
<script lang="ts" module>
  import type { Box } from "../LayoutOverlay.svelte";
  export const COLORS = ["#e4007c", "#1f8fd1", "#2a9d4f", "#d98200"];
  export interface Task { n: number; core: number; from: number; to: number; tag: string }
  export interface Plan { tasks: Task[]; join: number; end: number }
  const cost = (b: Box) => 1 + (b.w * b.h) / 6000;
  /** Greedy schedule: the core that is free first takes the next block in document order. */
  export function plan(boxes: Box[], cores: number): Plan {
    const free = Array(cores).fill(0), tasks = boxes.map((b) => { const core = free.indexOf(Math.min(...free)), from = free[core]; free[core] += cost(b); return { n: b.n, core, from, to: free[core], tag: b.tag }; });
    const join = Math.max(0, ...free);
    return { tasks, join, end: join + boxes.length * 0.12 };
  }
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";

  interface Props { sim: Sim; tab: "cores" | "fps"; plan: Plan; one: number; cores: number; t: number; playing: boolean; paint: boolean; empty: boolean; ontab: (t: "cores" | "fps") => void; oncores: (n: number) => void; onplay: () => void; onpaint: (v: boolean) => void; onclose: () => void; onopen: () => void }
  let { sim, tab, plan: p, one, cores, t, playing, paint, empty, ontab, oncores, onplay, onpaint, onclose, onopen }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const num = (x: number, d = 0) => x.toLocaleString(sim.lang === "ru" ? "ru-RU" : "en-GB", { minimumFractionDigits: d, maximumFractionDigits: d });
  const end = $derived(p.end || 1);
  const lanes = $derived(Array.from({ length: cores }, (_, i) => p.tasks.filter((x) => x.core === i)));

  // ---------- animation ----------
  let canvas = $state<HTMLCanvasElement>();
  let shapes = $state(400);
  // svelte-ignore state_referenced_locally
  let run = $state(!prefs.reducedMotion);
  let fps = $state(0);
  let past = $state<number[]>([]);
  $effect(() => {
    const c = canvas, n = shapes, g = c?.getContext("2d");
    if (!c || !g || tab !== "fps") return;
    const list = Array.from({ length: n }, (_, i) => ({ x: (i * 0.618034) % 1, y: (i * 0.754878) % 1, r: 5 + (i % 7) * 2, v: 0.04 + (i % 11) * 0.012, c: COLORS[i % 4] }));
    let raf = 0, frames = 0, mark = performance.now();
    const draw = (now: number) => {
      const k = devicePixelRatio || 1, w = c.clientWidth, h = c.clientHeight;
      if (c.width !== Math.round(w * k)) { c.width = Math.round(w * k); c.height = Math.round(h * k); }
      g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w, h); g.globalAlpha = 0.75;
      for (const s of list) { const a = now / 1000, x = ((s.x + a * s.v) % 1.1) * w - 20, y = (0.5 + 0.42 * Math.sin(a * s.v * 14 + s.y * 6.283)) * h; g.fillStyle = s.c; g.beginPath(); g.arc(x, y, s.r, 0, 6.283); g.fill(); }
      frames++;
      if (now - mark >= 500) { fps = Math.round((frames * 1000) / (now - mark)); past = [...past, fps].slice(-40); frames = 0; mark = now; }
      if (run) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  });
</script>

<section class="fc" class:dark={sim.dark} aria-label={T("Иллюстрация работы Flow", "How Flow works, an illustration")}>
  <header>
    <div role="tablist">
      <button role="tab" aria-selected={tab === "cores"} class:on={tab === "cores"} onclick={() => ontab("cores")}>{T("Раскладка по ядрам", "Layout on cores")}</button>
      <button role="tab" aria-selected={tab === "fps"} class:on={tab === "fps"} onclick={() => ontab("fps")}>{T("Анимация", "Animation")}</button>
    </div>
    <em>{T("Иллюстрация этого сайта, не часть Flow", "An illustration by this site, not part of Flow")}</em>
    <button class="x" onclick={onclose} aria-label={T("Закрыть панель", "Close the panel")} title={T("Закрыть панель", "Close the panel")}><Icon name="x" size="14px" /></button>
  </header>
  {#if tab === "cores"}
    {#if empty}<p class="no">{T("Здесь нечего раскладывать.", "There is nothing to lay out here.")} <button onclick={onopen}>{T("Открыть «Ведомости»", "Open the Gazette")}</button></p>
    {:else}
      <div class="ctl">
        <label>{T("Ядер", "Cores")}: <b>{cores}</b><input type="range" min="1" max="4" step="1" value={cores} oninput={(e) => oncores(+e.currentTarget.value)} aria-label={T("Сколько ядер", "How many cores")} /></label>
        <button class="go" onclick={onplay} disabled={playing}><Icon name="play" size="14px" />{T("Разложить заново", "Lay out again")}</button>
        <label class="ck"><input type="checkbox" checked={paint} onchange={(e) => onpaint(e.currentTarget.checked)} />{T("Красить блоки на странице", "Paint the blocks on the page")}</label>
        <span class="sum">{T("Блоков", "Blocks")}: <b>{p.tasks.length}</b>. {T("Одно ядро", "One core")}: <b>{num(one)}</b>, {T("сейчас", "now")}: <b>{num(p.end)}</b>{#if cores > 1}, {T("быстрее в", "faster by")} <b>{num(one / end, 1)}×</b>{/if}</span>
      </div>
      <div class="gantt">
        {#each lanes as l, i}<div class="lane"><span>{T("Ядро", "Core")} {i + 1}</span><div>{#each l as x (x.n)}<i class:done={t >= x.to} class:run={t >= x.from && t < x.to} style:left="{(x.from / end) * 100}%" style:width="{((x.to - x.from) / end) * 100}%" style:--c={COLORS[i]} title="<{x.tag}>"></i>{/each}{#if i === 0}<i class="join" class:done={t >= end} class:run={t >= p.join && t < end} style:left="{(p.join / end) * 100}%" style:width="{(1 - p.join / end) * 100}%" title={T("Сборка высот", "Adding up heights")}></i>{/if}<u style:left="{Math.min(1, t / end) * 100}%"></u></div></div>{/each}
      </div>
      <p class="why">{T("Блоки настоящие: они взяты с этой страницы, чем больше площадь, тем дольше работа. Серый хвост: высоты складывает одно ядро, поэтому вчетверо быстрее не выходит. Время условное, это не замер Flow.", "The blocks are real, taken from this page: the larger the area, the longer the work. The grey tail is one core adding up the heights, which is why four cores are not quite four times faster. Time is in arbitrary units, not a measurement of Flow.")}</p>
    {/if}
  {:else}
    <div class="ctl">
      <label>{T("Фигур", "Shapes")}: <b>{num(shapes)}</b><input type="range" min="100" max="4000" step="100" bind:value={shapes} aria-label={T("Сколько фигур", "How many shapes")} /></label>
      <button class="go" onclick={() => (run = !run)}><Icon name={run ? "pause" : "play"} size="14px" />{run ? T("Пауза", "Pause") : T("Пуск", "Play")}</button>
      <span class="sum"><b class="big">{fps || "..."}</b> {T("кадров в секунду", "frames per second")}</span><span class="spark" aria-hidden="true">{#each past as f, i (i)}<i style:height="{Math.min(100, (f / Math.max(60, ...past)) * 100)}%"></i>{/each}</span>
    </div>
    <canvas bind:this={canvas}></canvas>
    <p class="why">{T("Flow рисует всё прямо на видеокарте, чтобы анимация шла плавно и на слабом железе. Эту анимацию рисует ваш браузер, и частота кадров измерена у вас.", "Flow draws everything directly on the GPU to keep animation smooth on weak hardware. This animation is drawn by your own browser, and the frame rate is measured on your device.")}</p>
  {/if}
</section>

<style>
  .fc { --bg: #f7f7f7; --ink: #1c1c1c; --dim: #666; --line: #d3d3d3; --btn: #fff; --acc: #c4006b; flex: none; display: flex; flex-direction: column; gap: 8px; padding: 8px 12px 10px; background: var(--bg); color: var(--ink); border-top: 1px solid var(--line); font: 13px/1.4 "Wk Noto Sans", "Noto Sans", system-ui, sans-serif; container-type: inline-size; }
  .fc.dark { --bg: #232325; --ink: #ececec; --dim: #a8a8a8; --line: #424246; --btn: #323236; --acc: #ff6bb5; color-scheme: dark; }
  header, .ctl { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 16px; } header > div { display: flex; gap: 4px; } em { color: var(--dim); font-style: normal; font-size: 12px; } .x { margin-left: auto; width: 28px; display: grid; place-items: center; padding: 0 !important; border: 0 !important; background: none !important; }
  button { min-height: 28px; padding: 2px 12px; border: 1px solid var(--line); border-radius: 4px; background: var(--btn); color: inherit; font: inherit; } button:hover:not(:disabled) { border-color: var(--dim); } button:disabled { opacity: .55; } header [role="tab"] { border-color: transparent; background: none; } header [role="tab"].on { border-color: var(--line); background: var(--btn); font-weight: 600; } .go { display: flex; align-items: center; gap: 7px; }
  label { display: flex; align-items: center; gap: 7px; } input { accent-color: var(--acc); } input[type="range"] { width: 130px; } .ck input { width: 16px; height: 16px; } .sum { margin-left: auto; font-variant-numeric: tabular-nums; } .big { font-size: 18px; } p { margin: 0; } .why { color: var(--dim); font-size: 12px; max-width: 130ch; } .no { padding: 12px 0; }
  .gantt { display: grid; gap: 4px; } .lane { display: grid; grid-template-columns: 58px 1fr; align-items: center; gap: 8px; } .lane > div { position: relative; height: 20px; border-radius: 3px; background: color-mix(in srgb, var(--ink) 7%, var(--bg)); overflow: hidden; }
  .lane i { position: absolute; top: 2px; bottom: 2px; box-sizing: border-box; border-right: 1px solid var(--bg); border-radius: 2px; background: var(--c); opacity: .16; } .lane i.run { opacity: .55; } .lane i.done { opacity: 1; } .lane .join { --c: #8a8a8a; } u { position: absolute; top: 0; bottom: 0; width: 2px; margin-left: -1px; background: var(--ink); }
  canvas { width: 100%; height: 96px; border-radius: 4px; background: color-mix(in srgb, var(--ink) 6%, var(--bg)); } .spark { display: flex; align-items: flex-end; gap: 1px; width: 119px; height: 24px; } .spark i { width: 2px; background: var(--acc); }
  @container (max-width: 620px) { button { min-height: 40px; } .x { width: 40px; } header em { order: 3; width: 100%; } header { gap: 2px 8px; } .ctl label { min-height: 40px; } .sum { margin-left: 0; width: 100%; } .spark { display: none; } .why { font-size: 11.5px; line-height: 1.35; } .lane > div { height: 16px; } .ck input { width: 20px; height: 20px; } }
</style>
