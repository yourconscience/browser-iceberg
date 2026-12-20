<!-- The Proton app menu: a main view with subviews that slide in, the zoom row and the account row. -->
<script lang="ts">
  import type { Gk, Item } from "../gecko.svelte";
  import { appMenu, zoomPct } from "../gkmenus";
  import GkItems from "./GkItems.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk, items }: { gk: Gk; items?: Item[] } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);

  let stack = $state<Item[]>([]);
  const main = $derived(items ?? appMenu(gk));
  // Rebuild the open subview from the fresh menu so checkmarks and lists stay live.
  const view = $derived.by(() => {
    let list = main;
    let title = "";
    for (const s of stack) {
      const found = list.find((x) => x.label === s.label && x.sub);
      if (!found?.sub) return { list: main, title: "" };
      list = found.sub;
      title = found.label ?? "";
    }
    return { list, title };
  });
  const sim = gk.sim;
</script>

<div class="gk-am">
  {#if stack.length}
    <div class="gk-pn-h">
      <button class="gk-tb" onclick={() => (stack = stack.slice(0, -1))} aria-label={T("Назад", "Back")}><GkIcon n="arrow-left" /></button>
      <span class="ttl">{view.title}</span>
    </div>
    <GkItems {gk} items={view.list} onsub={(it) => (stack = [...stack, it])} ondone={() => gk.closePanel()} />
  {:else}
    {#each main as it, i (i)}
      {#if it.account}
        {#if gk.account}
          <button class="gk-acct" onclick={() => gk.openAbout("about:preferences#sync")}>
            <span class="av">{gk.account.slice(0, 1).toUpperCase()}</span>
            <span><b>{gk.account}</b><small>{T("Синхронизировано", "Synced")} · {T("Управление аккаунтом", "Manage account")}</small></span>
          </button>
        {:else}
          <button class="gk-acct" onclick={() => gk.openAbout("about:preferences#sync")}>
            <span class="av"><GkIcon n="user-circle" /></span>
            <span><b>{T(`Войдите в ${gk.brand.name}`, `Sign in to ${gk.brand.name}`)}</b><small>{T("Синхронизируйте закладки, пароли и вкладки", "Sync bookmarks, passwords and tabs")}</small></span>
          </button>
        {/if}
      {:else if it.zoom}
        <div class="gk-zoomrow">
          <span class="lbl">{T("Масштаб", "Zoom")}</span>
          <button onclick={() => sim.zoomOut()} aria-label={T("Уменьшить", "Zoom out")}><GkIcon n="minus" /></button>
          <button class="pct" onclick={() => sim.setZoom(1)} title={T("Сбросить масштаб", "Reset zoom")}>{zoomPct(gk)}</button>
          <button onclick={() => sim.zoomIn()} aria-label={T("Увеличить", "Zoom in")}><GkIcon n="plus" /></button>
          <span class="vsep"></span>
          <button onclick={() => gk.setFull(!gk.fullscreen)} aria-label={T("Во весь экран", "Full screen")} title={T("Во весь экран", "Full screen")}><GkIcon n={gk.fullscreen ? "arrows-in" : "arrows-out"} /></button>
        </div>
      {:else}
        <GkItems {gk} items={[it]} onsub={(x) => (stack = [x])} ondone={() => gk.closePanel()} />
      {/if}
    {/each}
  {/if}
</div>

<style>
  .gk-am { width: 340px; max-width: 100%; }
  .vsep { width: 1px; height: 20px; background: var(--f-panel-line); margin: 0 4px; }
</style>
