<!-- The second page of a split view: its own address, back button and history, next to the active tab. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import { MiniNav } from "../ai/shared/mini.svelte";
  import AiPageView from "../ai/shared/AiPageView.svelte";
  import type { Cr } from "./kit.svelte";
  import CrFav from "./CrFav.svelte";

  interface Props { cr: Cr; url: string; width: number; onwidth: (w: number) => void; onclose: () => void; onswap: (url: string) => void }
  let { cr, url, width, onwidth, onclose, onswap }: Props = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
  // svelte-ignore state_referenced_locally
  const nav = new MiniNav(cr.sim);
  let box: HTMLDivElement;
  let q = $state("");
  let typing = $state(false);
  // svelte-ignore state_referenced_locally
  nav.go(url);
  $effect(() => { if (!typing) q = display(nav.url, true); });
  function drag(e: PointerEvent) {
    e.preventDefault();
    const host = box.parentElement!, r = host.getBoundingClientRect();
    const mv = (ev: PointerEvent) => onwidth(Math.min(75, Math.max(25, ((r.right - ev.clientX) / r.width) * 100)));
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
</script>

<div class="pane" bind:this={box} style:width="{width}%">
  <!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
  <div class="hd" role="separator" aria-orientation="vertical" aria-valuenow={Math.round(width)} tabindex="0" onpointerdown={drag} ondblclick={() => onwidth(50)}
    onkeydown={(e) => { if (e.key === "ArrowLeft") onwidth(Math.min(75, width + 5)); if (e.key === "ArrowRight") onwidth(Math.max(25, width - 5)); }}><i></i></div>
  <div class="in">
    <div class="b">
      <button disabled={!nav.canBack} onclick={() => nav.back()} aria-label={t("Назад во второй панели", "Back in the second pane")}><Icon name="arrow-left" size="16px" /></button>
      <form onsubmit={(e) => { e.preventDefault(); typing = false; nav.go(q); }}><CrFav {cr} url={nav.url} busy={nav.busy} /><input bind:value={q} onfocus={(e) => { typing = true; (e.target as HTMLInputElement).select(); }} onblur={() => (typing = false)} aria-label={t("Адрес второй панели", "Second pane address")} spellcheck="false" autocomplete="off" /></form>
      <button onclick={() => { const u = nav.url; onswap(u); nav.go(cr.sim.url); }} aria-label={t("Поменять местами", "Swap sides")} title={t("Поменять местами", "Swap sides")}><Icon name="arrows-clockwise" size="16px" /></button>
      <button onclick={onclose} aria-label={t("Закрыть вторую панель", "Close second pane")} title={t("Закрыть", "Close")}><Icon name="x" size="16px" /></button>
    </div>
    <div class="pg"><AiPageView sim={cr.sim} page={nav.page} onlink={(u) => nav.go(u)} /></div>
  </div>
</div>

<style>
  .pane { flex: none; display: flex; min-width: 0; background: var(--cr-tool, #fff); color: var(--cr-ink, #1f1f1f); }
  .hd { width: 9px; flex: none; display: grid; place-items: center; cursor: col-resize; background: var(--cr-frame, #dfe3e7); touch-action: none; } .hd i { width: 3px; height: 44px; border-radius: 2px; background: var(--cr-sep, #aeb4bc); } .hd:hover i, .hd:focus-visible i { background: var(--cr-accent, #0b57d0); } .hd:focus-visible { outline: 0; }
  .in { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .b { flex: none; display: flex; align-items: center; gap: 4px; height: 38px; padding: 0 6px; border-bottom: 1px solid var(--cr-sep-soft, #e3e3e3); }
  .b button { width: 30px; height: 30px; padding: 0; border: 0; border-radius: 8px; display: grid; place-items: center; background: transparent; color: var(--cr-icon, #474747); cursor: default; flex: none; } .b button:hover:not(:disabled) { background: var(--cr-hover, rgba(127, 127, 127, .15)); } .b button:disabled { opacity: .35; }
  form { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; height: 28px; padding: 0 10px; border-radius: 8px; background: var(--cr-omni, #edf2fa); } input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: 13px/1 var(--cr-font, system-ui); }
  .pg { position: relative; flex: 1; min-height: 0; background: #fff; container-type: inline-size; }
</style>
