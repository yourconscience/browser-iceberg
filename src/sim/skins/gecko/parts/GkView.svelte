<!-- Firefox View: recent browsing, open tabs in every window, recently closed, history, with search. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { hostOf, isWeb } from "../gecko.svelte";
  import type { Tab } from "$lib/sim.svelte";
  import { tabMenu } from "../gkmenus";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  let { gk }: { gk: Gk } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  const NAV = $derived([
    { id: "recent", icon: "clock-counter-clockwise", label: T("Недавний просмотр", "Recent browsing") },
    { id: "open", icon: "tabs", label: T("Открытые вкладки", "Open tabs") },
    { id: "closed", icon: "x-square", label: T("Недавно закрытые", "Recently closed tabs") },
    { id: "history", icon: "clock", label: T("История", "History") },
  ]);
  const cat = $derived(NAV.some((n) => n.id === sim.url.split("#")[1]) ? sim.url.split("#")[1] : "recent");
  let q = $state("");
  let by = $state<"date" | "site">("date");
  const hit = (title: string, url: string) => !q.trim() || (title + " " + url).toLowerCase().includes(q.trim().toLowerCase());
  const urlOf = (t: Tab) => t.h[t.i] ?? "";
  const wins = $derived([{ id: gk.winId, priv: gk.priv, tabs: sim.tabs, cur: true }, ...gk.wins.map((w) => ({ id: w.id, priv: w.priv, tabs: w.tabs, cur: false }))].filter((w) => !w.priv).map((w, n) => ({ ...w, n: n + 1, tabs: w.tabs.filter((t) => !urlOf(t).startsWith("about:firefoxview") && hit(gk.titleOf(t), urlOf(t))) })));
  const closed = $derived(sim.closed.map((c, i) => ({ i, url: c.h[c.i] ?? "" })).reverse().filter((c) => c.url && hit("", c.url)));
  const hist = $derived([...sim.visits].reverse().filter((v) => hit(v.title, v.url)));
  const groups = $derived.by(() => {
    if (by === "date") return hist.length ? [[T("Сегодня", "Today"), hist] as const] : [];
    const m = new Map<string, typeof hist>();
    for (const v of hist) m.set(hostOf(v.url), [...(m.get(hostOf(v.url)) ?? []), v]);
    return [...m].sort((a, b) => a[0].localeCompare(b[0]));
  });
  const ago = (at: number) => { const m = Math.round((Date.now() - at) / 60000); return m < 1 ? T("Только что", "Just now") : T(`${m} мин назад`, `${m}m ago`); };
  function pick(w: (typeof wins)[number], t: Tab) {
    if (!w.cur) gk.focusWindow(w.id);
    sim.switchTab(sim.tabs.findIndex((x) => x.id === t.id));
  }
  function reopen(i: number) { const c = sim.closed[i]; if (!c) return; sim.closed = [...sim.closed.slice(0, i), ...sim.closed.slice(i + 1), c]; sim.reopenClosed(); }
</script>

{#snippet empty(icon: string, text: string)}<div class="empty"><GkIcon n={icon} size="28px" /><span>{text}</span></div>{/snippet}
{#snippet openTabs(limit: number)}
  {#each wins as w (w.id)}
    {#if wins.length > 1}<h3>{T("Окно", "Window")} {w.n}{w.cur ? ` (${T("текущее", "current")})` : ""}</h3>{/if}
    {#each w.tabs.slice(0, limit) as t (t.id)}
      <div class="row"><button class="r" onclick={() => pick(w, t)}><GkFav {gk} url={urlOf(t)} /><span class="t">{gk.titleOf(t)}</span><span class="u">{isWeb(urlOf(t)) ? hostOf(urlOf(t)) : ""}</span>{#if t.pinned}<GkIcon n="push-pin" size="13px" />{/if}</button>
        {#if w.cur}<button class="ib" onclick={() => gk.closeTab(sim.tabs.findIndex((x) => x.id === t.id))} aria-label={T("Закрыть вкладку", "Close tab")}><GkIcon n="x" /></button>
        <button class="ib" onclick={(e) => gk.openMenu(e, tabMenu(gk, sim.tabs.findIndex((x) => x.id === t.id)))} aria-label={T("Действия", "Options")}><GkIcon n="dots-three" /></button>{/if}</div>
    {/each}
  {/each}
{/snippet}
{#snippet closedTabs(limit: number)}
  {#each closed.slice(0, limit) as c (c.i)}
    <div class="row"><button class="r" onclick={() => reopen(c.i)}><GkFav {gk} url={c.url} /><span class="t">{sim.visits.find((v) => v.url === c.url)?.title ?? c.url}</span><span class="u">{hostOf(c.url)}</span></button>
      <button class="ib" onclick={() => (sim.closed = sim.closed.filter((_, i) => i !== c.i))} aria-label={T("Удалить", "Dismiss")}><GkIcon n="x" /></button></div>
  {:else}{@render empty("x-square", T("Закрытых вкладок нет. Закроете вкладку, и её можно будет вернуть отсюда.", "Closed a tab too soon? Tabs you close show up here so you can reopen them."))}{/each}
{/snippet}

<div class="gk-ic fv">
  <nav>
    <h1>Firefox View</h1>
    {#each NAV as n (n.id)}<button class:on={cat === n.id} onclick={() => sim.go("about:firefoxview#" + n.id)}><GkIcon n={n.icon} size="20px" /><span>{n.label}</span></button>{/each}
  </nav>
  <main>
    <div class="hd"><h2>{NAV.find((n) => n.id === cat)?.label}</h2>
      <label class="q"><GkIcon n="magnifying-glass" /><input bind:value={q} placeholder={T("Введите текст для поиска", "Enter text to search")} aria-label={T("Поиск", "Search")} /></label></div>
    {#if cat === "recent"}
      <section class="ic-card"><div class="sh"><b>{T("Открытые вкладки", "Open tabs")}</b><button class="ic-link" onclick={() => sim.go("about:firefoxview#open")}>{T("Показать все", "View all")}</button></div>{@render openTabs(5)}</section>
      <section class="ic-card"><div class="sh"><b>{T("Недавно закрытые", "Recently closed tabs")}</b><button class="ic-link" onclick={() => sim.go("about:firefoxview#closed")}>{T("Показать все", "View all")}</button></div>{@render closedTabs(5)}</section>
      <section class="ic-card"><div class="sh"><b>{T("История", "History")}</b><button class="ic-link" onclick={() => sim.go("about:firefoxview#history")}>{T("Показать все", "View all")}</button></div>
        {#each hist.slice(0, 5) as v (v.url)}<div class="row"><button class="r" onclick={() => sim.newTab(v.url)}><GkFav {gk} url={v.url} /><span class="t">{v.title}</span><span class="u">{hostOf(v.url)}</span><span class="w">{ago(v.at)}</span></button></div>
        {:else}{@render empty("clock", T("Здесь появятся страницы, которые вы откроете.", "Pages you visit will show up here."))}{/each}</section>
    {:else if cat === "open"}
      <section class="ic-card">{@render openTabs(99)}</section>
    {:else if cat === "closed"}
      <section class="ic-card">{@render closedTabs(99)}</section>
    {:else}
      <div class="seg"><label><input type="radio" name="fvh" checked={by === "date"} onchange={() => (by = "date")} /> {T("По дате", "Sort by date")}</label><label><input type="radio" name="fvh" checked={by === "site"} onchange={() => (by = "site")} /> {T("По сайту", "Sort by site")}</label></div>
      {#each groups as [g, list] (g)}
        <section class="ic-card"><div class="sh"><b>{g}</b></div>
          {#each list as v (v.url)}<div class="row"><button class="r" onclick={() => sim.newTab(v.url)}><GkFav {gk} url={v.url} /><span class="t">{v.title}</span><span class="u">{v.url}</span><span class="w">{ago(v.at)}</span></button>
            <button class="ib" onclick={() => (sim.visits = sim.visits.filter((x) => x.url !== v.url))} aria-label={T("Удалить из истории", "Delete from history")}><GkIcon n="trash" /></button></div>{/each}</section>
      {:else}<section class="ic-card">{@render empty("clock", gk.noHistory ? T("История не сохраняется: так заданы настройки.", "History is off in your settings.") : T("Ничего не найдено.", "Nothing here yet."))}</section>{/each}
    {/if}
  </main>
</div>

<style>
  .fv { display: flex; }
  nav { width: 250px; flex: none; padding: 34px 8px 20px 24px; display: flex; flex-direction: column; gap: 2px; position: sticky; top: 0; align-self: flex-start; }
  h1 { font: 600 20px/1.2 var(--gk-font); margin: 0 0 18px 12px; }
  nav button { display: flex; align-items: center; gap: 12px; min-height: 42px; padding: 0 12px; border: 0; border-radius: 6px; background: transparent; color: inherit; font: inherit; font-size: 14px; text-align: left; }
  nav button:hover { background: var(--ic-hover); } nav button.on { color: var(--ic-acc); background: color-mix(in srgb, var(--ic-acc) 12%, transparent); }
  main { flex: 1; min-width: 0; max-width: 860px; padding: 28px 32px 60px; }
  .hd { display: flex; align-items: center; justify-content: space-between; gap: 14px; flex-wrap: wrap; margin-bottom: 16px; } h2 { margin: 0; font: 600 20px/1.2 var(--gk-font); }
  .q { display: flex; align-items: center; gap: 6px; height: 34px; padding: 0 10px; border: 1px solid var(--ic-line); border-radius: 4px; background: var(--ic-card); } .q input { border: 0; outline: 0; background: transparent; color: inherit; font-size: 14px; width: 220px; max-width: 50vw; }
  section { padding: 10px; margin-bottom: 16px; }
  .sh { display: flex; justify-content: space-between; padding: 6px 8px 8px; font-size: 15px; } .sh .ic-link { font-size: 13px; }
  h3 { margin: 10px 8px 4px; font: 600 13px/1.2 var(--gk-font); color: var(--ic-ink2); }
  .row { display: flex; align-items: center; border-radius: 6px; } .row:hover { background: var(--ic-hover); }
  .r { flex: 1; min-width: 0; display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 0 8px; border: 0; background: none; color: inherit; font: inherit; font-size: 14px; text-align: left; }
  .t { flex: 2; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .u { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ic-ink2); font-size: 13px; } .w { color: var(--ic-ink2); font-size: 13px; white-space: nowrap; }
  .ib { width: 32px; height: 32px; border: 0; border-radius: 4px; background: transparent; color: inherit; display: grid; place-items: center; } .ib:hover { background: color-mix(in srgb, var(--ic-ink) 12%, transparent); }
  .empty { display: flex; align-items: center; gap: 12px; padding: 12px 8px; color: var(--ic-ink2); font-size: 14px; }
  .seg { display: flex; gap: 18px; margin-bottom: 12px; font-size: 14px; } .seg label { display: inline-flex; align-items: center; gap: 6px; }
  @container (max-width: 760px) { .fv { flex-direction: column; } nav { width: auto; align-self: stretch; position: static; flex-direction: row; flex-wrap: wrap; padding: 14px 10px 4px; } h1 { width: 100%; margin: 0 4px 8px; } nav button span { font-size: 13px; } main { padding: 12px 12px 50px; } .w { display: none; } }
</style>
