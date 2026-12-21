<!--
  iCab's Link Manager: a split window with every link of the page on the left and the chosen page on
  the right, so a long list of links can be looked through without opening windows. Open takes the
  browser window there.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import type { Rect } from "$sim/skins/retro/os.svelte";
  import { load } from "$lib/web/web.js";
  import AquaPanel from "./AquaPanel.svelte";

  interface Props { sim: Sim; compact: boolean; rect: Rect; onclose: () => void }
  let { sim, compact, rect, onclose }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const links = $derived.by(() => {
    const d = new DOMParser().parseFromString(sim.page?.html ?? "", "text/html");
    const seen = new Set<string>();
    return [...d.querySelectorAll("a[href]")].map((a) => ({ t: (a.textContent ?? "").trim() || a.getAttribute("href")!, u: a.getAttribute("href")! }))
      .filter((x) => !/^https?:/.test(x.u) && !seen.has(x.u) && seen.add(x.u));
  });
  let sel = $state(0);
  const cur = $derived(links[Math.min(sel, links.length - 1)]);
  const preview = $derived.by(() => {
    if (!cur) return null;
    const u = normalize(cur.u);
    if (!u) return null;
    const p = load(u, { b: sim.b, lang: sim.lang, caps: sim.caps, sim: sim.b.sim }) as { title: string; html: string };
    return { url: u, ...p };
  });
  function inPreview(e: MouseEvent) {
    const a = (e.target as Element).closest("a[href]");
    if (!a) return;
    e.preventDefault();
    const i = links.findIndex((x) => normalize(x.u) === normalize(a.getAttribute("href")!));
    if (i >= 0) sel = i;
  }
</script>

<AquaPanel title={T("Менеджер ссылок", "Link Manager")} {rect} {compact} z={348} done={T("Готово", "Done")} {onclose}>
  <div class="lm">
    <div class="ll aq-sb" role="listbox" aria-label={T("Ссылки страницы", "Links on the page")}>
      {#each links as l, i (l.u)}<button role="option" aria-selected={i === sel} class:sel={i === sel} onclick={() => (sel = i)} ondblclick={() => { sim.go(l.u); onclose(); }}><b>{l.t}</b><small>{display(normalize(l.u) ?? l.u, false)}</small></button>{:else}<p>{T("На странице нет ссылок.", "This page has no links.")}</p>{/each}
    </div>
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="pv aq-sb" onclick={inPreview}>
      {#if preview}<div class="pr ua-modern f-img f-forms f-tables f-font f-css f-png">{@html preview.html}</div>{/if}
    </div>
  </div>
  <div class="ft"><span>{links.length} {T("ссылок", "links")}</span><button class="aq-btn def" disabled={!cur} onclick={() => { if (cur) { sim.go(cur.u); onclose(); } }}>{T("Открыть", "Open")}</button></div>
</AquaPanel>

<style>
  .lm { flex: 1; min-height: 0; display: flex; border-top: 1px solid #9a9a9a; }
  .ll { width: 38%; flex: none; overflow: auto; background: #fff; border-right: 1px solid #9a9a9a; }
  .ll button { width: 100%; display: flex; flex-direction: column; gap: 1px; padding: 4px 8px; border: 0; border-bottom: 1px solid #eee; background: none; text-align: left; font: 12px/1.3 var(--aq-font); cursor: default; color: #000; }
  .ll button.sel { background: var(--aq-sel-flat); color: #fff; } .ll small { color: #777; font-size: 10px; } .ll .sel small { color: #e3ebff; }
  .ll p { padding: 12px; color: #777; font-size: 12px; }
  .pv { flex: 1; min-width: 0; overflow: auto; background: #fff; zoom: .8; }
  .ft { flex: none; display: flex; align-items: center; justify-content: space-between; padding: 6px 10px; font-size: 11px; }
  :global(.ap.compact) .lm { flex-direction: column; } :global(.ap.compact) .ll { width: auto; height: 40%; border-right: 0; border-bottom: 1px solid #9a9a9a; }
  :global(.ap.compact) .ll button { min-height: 44px; }
</style>
