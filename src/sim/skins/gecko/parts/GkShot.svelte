<!-- Firefox Screenshots: drag a region, click an element, or save the visible part or the whole page. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { svgShot, shotName } from "../shot";
  import GkIcon from "./GkIcon.svelte";
  let { gk, host }: { gk: Gk; host: HTMLElement | undefined } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);

  let start = $state<{ x: number; y: number } | null>(null);
  let sel = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let hover = $state<{ x: number; y: number; w: number; h: number } | null>(null);
  let preview = $state<{ svg: string; w: number; h: number } | null>(null);
  let layer = $state<HTMLDivElement>();

  const pr = () => host?.querySelector(".pr") as HTMLElement | null;
  const vp = () => host?.querySelector(".vp") as HTMLElement | null;
  function local(e: PointerEvent) {
    const r = layer!.getBoundingClientRect();
    const s = gk.scale();
    return { x: (e.clientX - r.left) / s, y: (e.clientY - r.top) / s };
  }
  function down(e: PointerEvent) {
    if (sel || (e.target as Element).closest("button")) return;
    start = local(e);
    layer!.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    const p = local(e);
    if (start) { sel = null; hover = { x: Math.min(start.x, p.x), y: Math.min(start.y, p.y), w: Math.abs(p.x - start.x), h: Math.abs(p.y - start.y) }; return; }
    if (sel) return;
    // hovering highlights the element under the pointer, like the real tool
    layer!.style.pointerEvents = "none";
    const under = document.elementFromPoint(e.clientX, e.clientY);
    layer!.style.pointerEvents = "";
    const root = pr();
    const target = under && root && root.contains(under) && under !== root ? (under.closest("p, li, h1, h2, h3, table, img, form, dl, div, ul, ol, center") as HTMLElement) : null;
    if (!target || !root?.contains(target)) { hover = null; return; }
    const lr = layer!.getBoundingClientRect(), tr = target.getBoundingClientRect(), s = gk.scale();
    hover = { x: (tr.left - lr.left) / s, y: (tr.top - lr.top) / s, w: tr.width / s, h: tr.height / s };
  }
  function up() {
    if (!start) return;
    start = null;
    if (hover && hover.w > 6 && hover.h > 6) sel = hover;
  }
  function clicked() { if (!sel && hover) sel = hover; }
  function capture(kind: "sel" | "visible" | "full") {
    const root = pr(), sc = vp();
    if (!root || !sc) return;
    let r: { x: number; y: number; w: number; h: number };
    if (kind === "full") r = { x: 0, y: 0, w: root.scrollWidth, h: root.scrollHeight };
    else if (kind === "visible") r = { x: 0, y: sc.scrollTop, w: sc.clientWidth, h: sc.clientHeight };
    else {
      const lr = layer!.getBoundingClientRect(), pr2 = root.getBoundingClientRect(), s = gk.scale();
      r = { x: sel!.x - (pr2.left - lr.left) / s, y: sel!.y - (pr2.top - lr.top) / s, w: sel!.w, h: sel!.h };
    }
    preview = { svg: svgShot(root, r), w: r.w, h: r.h };
  }
  function download() {
    if (!preview) return;
    gk.saveFile(shotName(gk.sim.url), new Blob([preview.svg], { type: "image/svg+xml" }), gk.sim.url, "shot");
    gk.shot = null;
    gk.say(T("Скриншот сохранён в загрузки.", "Screenshot saved to downloads."));
  }
</script>

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class="gk-shot" bind:this={layer} onpointerdown={down} onpointermove={move} onpointerup={up} onclick={clicked}>
  {#if preview}
    <div class="sh-prev" role="dialog" aria-label={T("Скриншот", "Screenshot")}>
      <div class="sh-img"><img src={"data:image/svg+xml;charset=utf-8," + encodeURIComponent(preview.svg)} alt={T("Скриншот", "Screenshot")} style:aspect-ratio="{preview.w} / {preview.h}" /></div>
      <div class="sh-btns">
        <button class="gk-btn" onclick={() => { preview = null; sel = null; hover = null; }}><GkIcon n="arrow-counter-clockwise" /> {T("Заново", "Retry")}</button>
        <button class="gk-btn" onclick={() => (gk.shot = null)}><GkIcon n="x" /> {T("Отмена", "Cancel")}</button>
        <button class="gk-btn primary" onclick={download}><GkIcon n="download-simple" /> {T("Загрузить", "Download")}</button>
      </div>
    </div>
  {:else}
    {#if !sel && !start}
      <div class="sh-tip">{T("Выделите область или щёлкните по элементу страницы. Esc: отмена.", "Drag or click on the page to select a region. Press ESC to cancel.")}</div>
    {/if}
    <div class="sh-top">
      <button class="gk-btn" onclick={() => capture("visible")}><GkIcon n="frame-corners" /> {T("Сохранить видимое", "Save visible")}</button>
      <button class="gk-btn" onclick={() => capture("full")}><GkIcon n="file" /> {T("Сохранить всю страницу", "Save full page")}</button>
      <button class="gk-btn" onclick={() => (gk.shot = null)} aria-label={T("Отмена", "Cancel")}><GkIcon n="x" /></button>
    </div>
    {@const box = sel ?? hover}
    {#if box}
      <div class="sh-box" class:fixed={!!sel} style:left="{box.x}px" style:top="{box.y}px" style:width="{box.w}px" style:height="{box.h}px">
        {#if sel}
          <div class="sh-acts">
            <button class="gk-btn" onclick={() => { sel = null; hover = null; }}>{T("Отмена", "Cancel")}</button>
            <button class="gk-btn primary" onclick={() => capture("sel")}><GkIcon n="download-simple" /> {T("Готово", "Done")}</button>
          </div>
        {/if}
      </div>
    {/if}
  {/if}
</div>

<style>
  .gk-shot { position: absolute; inset: 0; z-index: 40; background: rgba(0, 0, 0, .45); cursor: crosshair; touch-action: none; }
  .sh-tip { position: absolute; left: 50%; top: 40%; transform: translate(-50%, -50%); padding: 16px 22px; border-radius: 10px; background: rgba(28, 27, 34, .85); color: #fff; font-size: 15px; text-align: center; pointer-events: none; max-width: 80%; }
  .sh-top { position: absolute; right: 12px; top: 12px; display: flex; gap: 8px; flex-wrap: wrap; justify-content: flex-end; }
  .sh-top .gk-btn, .sh-acts .gk-btn, .sh-btns .gk-btn { display: inline-flex; align-items: center; gap: 6px; background: #fff; color: #15141a; box-shadow: 0 2px 8px rgba(0, 0, 0, .3); cursor: pointer; }
  .sh-top .gk-btn.primary, .sh-acts .gk-btn.primary, .sh-btns .gk-btn.primary { background: #0061e0; color: #fff; }
  .sh-box { position: absolute; border: 2px dashed #fff; box-shadow: 0 0 0 9999px rgba(0, 0, 0, .2); background: rgba(255, 255, 255, .08); pointer-events: none; }
  .sh-box.fixed { border-style: solid; pointer-events: auto; cursor: default; }
  .sh-acts { position: absolute; right: -2px; top: calc(100% + 8px); display: flex; gap: 6px; }
  .sh-prev { position: absolute; inset: 24px; display: flex; flex-direction: column; gap: 12px; padding: 14px; border-radius: 10px; background: #2b2a33; cursor: default; }
  .sh-img { flex: 1; min-height: 0; display: grid; place-items: center; overflow: auto; background: repeating-conic-gradient(#3a3944 0 25%, #2f2e38 0 50%) 0 0 / 16px 16px; border-radius: 6px; }
  .sh-img img { max-width: 100%; max-height: 100%; background: #fff; box-shadow: 0 4px 20px rgba(0, 0, 0, .4); }
  .sh-btns { display: flex; justify-content: flex-end; gap: 8px; flex-wrap: wrap; }
</style>
