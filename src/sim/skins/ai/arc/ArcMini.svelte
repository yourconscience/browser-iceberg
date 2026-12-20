<!--
  Arc's two floating browsers. Peek: a link previewed over the current page, expandable into a
  tab. Little Arc: a small separate window for a quick lookup, which can be moved into a space.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import AiPageView from "../shared/AiPageView.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import { MiniNav } from "../shared/mini.svelte";

  interface Props { sim: Sim; /** What the small window is called, and the browser it opens pages in. */ name?: string; host?: string; mode: "peek" | "little"; url: string; compact: boolean; onopen: (url: string) => void; onclose: () => void }
  let { sim, name = "Little Arc", host = "Arc", mode, url, compact, onopen, onclose }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const nav = new MiniNav(sim);
  // svelte-ignore state_referenced_locally
  if (url) nav.go(url);
  let q = $state("");
  let input = $state<HTMLInputElement>();
  $effect(() => { if (!nav.url) input?.focus(); });

  // Little Arc can be dragged by its title bar.
  let pos = $state({ x: 0, y: 0 });
  let drag: { x: number; y: number; px: number; py: number } | null = null;
  function down(e: PointerEvent) {
    if (mode !== "little" || compact || (e.target as Element).closest("button, input")) return;
    drag = { x: e.clientX, y: e.clientY, px: pos.x, py: pos.y };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) { if (drag) pos = { x: drag.px + e.clientX - drag.x, y: drag.py + e.clientY - drag.y }; }
  function up() { drag = null; }
</script>

{#snippet body()}
  {#if nav.url}
    <div class="mn-page" data-host={nav.url.split("/")[0]} data-page={nav.url.split("?")[0]}>
      {#if nav.busy}<div class="mn-prog"></div>{/if}
      <AiPageView {sim} page={nav.page} onlink={(u) => nav.go(u)} />
    </div>
  {:else}
    <form class="mn-ask" onsubmit={(e) => { e.preventDefault(); if (q.trim()) nav.go(q); }}>
      <Icon name="magnifying-glass" size="18px" />
      <input bind:this={input} bind:value={q} placeholder={t("Поиск или адрес", "Search or Enter URL...")} aria-label={t("Адрес", "Address")} spellcheck="false" autocomplete="off" />
    </form>
    <div class="mn-hint">{t(`${name}: маленькое окно для быстрых дел. Потом страницу можно перенести в обычную вкладку.`, `${name}: a small window for quick lookups. Turn the page into a regular tab when you want to keep it.`)}</div>
  {/if}
{/snippet}

{#if mode === "peek"}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="pk-scrim" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
    <div class="pk" role="dialog" aria-label="Peek">
      <div class="pk-bar">
        <button class="mn-b" onclick={() => nav.back()} disabled={!nav.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
        <AiFavicon url={nav.url} size={14} busy={nav.busy} />
        <span class="pk-u">{display(nav.url, true)}</span>
        <button class="mn-b" onclick={() => { onclose(); onopen(nav.url); }} title={t("Открыть во вкладке", "Open as tab")} aria-label={t("Открыть во вкладке", "Open as tab")}><Icon name="arrows-out" /></button>
        <button class="mn-b" onclick={onclose} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button>
      </div>
      {@render body()}
    </div>
  </div>
{:else}
  <div class="la" class:compact role="dialog" aria-label={name} style:transform={compact ? null : `translate(${pos.x}px, ${pos.y}px)`}>
    <div class="la-bar" onpointerdown={down} onpointermove={move} onpointerup={up} role="toolbar" tabindex="-1">
      <span class="lights"><button class="l r" onclick={onclose} aria-label={t("Закрыть", "Close")}></button><i></i><i></i></span>
      <button class="mn-b" onclick={() => nav.back()} disabled={!nav.canBack} aria-label={t("Назад", "Back")}><Icon name="arrow-left" /></button>
      <span class="la-u">{#if nav.url}<AiFavicon url={nav.url} size={13} busy={nav.busy} />{nav.page?.title ?? display(nav.url, true)}{:else}{name}{/if}</span>
      <button class="la-open" onclick={() => { if (nav.url) { onclose(); onopen(nav.url); } }} disabled={!nav.url} title={t(`Перенести в ${host}`, `Open in ${host}`)}><Icon name="sidebar-simple" />{t(`В ${host}`, `Open in ${host}`)}</button>
    </div>
    {@render body()}
  </div>
{/if}

<style>
  .pk-scrim { position: absolute; inset: 0; z-index: 62; display: grid; place-items: center; background: rgba(0, 0, 0, .28); animation: pk-fade .18s ease-out; }
  @keyframes pk-fade { from { background: rgba(0, 0, 0, 0); } }
  .pk { width: min(900px, calc(100% - 64px)); height: calc(100% - 64px); display: flex; flex-direction: column; border-radius: 12px; overflow: hidden; background: #fff; box-shadow: 0 30px 90px -20px rgba(0, 0, 0, .6), 0 0 0 .5px rgba(0, 0, 0, .2); animation: pk-in .22s cubic-bezier(.2, .8, .2, 1); }
  @keyframes pk-in { from { transform: scale(.92); opacity: 0; } }
  .pk-bar, .la-bar { display: flex; align-items: center; gap: 6px; height: 38px; padding: 0 8px; background: var(--mn-bar, #f3f3f5); color: var(--mn-ink, #1d1d1f); font: 12.5px/1 -apple-system, "SF Pro Text", system-ui, sans-serif; border-bottom: 1px solid rgba(0, 0, 0, .08); flex: none; }
  .pk-u { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 550; }
  .mn-b { width: 28px; height: 28px; display: grid; place-items: center; border: 0; border-radius: 7px; background: none; color: inherit; cursor: pointer; }
  .mn-b:hover:not(:disabled) { background: rgba(127, 127, 127, .16); }
  .mn-b:disabled { opacity: .3; }
  .mn-page { position: relative; flex: 1; min-height: 0; }
  .mn-prog { position: absolute; left: 0; top: 0; height: 2px; width: 60%; background: #0a84ff; z-index: 2; animation: mn-p 1s ease-in-out infinite; }
  @keyframes mn-p { from { transform: translateX(-100%); } to { transform: translateX(170%); } }
  .la { position: absolute; right: 28px; top: 26px; z-index: 64; width: 430px; height: min(540px, calc(100% - 52px)); display: flex; flex-direction: column; border-radius: 12px; overflow: hidden; background: #fff;
    box-shadow: 0 0 0 .5px rgba(0, 0, 0, .25), 0 28px 70px -16px rgba(0, 0, 0, .55); animation: pk-in .22s cubic-bezier(.2, .8, .2, 1); }
  .la.compact { inset: 10px; width: auto; height: auto; }
  .la-bar { cursor: grab; }
  .lights { display: flex; gap: 7px; margin-right: 6px; }
  .lights i, .lights .l { width: 12px; height: 12px; border-radius: 50%; background: #d4d4d6; border: 0; padding: 0; }
  .lights .r { background: #ff5f57; cursor: pointer; }
  .la-u { flex: 1; min-width: 0; display: flex; align-items: center; gap: 6px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; font-weight: 600; }
  .la-open { display: inline-flex; align-items: center; gap: 5px; height: 26px; padding: 0 9px; border: 0; border-radius: 7px; background: rgba(127, 127, 127, .14); color: inherit; font: inherit; font-weight: 600; cursor: pointer; white-space: nowrap; }
  .la-open:disabled { opacity: .4; }
  .mn-ask { display: flex; align-items: center; gap: 10px; margin: 18px; padding: 0 14px; height: 48px; border-radius: 12px; background: #f3f3f5; color: #6e6e73; }
  .mn-ask input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: 500 16px/1 -apple-system, system-ui, sans-serif; color: #1d1d1f; }
  .mn-hint { margin: 0 22px; color: #6e6e73; font: 13px/1.45 -apple-system, system-ui, sans-serif; }
  :global(.arc.dark) .pk-bar, :global(.arc.dark) .la-bar { --mn-bar: #2a2a2e; --mn-ink: #f2f2f7; border-color: rgba(255, 255, 255, .08); }
  :global(.arc.dark) .la, :global(.arc.dark) .pk { background: #1c1c1e; }
  :global(.arc.dark) .mn-ask { background: #2a2a2e; color: #a1a1a6; }
  :global(.arc.dark) .mn-ask input { color: #f2f2f7; }
  @media (pointer: coarse) { .mn-b { width: 40px; height: 40px; } .pk-bar, .la-bar { height: 46px; } }
</style>
