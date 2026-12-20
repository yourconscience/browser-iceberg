<!-- A window of the suite: title bar, the program, a status bar that starts with the component bar. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { mark } from "$lib/icons.js";
  import type { Suite, SWin } from "../sm.svelte";
  import SmBar from "./SmBar.svelte";
  interface Props { suite: Suite; w: SWin; title: string; children: Snippet; status?: string; cells?: string[] }
  let { suite, w, title, children, status = "", cells = [] }: Props = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  function drag(e: PointerEvent, size = false) {
    if (w.max || suite.gk.compact || (e.target as Element).closest("button")) return;
    const s = suite.gk.scale(), x0 = e.clientX, y0 = e.clientY, p = { ...w };
    const W = suite.gk.root?.offsetWidth ?? 1200, H = suite.gk.root?.offsetHeight ?? 700;
    const mv = (ev: PointerEvent) => {
      const dx = (ev.clientX - x0) / s, dy = (ev.clientY - y0) / s;
      if (size) { w.w = Math.max(340, p.w + dx); w.h = Math.max(240, p.h + dy); }
      else { w.x = Math.min(W - 80, Math.max(80 - p.w, p.x + dx)); w.y = Math.min(H - 40, Math.max(0, p.y + dy)); }
    };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
</script>

<div class="sw" class:max={w.max} role="dialog" tabindex="-1" aria-label={title} style:z-index={w.z} style:left="min({w.x}px, max(0px, 100% - {w.w}px))" style:top="min({w.y}px, max(0px, 100% - {w.h}px))" style:width="min({w.w}px, 100%)" style:height="min({w.h}px, 100%)" onpointerdowncapture={() => suite.raise(w)}>
  <div class="ttl" class:off={!suite.front(w.kind)} role="presentation" onpointerdown={(e) => drag(e)} ondblclick={(e) => { if (!(e.target as Element).closest("button")) w.max = !w.max; }}>
    {@html mark(suite.gk.b)}<span class="tx">{title}</span>
    <div class="gk-wc" data-os="win">
      {#if !suite.gk.compact}
        <button onclick={() => (w.min = true)} aria-label={T("Свернуть", "Minimize")}><svg viewBox="0 0 10 10"><path d="M0 5.5h10" stroke="currentColor" fill="none" /></svg></button>
        <button onclick={() => (w.max = !w.max)} aria-label={w.max ? T("Восстановить", "Restore") : T("Развернуть", "Maximize")}><svg viewBox="0 0 10 10" fill="none" stroke="currentColor">{#if w.max}<path d="M2.5 2.5V1h6.500v6.500H7.500" /><rect x=".5" y="2.500" width="7" height="7" />{:else}<rect x=".5" y=".5" width="9" height="9" />{/if}</svg></button>
      {/if}
      <button class="x" onclick={() => suite.close(w.kind)} aria-label={T("Закрыть", "Close")}><svg viewBox="0 0 10 10"><path d="M.5.5l9 9M9.500.5l-9 9" stroke="currentColor" fill="none" /></svg></button>
    </div>
  </div>
  {@render children()}
  <div class="stb" role="status"><SmBar {suite} here={w.kind} /><span class="m">{status}</span>{#each cells as c (c)}<span class="cell">{c}</span>{/each}</div>
  {#if !w.max}<div class="rs" role="presentation" onpointerdown={(e) => drag(e, true)}></div>{/if}
</div>
