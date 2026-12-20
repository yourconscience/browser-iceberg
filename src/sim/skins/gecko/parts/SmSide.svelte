<!-- The sidebar: one open panel among Bookmarks, History, Search and Address Book; the rest are
     headers below it. "Tabs" chooses which panels are there. -->
<script lang="ts">
  import type { Suite } from "../sm.svelte";
  import type { Item } from "../gecko.svelte";
  import { SM } from "../sm-icons";
  import { bgTab } from "../gkmenus";
  import GkFav from "./GkFav.svelte";
  let { suite, onclose, ongo }: { suite: Suite; onclose: () => void; ongo: () => void } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const gk = suite.gk, sim = gk.sim;
  let q = $state("");
  const ALL = $derived([["bookmarks", T("Закладки", "Bookmarks")], ["history", T("Журнал", "History")], ["search", T("Поиск", "Search")], ["book", T("Адресная книга", "Address Book")]] as const);
  const off = $derived((gk.x.sideOff ?? []) as string[]);
  const panels = $derived(ALL.filter(([k]) => !off.includes(k)));
  const open = $derived(panels.some(([k]) => k === gk.x.panel) ? gk.x.panel : panels[0]?.[0]);
  const idx = $derived(panels.findIndex(([k]) => k === open));
  const hit = (s: string) => s.toLowerCase().includes(q.trim().toLowerCase());
  const go = (u: string) => { sim.go(u); ongo(); };
  const found = $derived(open === "search" && q.trim() ? gk.suggest(q).filter((s) => s.kind !== "visit") : []);
  function menu(e: MouseEvent) { gk.openMenu(e, ALL.map(([k, l]): Item => ({ label: l, checked: !off.includes(k), disabled: !off.includes(k) && panels.length === 1, act: () => gk.setX("sideOff", off.includes(k) ? off.filter((x) => x !== k) : [...off, k]) }))); }
  function ctx(e: MouseEvent, u: string) { gk.openMenu(e, [{ label: T("Открыть", "Open"), act: () => go(u) }, { label: T("Открыть в новой вкладке", "Open in New Tab"), act: () => bgTab(gk, u) }, { sep: true }, { label: T("Удалить закладку", "Delete Bookmark"), act: () => sim.toggleBookmark(u) }]); }
</script>

{#snippet head(k: string, l: string)}<button class="hd" aria-expanded={k === open} onclick={() => { q = ""; gk.setX("panel", k); }}><i class:o={k === open}></i>{l}</button>{/snippet}

<div class="sd">
  <div class="top"><b>{T("Боковая панель", "Sidebar")}</b><button onclick={menu}>{T("Вкладки", "Tabs")} ▾</button><button onclick={onclose} aria-label={T("Закрыть боковую панель", "Close sidebar")}>✕</button></div>
  {#each panels.slice(0, idx + 1) as [k, l] (k)}{@render head(k, l)}{/each}
  <div class="bd">
    <input class="tf" bind:value={q} placeholder={T("Поиск", "Search")} aria-label={T("Поиск", "Search")} onkeydown={(e) => { if (e.key === "Enter" && open === "search" && q.trim()) go(q.trim()); }} />
    <div class="lst">
      {#if open === "bookmarks"}{#each sim.bookmarks.filter((b) => hit(b.title + b.url)) as b (b.url)}<button class="it" class:sel={b.url === sim.url} onclick={() => go(b.url)} oncontextmenu={(e) => ctx(e, b.url)}><GkFav {gk} url={b.url} /><span>{b.title}</span></button>{:else}<p>{T("Закладок нет.", "No bookmarks.")}</p>{/each}
      {:else if open === "history"}{#each [...sim.visits].reverse().filter((v) => hit(v.title + v.url)) as v (v.url)}<button class="it" class:sel={v.url === sim.url} onclick={() => go(v.url)}><GkFav {gk} url={v.url} /><span>{v.title || v.url}</span></button>{:else}<p>{T("Журнал пуст.", "No history yet.")}</p>{/each}
      {:else if open === "search"}{#each found as s, i (i)}<button class="it" onclick={() => go(s.url)}>{#if s.kind === "search" || s.kind === "suggest"}{@html SM.search}{:else}<GkFav {gk} url={s.url} />{/if}<span>{s.kind === "search" ? T(`Искать «${s.title}»`, `Search for "${s.title}"`) : s.title}</span></button>{:else}<p>{T("Введите запрос и нажмите Enter.", "Type something and press Enter.")}</p>{/each}
      {:else}{#each suite.cards.filter((c) => hit(c.name + c.mail)) as c (c.mail)}<button class="it" title={T("Написать письмо", "Write a message")} onclick={() => suite.compose({ to: c.mail })}>{@html SM.card}<span>{c.name}</span></button>{:else}<p>{T("Карточек нет.", "No cards.")}</p>{/each}{/if}
    </div>
  </div>
  {#each panels.slice(idx + 1) as [k, l] (k)}{@render head(k, l)}{/each}
</div>

<style>
  .sd { display: flex; flex-direction: column; width: 100%; min-height: 0; background: var(--sm-st); } .top { flex: none; display: flex; align-items: center; height: 25px; padding-left: 9px; background: var(--sm-head); color: var(--sm-head-ink); } .top b { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .top button { flex: none; height: 100%; padding: 0 5px; border: 0; background: transparent; } .top button:hover { background: rgba(255, 255, 255, .3); }
  .hd { flex: none; display: flex; align-items: center; gap: 7px; height: 25px; padding: 0 8px; border: 0; border-top: 1px solid #fff; border-bottom: 1px solid var(--sm-line); background: var(--sm-st); text-align: left; } .hd[aria-expanded="true"] { font-weight: 700; } .hd:hover { background: var(--sm-hi); } .hd i { border: 4px solid transparent; border-left-color: #1b2a6b; } .hd i.o { transform: rotate(90deg); margin: 2px 2px 0 -2px; }
  .bd { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 4px; padding: 4px; } .bd .tf { flex: none; width: 100%; } .bd .lst { flex: 1; min-height: 0; } p { margin: 8px; color: #6a6a6a; white-space: normal; }
  :global(.sm.compact) .top, :global(.sm.compact) .hd { height: 44px; } :global(.sm.compact) .top button { min-width: 44px; }
</style>
