<!--
  A web panel: a small second browser beside the page (Vivaldi web panels, Whale sidebar pages,
  Opera sidebar services). It loads .ice pages in a narrow column with its own history.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import { load } from "$lib/web/web.js";
  import Icon from "$lib/Icon.svelte";
  import { fav } from "./kit";

  interface Props { sim: Sim; url: string; onclose?: () => void; onurl?: (u: string) => void; class?: string }
  let { sim, url, onclose, onurl, class: cls = "" }: Props = $props();

  let h = $state<string[]>([]);
  let i = $state(-1);
  let busy = $state(false);
  let page = $state<{ title: string; html: string } | null>(null);
  let scroller: HTMLDivElement;
  const cur = $derived(h[i] ?? "");
  const f = $derived(fav(cur, sim.lang));
  const caps = $derived(sim.caps);
  const classes = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((k) => caps[k]).map((k) => "f-" + k), caps.dark && sim.dark ? "dk" : ""].join(" "));

  function show() {
    const u = cur;
    busy = true;
    sim.later(() => {
      if (u !== cur) return;
      page = load(u, { b: sim.b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: sim.b.sim }) as { title: string; html: string };
      busy = false;
      scroller?.scrollTo({ top: 0 });
    }, 120 + sim.b.sim.lat * 0.6);
  }
  export function go(input: string) {
    const u = normalize(input);
    if (!u) return;
    h = [...h.slice(0, i + 1), u];
    i = h.length - 1;
    onurl?.(u);
    show();
  }
  function step(d: number) { i += d; onurl?.(cur); show(); }
  $effect(() => { const u = url; untrack(() => { if (u && u !== cur) go(u); }); });
  $effect(() => { sim.lang; sim.pageLang; untrack(() => { if (cur) show(); }); });

  function onclick(e: MouseEvent) {
    const a = (e.target as Element).closest("a[href]");
    if (!a) return;
    const href = a.getAttribute("href")!;
    if (/^https?:/.test(href)) { (a as HTMLAnchorElement).target = "_blank"; (a as HTMLAnchorElement).rel = "noopener"; return; }
    e.preventDefault();
    go(href);
  }
  function onsubmit(e: SubmitEvent) {
    e.preventDefault();
    const fm = e.target as HTMLFormElement;
    const q = new URLSearchParams(new FormData(fm) as any).toString();
    go((fm.getAttribute("action") || cur) + (q ? "?" + q : ""));
  }
</script>

<section class="wp {cls}" aria-label={page?.title ?? display(cur, true)}>
  <header>
    <button aria-label={sim.t("Назад", "Back")} disabled={i <= 0} onclick={() => step(-1)}><Icon name="arrow-left" /></button>
    <button aria-label={sim.t("Вперёд", "Forward")} disabled={i >= h.length - 1} onclick={() => step(1)}><Icon name="arrow-right" /></button>
    <button aria-label={sim.t("Обновить", "Reload")} onclick={show}><Icon name="arrow-clockwise" /></button>
    <span class="ti">{#if f}<i style:background={f.color}>{f.letter}</i>{/if}<b>{page?.title ?? display(cur, true)}</b></span>
    <button aria-label={sim.t("Открыть в новой вкладке", "Open in new tab")} title={sim.t("Открыть в новой вкладке", "Open in new tab")} onclick={() => sim.newTab(cur)}><Icon name="arrow-square-out" /></button>
    {#if onclose}<button aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}
  </header>
  <div class="bar" class:busy></div>
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="body" bind:this={scroller} {onclick} {onsubmit}><div class={classes} lang={sim.lang}>{@html page?.html ?? ""}</div></div>
</section>

<style>
  .wp { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--k-bg, #fff); color: var(--k-ink, #111); }
  header { display: flex; align-items: center; gap: 2px; padding: 6px; min-height: 42px; }
  header button { flex: none; width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: var(--k-r, 6px); background: transparent; font-size: 15px; cursor: default; }
  header button:hover:not(:disabled) { background: var(--k-hi, rgba(0, 0, 0, .06)); }
  header button:disabled { opacity: .35; }
  .ti { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; padding: 0 6px; font-size: 13px; }
  .ti b { font-weight: 600; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ti i { flex: none; width: 16px; height: 16px; border-radius: 4px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }
  .bar { height: 2px; background: transparent; }
  .bar.busy { background: linear-gradient(90deg, transparent, var(--k-acc, #0f6cbd), transparent); background-size: 50% 100%; background-repeat: no-repeat; animation: wp 1s linear infinite; }
  @keyframes wp { from { background-position: -60% 0; } to { background-position: 160% 0; } }
  .body { flex: 1; min-height: 0; overflow: auto; container-type: inline-size; background: #fff; font-size: 15px; }
  .body :global(.pr) { padding: 10px; }
  @media (pointer: coarse) { header button { width: 40px; height: 40px; } }
</style>
