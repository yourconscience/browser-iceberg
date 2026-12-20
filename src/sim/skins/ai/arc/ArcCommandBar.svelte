<!--
  Arc's command bar (Cmd+T, Cmd+L): one field that opens addresses, searches Icepick, switches to
  open tabs in any space, reopens history, finds pages of the .ice web and runs browser actions.
-->
<script lang="ts" module>
  export interface CmdAction { id: string; label: string; icon: string; keys?: string; run: () => void }
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { normalize, display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import { searchIx } from "../shared/brain";

  interface Row { group: string; icon?: string; url?: string; title: string; sub?: string; hint: string; run: () => void }
  interface Props {
    sim: Sim;
    mode: "new" | "edit";
    actions: CmdAction[];
    spaceOf: (tabId: number) => string;
    ongo: (url: string) => void;
    onswitch: (i: number) => void;
    onclose: () => void;
  }
  let { sim, mode, actions, spaceOf, ongo, onswitch, onclose }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);

  // svelte-ignore state_referenced_locally
  let text = $state(mode === "edit" ? sim.displayUrl(true) : "");
  let sel = $state(0);
  let input = $state<HTMLInputElement>();
  $effect(() => { input?.focus(); if (mode === "edit") input?.select(); });

  const has = (s: string, q: string) => s.toLowerCase().includes(q);
  const rows = $derived.by(() => {
    const q = text.trim(), lq = q.toLowerCase();
    const out: Row[] = [];
    if (q && !(mode === "edit" && q === sim.displayUrl(true))) {
      const n = normalize(q);
      if (n && !n.startsWith("search.ice/?q=")) out.push({ group: "", url: n, title: display(n, true), sub: t("Открыть адрес", "Open address"), hint: t("Открыть", "Open"), run: () => ongo(n) });
      else out.push({ group: "", icon: "magnifying-glass", title: q, sub: t("Поиск в Ледорубе", "Search Icepick"), hint: t("Искать", "Search"), run: () => ongo("search.ice/?q=" + encodeURIComponent(q)) });
    }
    const tabs = sim.tabs.map((tb, i) => ({ tb, i })).filter(({ tb }) => tb.h[tb.i] && tb.h[tb.i] !== "newtab" && (!q || has(tb.title, lq) || has(tb.h[tb.i], lq)));
    for (const { tb, i } of tabs.slice(0, q ? 4 : 5)) out.push({ group: t("Вкладки", "Tabs"), url: tb.h[tb.i], title: tb.title || display(tb.h[tb.i], true), sub: spaceOf(tb.id), hint: i === sim.ti ? t("Текущая", "Current") : t("Перейти", "Switch to Tab"), run: () => onswitch(i) });
    if (q) for (const d of searchIx(q, sim.lang, 5)) out.push({ group: t("Страницы сети .ice", "Pages on the .ice web"), url: d.url, title: d.title, sub: display(d.url, true), hint: t("Открыть", "Open"), run: () => ongo(d.url) });
    const seen = new Set<string>();
    const hist = [...sim.visits].reverse().filter((v) => !seen.has(v.url) && seen.add(v.url) && (!q || has(v.title, lq) || has(v.url, lq)));
    for (const v of hist.slice(0, q ? 3 : 4)) out.push({ group: t("История", "History"), url: v.url, title: v.title || v.url, sub: display(v.url, true), hint: t("Открыть", "Open"), run: () => ongo(v.url) });
    for (const a of actions.filter((a) => !q || has(a.label, lq)).slice(0, q ? 4 : 6)) out.push({ group: t("Действия", "Actions"), icon: a.icon, title: a.label, sub: a.keys, hint: t("Выполнить", "Run"), run: a.run });
    return out;
  });
  $effect(() => { rows; sel = 0; });

  function onkeydown(e: KeyboardEvent) {
    if (e.key === "ArrowDown") { sel = Math.min(rows.length - 1, sel + 1); e.preventDefault(); }
    else if (e.key === "ArrowUp") { sel = Math.max(0, sel - 1); e.preventDefault(); }
    else if (e.key === "Enter") { e.preventDefault(); const r = rows[sel]; if (r) { onclose(); r.run(); } }
    else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onclose(); }
  }
  let list = $state<HTMLDivElement>();
  $effect(() => { list?.querySelector(`[data-i="${sel}"]`)?.scrollIntoView({ block: "nearest" }); });
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="cb-scrim" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="cb" role="dialog" aria-label={t("Командная строка", "Command bar")}>
    <div class="cb-in">
      <Icon name={mode === "edit" ? "globe" : "magnifying-glass"} size="18px" />
      <input bind:this={input} bind:value={text} {onkeydown} spellcheck="false" autocomplete="off" placeholder={t("Найдите вкладку, страницу или команду...", "Search or Enter URL...")} aria-label={t("Командная строка", "Command bar")} />
      {#if text}<button class="cb-x" onclick={() => { text = ""; input?.focus(); }} aria-label={t("Очистить", "Clear")}><Icon name="x" /></button>{/if}
    </div>
    <div class="cb-list" bind:this={list} role="listbox">
      {#each rows as r, i (i)}
        {#if r.group && r.group !== rows[i - 1]?.group}<div class="cb-g">{r.group}</div>{/if}
        <button class="cb-r" class:on={i === sel} data-i={i} role="option" aria-selected={i === sel} onpointerenter={() => (sel = i)} onclick={() => { onclose(); r.run(); }}>
          <span class="cb-ic">{#if r.icon}<Icon name={r.icon} size="15px" />{:else}<AiFavicon url={r.url ?? ""} size={18} />{/if}</span>
          <span class="cb-t">{r.title}</span>
          {#if r.sub}<span class="cb-s">{r.sub}</span>{/if}
          <span class="cb-h">{r.hint} <Icon name="arrow-right" /></span>
        </button>
      {:else}
        <div class="cb-empty">{t("Ничего не нашлось", "No matches")}</div>
      {/each}
    </div>
  </div>
</div>

<style>
  .cb-scrim { position: absolute; inset: 0; z-index: 70; display: flex; justify-content: center; align-items: flex-start; padding-top: min(16vh, 140px); background: rgba(0, 0, 0, .08); }
  .cb { width: min(660px, calc(100% - 24px)); max-height: min(560px, 80%); display: flex; flex-direction: column; border-radius: 14px; background: var(--cb-bg, rgba(255, 255, 255, .97)); color: var(--cb-ink, #1d1d1f);
    box-shadow: 0 0 0 .5px rgba(0, 0, 0, .16), 0 30px 80px -20px rgba(0, 0, 0, .45), 0 10px 24px -12px rgba(0, 0, 0, .25); overflow: hidden; backdrop-filter: blur(20px); animation: cb-in .16s ease-out; }
  @keyframes cb-in { from { transform: scale(.97) translateY(-6px); opacity: 0; } }
  .cb-in { display: flex; align-items: center; gap: 10px; padding: 0 14px; height: 56px; border-bottom: 1px solid var(--cb-line, rgba(0, 0, 0, .08)); color: var(--cb-muted, #8a8a8e); }
  .cb-in input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: var(--cb-ink, #1d1d1f); font: 500 19px/1.2 -apple-system, "SF Pro Display", "Helvetica Neue", system-ui, sans-serif; }
  .cb-in input::placeholder { color: var(--cb-muted, #a1a1a6); }
  .cb-x { border: 0; background: rgba(127, 127, 127, .15); color: inherit; width: 22px; height: 22px; border-radius: 50%; display: grid; place-items: center; cursor: pointer; }
  .cb-list { overflow: auto; padding: 6px; }
  .cb-g { padding: 8px 10px 4px; font: 600 11px/1 -apple-system, system-ui, sans-serif; color: var(--cb-muted, #8a8a8e); }
  .cb-r { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 6px 10px; border: 0; border-radius: 9px; background: none; color: inherit; font: 14px/1.2 -apple-system, "SF Pro Text", system-ui, sans-serif; text-align: left; cursor: default; }
  .cb-r.on { background: var(--cb-hi, rgba(10, 100, 216, .12)); }
  .cb-ic { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border-radius: 7px; background: var(--cb-tile, rgba(127, 127, 127, .12)); }
  .cb-t { font-weight: 550; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 55%; }
  .cb-s { flex: 1; min-width: 0; color: var(--cb-muted, #8a8a8e); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: 12.5px; }
  .cb-h { margin-left: auto; display: none; align-items: center; gap: 4px; padding: 3px 8px; border-radius: 6px; background: var(--cb-hint, rgba(0, 0, 0, .06)); color: var(--cb-muted, #6e6e73); font-size: 12px; white-space: nowrap; }
  .cb-r.on .cb-h { display: inline-flex; }
  .cb-empty { padding: 18px; text-align: center; color: var(--cb-muted, #8a8a8e); }
  @media (pointer: coarse) { .cb-r { min-height: 46px; } }
</style>
