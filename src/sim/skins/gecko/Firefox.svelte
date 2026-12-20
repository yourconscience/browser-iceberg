<!--
  Firefox 2026 and the forks that keep its window: LibreWolf (uBlock Origin on the toolbar, no
  sponsored content, strict defaults), Waterfox (status bar, tree tabs, private tabs, its own ad
  blocker) and Mullvad Browser (always private, letterboxed, security levels).
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { Gk, BRANDS, hostOf, isWeb, type Item, type Kind } from "./gecko.svelte";
  import GkWindow from "./parts/GkWindow.svelte";
  import GkIcon from "./parts/GkIcon.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  const gk = new Gk(sim, b, BRANDS[(b.id in BRANDS ? b.id : "firefox") as Kind]);
  // svelte-ignore state_referenced_locally
  const wf = gk.brand.kind === "waterfox";
  const T = (ru: string, en: string) => gk.t(ru, en);

  const steps = $derived([T("Поиск", "Looking up"), T("Соединение с", "Connecting to"), T("Ожидание", "Waiting for"), T("Передача данных с", "Transferring data from")]);
  const status = $derived.by(() => {
    if (sim.status) return sim.status;
    const t = sim.tab;
    if (t?.busy && isWeb(sim.url)) return `${steps[Math.min(3, Math.floor(t.progress * 4.4))]} ${hostOf(sim.url)}...`;
    return T("Готово", "Done");
  });
  const blk = $derived(gk.blocking());
  const menuExtra = (link: string | null): Item[] => (wf && link && !/^https?:/.test(link) ? [{ label: T("Открыть ссылку в новой приватной вкладке", "Open link in new private tab"), act: () => { gk.newPrivateTab(); sim.go(link); } }] : []);
</script>

{#snippet bar()}
  {#if wf && gk.x.status !== false && !gk.fullscreen}
    <div class="gk-status" role="status">
      <span class="st">{status}</span>
      {#if sim.tab?.busy}<span class="meter"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></span>{/if}
      {#if gk.privTabActive}<span><GkIcon n="mask" size="13px" /> {T("Приватная вкладка", "Private tab")}</span>{/if}
      <button onclick={() => isWeb(sim.url) ? gk.openPanel("etp") : gk.openAbout("about:preferences#lookfeel")} title={T("Блокировщик рекламы", "Ad blocker")}><GkIcon n={gk.blockerOn ? "shield-check" : "shield-slash"} size="13px" />{blk.blocked.length}</button>
      <button onclick={() => sim.zoomOut()} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="minus" size="11px" /></button>
      <button onclick={() => sim.setZoom(1)} title={T("Сбросить масштаб", "Reset zoom")}>{Math.round(sim.zoom * 100)}%</button>
      <button onclick={() => sim.zoomIn()} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="plus" size="11px" /></button>
    </div>
  {/if}
{/snippet}

<GkWindow {gk} {compact} tree={wf} bottom={wf ? bar : undefined} {menuExtra}
  keys={(e) => { if (wf && e.altKey && (e.ctrlKey || e.metaKey) && e.code === "KeyP") { gk.newPrivateTab(); return true; } return false; }} />
