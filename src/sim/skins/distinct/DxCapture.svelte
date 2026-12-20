<!--
  Page capture (Opera Snapshot, Vivaldi Capture, Whale Capture): drag an area of the page, or take the
  visible part or the whole page, then copy or save the picture. The picture is an SVG made of the
  page itself, so nothing is uploaded anywhere.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { svgShot, shotName } from "$sim/skins/gecko/shot";
  import type { Dl } from "./kit";

  interface Props { sim: Sim; mode?: "area" | "view" | "full"; onclose: () => void; onsaved?: (d: Dl) => void }
  let { sim, mode = "area", onclose, onsaved }: Props = $props();
  let el: HTMLDivElement;
  let r = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let from: { x: number; y: number } | null = null;
  let svg = $state("");
  let size = $state("");
  let copied = $state(false);
  const src = $derived(svg ? "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg) : "");

  const page = () => el.parentElement?.querySelector<HTMLElement>(".vp > .pr") ?? null;
  function take(kind: "area" | "view" | "full") {
    const p = page();
    if (!p) { onclose(); return; }
    const pr = p.getBoundingClientRect(), vp = p.parentElement!, z = sim.zoom, host = el.getBoundingClientRect();
    const box = kind === "full" ? { x: 0, y: 0, w: p.offsetWidth, h: Math.min(p.offsetHeight, 6000) }
      : kind === "view" ? { x: vp.scrollLeft / z, y: vp.scrollTop / z, w: vp.clientWidth / z, h: vp.clientHeight / z }
      : { x: (host.left + r!.x - pr.left) / z, y: (host.top + r!.y - pr.top) / z, w: r!.w / z, h: r!.h / z };
    svg = svgShot(p, box);
    size = `${Math.round(box.w)} × ${Math.round(box.h)}`;
  }
  // svelte-ignore state_referenced_locally
  if (mode !== "area") $effect(() => { if (!svg) take(mode); });
  function pt(e: PointerEvent) { const h = el.getBoundingClientRect(); return { x: e.clientX - h.left, y: e.clientY - h.top }; }
  function down(e: PointerEvent) { if ((e.target as Element).closest("button")) return; from = pt(e); r = { ...from, w: 0, h: 0 }; el.setPointerCapture(e.pointerId); }
  function move(e: PointerEvent) { if (!from) return; const p = pt(e); r = { x: Math.min(p.x, from.x), y: Math.min(p.y, from.y), w: Math.abs(p.x - from.x), h: Math.abs(p.y - from.y) }; }
  function up() { from = null; if (r && (r.w < 8 || r.h < 8)) r = null; }
  function save() {
    const file = shotName(sim.url);
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
    a.download = file;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    onsaved?.({ title: sim.tab.title, url: sim.url, file, at: Date.now(), kb: Math.max(1, Math.round(svg.length / 1024)) });
    onclose();
  }
  function copy() { void navigator.clipboard?.writeText(svg).catch(() => {}); copied = true; sim.later(() => (copied = false), 1600); }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="cp" class:res={!!svg} bind:this={el} onpointerdown={svg ? undefined : down} onpointermove={move} onpointerup={up}>
  {#if svg}
    <div class="card" role="dialog" aria-label={sim.t("Снимок страницы", "Page capture")}>
      <header><b>{sim.t("Снимок страницы", "Page capture")}</b><small>{size}</small><button aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button></header>
      <div class="pv"><img {src} alt={sim.t("Снимок", "Capture")} /></div>
      <footer>
        <button onclick={() => { svg = ""; r = null; }}><Icon name="arrow-counter-clockwise" />{sim.t("Заново", "Retake")}</button>
        <span></span>
        <button onclick={copy}><Icon name={copied ? "check" : "copy"} />{copied ? sim.t("Скопировано", "Copied") : sim.t("Копировать", "Copy")}</button>
        <button class="pri" onclick={save}><Icon name="download-simple" />{sim.t("Сохранить", "Save")}</button>
      </footer>
    </div>
  {:else}
    {#if r}<div class="box" style="left:{r.x}px;top:{r.y}px;width:{r.w}px;height:{r.h}px"><em>{Math.round(r.w)} × {Math.round(r.h)}</em></div>{:else}<div class="veil"></div>{/if}
    <div class="bar">
      <span>{r ? sim.t("Снять выделенное?", "Capture this area?") : sim.t("Выделите область мышью", "Drag to select an area")}</span>
      {#if r}<button class="pri" onclick={() => take("area")}><Icon name="camera" />{sim.t("Снять", "Capture")}</button>{/if}
      <button onclick={() => take("view")}>{sim.t("Видимая часть", "Visible part")}</button>
      <button onclick={() => take("full")}>{sim.t("Вся страница", "Full page")}</button>
      <button aria-label={sim.t("Отмена", "Cancel")} onclick={onclose}><Icon name="x" /></button>
    </div>
  {/if}
</div>

<style>
  .cp { position: absolute; inset: 0; z-index: 66; cursor: crosshair; overflow: hidden; touch-action: none; }
  .cp.res { cursor: default; display: grid; place-items: center; background: rgba(0, 0, 0, .55); }
  .veil { position: absolute; inset: 0; background: rgba(0, 0, 0, .32); }
  .box { position: absolute; box-shadow: 0 0 0 4000px rgba(0, 0, 0, .42), 0 0 0 2px var(--k-acc, #0f6cbd); }
  .box em { position: absolute; left: 0; top: -24px; padding: 2px 7px; border-radius: 5px; background: var(--k-acc, #0f6cbd); color: var(--k-acc-ink, #fff); font: 600 11px/1.5 var(--dx-win); white-space: nowrap; }
  .bar { position: absolute; left: 50%; bottom: 22px; transform: translateX(-50%); display: flex; flex-wrap: wrap; justify-content: center; align-items: center; gap: 6px; max-width: calc(100% - 20px); padding: 8px 8px 8px 16px; border-radius: 16px; background: var(--k-pop, #fff); color: var(--k-ink, #111); box-shadow: 0 16px 40px -10px rgba(0, 0, 0, .5); font-size: 13px; cursor: default; }
  .bar span { padding-right: 6px; }
  button { display: inline-flex; align-items: center; gap: 7px; min-height: 32px; padding: 0 12px; border: 1px solid var(--k-line, rgba(0, 0, 0, .15)); border-radius: 10px; background: transparent; cursor: pointer; font-size: 13px; }
  button:hover { border-color: var(--k-acc); }
  .pri { background: var(--k-acc, #0f6cbd); color: var(--k-acc-ink, #fff) !important; border-color: transparent; font-weight: 600; }
  .card { width: min(720px, 94%); max-height: 88%; display: flex; flex-direction: column; border-radius: 16px; background: var(--k-pop, #fff); color: var(--k-ink, #111); box-shadow: 0 30px 80px -20px rgba(0, 0, 0, .7); overflow: hidden; }
  header { display: flex; align-items: center; gap: 10px; padding: 12px 12px 10px 18px; }
  header small { flex: 1; color: var(--k-mut); }
  header button { border-color: transparent; padding: 0 9px; }
  .pv { flex: 1; min-height: 0; overflow: auto; padding: 14px; background: repeating-conic-gradient(rgba(128, 128, 128, .16) 0 25%, transparent 0 50%) 0 0 / 18px 18px; }
  .pv img { display: block; max-width: 100%; margin: 0 auto; border-radius: 6px; box-shadow: 0 4px 18px -6px rgba(0, 0, 0, .4); background: #fff; }
  footer { display: flex; flex-wrap: wrap; gap: 8px; padding: 12px 14px; }
  footer span { flex: 1; }
  @media (pointer: coarse) { button { min-height: 42px; } }
</style>
