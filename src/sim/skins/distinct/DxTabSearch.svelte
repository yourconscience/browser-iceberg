<!-- Every open tab in one list, with search, close, and the recently closed ones. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { fav, tabTitle } from "./kit";
  interface Props { sim: Sim; names: Record<string, [string, string]>; onpick: (i: number) => void; note?: (i: number) => string; class?: string; focus?: boolean }
  let { sim, names, onpick, note, class: cls = "", focus = true }: Props = $props();
  let q = $state("");
  const s = $derived(q.trim().toLowerCase());
  const list = $derived(sim.tabs.map((t, i) => ({ i, id: t.id, title: tabTitle(sim, i, names), url: t.h[t.i] ?? "" })).filter((x) => !s || x.title.toLowerCase().includes(s) || x.url.includes(s)));
  const closed = $derived([...sim.closed].reverse().slice(0, 6));
</script>

<div class="ts {cls}">
  <label><Icon name="magnifying-glass" /><input bind:value={q} placeholder={sim.t("Поиск по вкладкам", "Search tabs")} aria-label={sim.t("Поиск по вкладкам", "Search tabs")} {@attach (el) => { if (focus) (el as HTMLInputElement).focus(); }}
    onkeydown={(e) => { if (e.key === "Enter" && list[0]) { e.preventDefault(); onpick(list[0].i); } }} /></label>
  <h4>{sim.t(`Открытые вкладки: ${sim.tabs.length}`, `Open tabs: ${sim.tabs.length}`)}</h4>
  {#each list as x (x.id)}
    {@const f = fav(x.url, sim.lang)}
    <div class="r" class:on={x.i === sim.ti}>
      <button class="m" onclick={() => onpick(x.i)}>{#if f}<i style:background={f.color}>{f.letter}</i>{:else}<span class="g"><Icon name="browser" /></span>{/if}<span class="t"><b>{x.title}</b><small>{note?.(x.i) || display(x.url, true) || sim.t("Стартовая страница", "Start page")}</small></span></button>
      <button class="x" aria-label={sim.t("Закрыть вкладку", "Close tab")} onclick={() => sim.closeTab(x.i)}><Icon name="x" /></button>
    </div>
  {:else}<p>{sim.t("Таких вкладок нет.", "No tabs match.")}</p>{/each}
  {#if closed.length}
    <h4>{sim.t("Недавно закрытые", "Recently closed")}</h4>
    {#each closed as c, k (k)}
      {@const u = c.h[c.i] ?? ""}
      <div class="r"><button class="m" onclick={() => { const at = sim.closed.length - 1 - k; const [x] = sim.closed.splice(at, 1); sim.closed.push(x); sim.reopenClosed(); }}><span class="g"><Icon name="arrow-counter-clockwise" /></span><span class="t"><b>{display(u, true) || sim.t("Новая вкладка", "New tab")}</b></span></button></div>
    {/each}
  {/if}
</div>

<style>
  .ts { width: 340px; max-width: 100%; max-height: min(560px, 70vh); overflow: auto; padding: 8px; font-size: 13px; }
  label { display: flex; align-items: center; gap: 8px; height: 36px; padding: 0 12px; margin-bottom: 4px; border-radius: var(--k-r, 8px); background: var(--k-field); border: 1px solid var(--k-line); color: var(--k-mut); }
  input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; }
  h4 { margin: 10px 8px 4px; font-size: 11.5px; font-weight: 600; color: var(--k-mut); }
  p { margin: 8px; color: var(--k-mut); }
  .r { display: flex; align-items: center; border-radius: var(--k-r, 8px); }
  .r:hover { background: var(--k-hi); }
  .r.on { background: var(--k-sel, var(--k-hi)); box-shadow: inset 3px 0 0 var(--k-acc); }
  .m { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; min-height: 42px; padding: 5px 10px; border: 0; background: transparent; text-align: left; cursor: pointer; }
  .m i { flex: none; width: 20px; height: 20px; border-radius: 5px; display: grid; place-items: center; color: #fff; font: 700 11px/1 system-ui; }
  .g { flex: none; width: 20px; display: grid; place-items: center; font-size: 17px; color: var(--k-mut); }
  .t { min-width: 0; display: flex; flex-direction: column; }
  .t b { font-weight: 500; } .t b, .t small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .t small { color: var(--k-mut); font-size: 11.5px; }
  .x { flex: none; width: 30px; height: 30px; margin-right: 4px; display: grid; place-items: center; border: 0; border-radius: 6px; background: transparent; cursor: pointer; }
  .x:hover { background: var(--k-hi); }
  @media (pointer: coarse) { .x { width: 42px; height: 42px; } }
</style>
