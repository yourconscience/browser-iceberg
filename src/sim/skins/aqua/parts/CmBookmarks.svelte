<!--
  Camino's Bookmark Manager, which since 1.0 opens inside the tab like a page (about:bookmarks):
  collections on the left (Bookmark Bar, Bookmark Menu, imported ones, the Top Ten List, History,
  Bonjour, Address Book), their contents on the right, Add, Action and Arrange buttons and a search
  field with its criteria at the bottom. Double-click opens, Delete removes.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import type { MenuItem } from "$sim/parts/menus";
  import { CM } from "../camino";
  import AquaMenu from "./AquaMenu.svelte";

  export type Coll = "bar" | "menu" | "top" | "history" | "bonjour" | "book" | `imp:${number}`;
  export interface Imported { name: string; items: { url: string; title: string }[] }
  interface Props {
    sim: Sim; compact: boolean; coll: Coll;
    where: Record<string, "bar" | "menu">; counts: Record<string, number>; imports: Imported[];
    onopen: (url: string, tab: boolean) => void; onadd: (where: "bar" | "menu") => void; onmove: (url: string, to: "bar" | "menu") => void; onclearhistory: () => void;
  }
  let { sim, compact, coll = $bindable(), where, counts, imports, onopen, onadd, onmove, onclearhistory }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  let q = $state("");
  let crit = $state<"all" | "title" | "location">("all");
  let sel = $state<string | null>(null);
  let menu = $state<{ items: MenuItem[]; x: number; y: number } | null>(null);
  let root = $state<HTMLDivElement>();

  const PEOPLE = $derived([[T("Пингвин", "Penguin"), "penguin.ice/"], [T("Тюлень", "Seal"), "news.ice/"], [T("Нарвал", "Narwhal"), "wiki.ice/tree"]] as [string, string][]);
  const BONJOUR = $derived([[T("Принтер Моржа", "Walrus's Printer"), "home.ice/"]] as [string, string][]);
  const names: Record<string, () => string> = { bar: () => T("Панель закладок", "Bookmark Bar"), menu: () => T("Меню закладок", "Bookmark Menu"), top: () => T("Десятка лучших", "Top Ten List"), history: () => T("История", "History"), bonjour: () => "Bonjour", book: () => T("Адресная книга", "Address Book") };
  const collName = (c: Coll) => (c.startsWith("imp:") ? imports[+c.slice(4)]?.name ?? "" : names[c]());

  interface Row { url: string; title: string; extra?: string }
  const rows = $derived.by((): Row[] => {
    let list: Row[];
    if (coll === "bar" || coll === "menu") list = sim.bookmarks.filter((x) => (where[x.url] ?? "menu") === coll);
    else if (coll === "top") list = sim.bookmarks.filter((x) => counts[x.url]).sort((a, b) => counts[b.url] - counts[a.url]).slice(0, 10).map((x) => ({ ...x, extra: String(counts[x.url]) }));
    else if (coll === "history") list = [...sim.visits].reverse().map((v) => ({ url: v.url, title: v.title || v.url, extra: new Date(v.at).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-US", { hour: "numeric", minute: "2-digit" }) }));
    else if (coll === "bonjour") list = BONJOUR.map(([title, url]) => ({ url, title }));
    else if (coll === "book") list = PEOPLE.map(([title, url]) => ({ url, title }));
    else list = imports[+coll.slice(4)]?.items ?? [];
    const s = q.trim().toLowerCase();
    if (!s) return list;
    return list.filter((r) => (crit !== "location" && r.title.toLowerCase().includes(s)) || (crit !== "title" && r.url.toLowerCase().includes(s)));
  });
  const editable = $derived(coll === "bar" || coll === "menu");

  function pop(e: MouseEvent, items: MenuItem[]) {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect(), b = root!.getBoundingClientRect(), k = b.width / root!.offsetWidth || 1;
    menu = { items, x: (r.left - b.left) / k, y: (r.top - b.top) / k - items.length * 20 - 10 };
  }
  function remove(url: string) { if (sim.isBookmarked(url)) sim.toggleBookmark(url); sel = null; }
  const actions = (url: string | null): MenuItem[] => [
    { label: T("Открыть", "Open"), disabled: !url, act: () => url && onopen(url, false) },
    { label: T("Открыть в новой вкладке", "Open in New Tab"), disabled: !url, act: () => url && onopen(url, true) },
    { label: "", sep: true },
    { label: coll === "bar" ? T("Перенести в меню закладок", "Move to Bookmark Menu") : T("Перенести на панель закладок", "Move to Bookmark Bar"), disabled: !url || !editable, act: () => url && onmove(url, coll === "bar" ? "menu" : "bar") },
    { label: T("Удалить", "Delete"), disabled: !url || !editable, act: () => url && remove(url) },
    ...(coll === "history" ? [{ label: "", sep: true }, { label: T("Очистить историю...", "Clear History..."), act: onclearhistory }] : []),
  ];
  function arrange(by: "title" | "url", dir: 1 | -1) {
    if (!editable) return;
    const mine = sim.bookmarks.filter((x) => (where[x.url] ?? "menu") === coll).sort((a, b) => a[by].localeCompare(b[by]) * dir);
    const rest = sim.bookmarks.filter((x) => (where[x.url] ?? "menu") !== coll);
    for (const x of [...sim.bookmarks]) sim.toggleBookmark(x.url);
    for (const x of [...rest, ...mine]) sim.toggleBookmark(x.url, x.title);
  }
  function key(e: KeyboardEvent) {
    if ((e.key === "Delete" || e.key === "Backspace") && sel && editable) { e.preventDefault(); remove(sel); }
    if (e.key === "Enter" && sel) onopen(sel, false);
  }
  const iconOf = (c: Coll) => (c === "top" ? CM.star : c === "history" ? CM.clock : c === "book" ? CM.person : c === "bonjour" ? CM.net : CM.folder);
  const ALL: Coll[] = ["bar", "menu"];
  const SPECIAL: Coll[] = ["top", "history", "bonjour", "book"];
</script>

<div class="bm aq" class:compact bind:this={root}>
  <div class="cols aq-sb" role="listbox" aria-label={T("Коллекции", "Collections")}>
    {#if !compact}<span class="hd">{T("Коллекции", "Collections")}</span>{/if}
    {#each [...ALL, ...imports.map((_, i) => `imp:${i}` as Coll)] as c (c)}<button role="option" aria-selected={coll === c} class:sel={coll === c} onclick={() => { coll = c; sel = null; }}>{@html CM.folder}<span>{collName(c)}</span></button>{/each}
    {#if !compact}<hr />{/if}
    {#each SPECIAL as c (c)}<button role="option" aria-selected={coll === c} class:sel={coll === c} onclick={() => { coll = c; sel = null; }}>{@html iconOf(c)}<span>{collName(c)}</span></button>{/each}
  </div>
  <div class="main">
    <!-- svelte-ignore a11y_no_noninteractive_tabindex -->
    <div class="tbl aq-sb" role="grid" tabindex="0" onkeydown={key} aria-label={collName(coll)}>
      <div class="th"><span>{T("Название", "Title")}</span><span>{coll === "history" ? T("Время", "Visited") : coll === "top" ? T("Визиты", "Visits") : T("Адрес", "Location")}</span></div>
      {#each rows as r, i (r.url + i)}
        <button class="tr" class:sel={sel === r.url} class:odd={i % 2 === 1} onclick={() => (sel = r.url)} ondblclick={() => onopen(r.url, false)} oncontextmenu={(e) => { e.preventDefault(); sel = r.url; const b = root!.getBoundingClientRect(), k = b.width / root!.offsetWidth || 1; menu = { items: actions(r.url), x: (e.clientX - b.left) / k, y: (e.clientY - b.top) / k }; }}>
          <span class="ti">{@html CM.globe}{r.title}</span><span class="lo">{r.extra ?? display(r.url, false)}</span>
        </button>
      {:else}
        <p class="empty">{coll === "bonjour" ? T("Здесь появятся сайты, найденные в локальной сети.", "Sites found on the local network appear here.") : q ? T("Ничего не найдено.", "No matches.") : T("Пусто.", "Empty.")}</p>
      {/each}
    </div>
    <div class="foot">
      <button class="fb" aria-label={T("Добавить", "Add")} title={T("Добавить", "Add")} disabled={!editable} onclick={(e) => pop(e, [{ label: T("Новая закладка...", "New Bookmark..."), act: () => onadd(coll as "bar" | "menu") }, { label: T("Добавить текущую страницу", "Bookmark Current Page"), disabled: !sim.url || sim.url.startsWith("about:"), act: () => { if (!sim.isBookmarked()) sim.toggleBookmark(); onmove(sim.url, coll as "bar" | "menu"); } }])}>+</button>
      <button class="fb" aria-label={T("Действия", "Action")} title={T("Действия", "Action")} onclick={(e) => pop(e, actions(sel))}>⚙</button>
      <button class="fb" aria-label={T("Упорядочить", "Arrange")} title={T("Упорядочить", "Arrange")} disabled={!editable} onclick={(e) => pop(e, [{ label: T("По названию, А-Я", "By Title, A to Z"), act: () => arrange("title", 1) }, { label: T("По названию, Я-А", "By Title, Z to A"), act: () => arrange("title", -1) }, { label: T("По адресу", "By Location"), act: () => arrange("url", 1) }])}>⇅</button>
      <span class="sp">{rows.length} {T("объектов", "items")}</span>
      <div class="srch"><button class="crit" aria-label={T("Где искать", "Search criteria")} onclick={(e) => pop(e, (["all", "title", "location"] as const).map((c) => ({ label: { all: T("Везде", "All"), title: T("Название", "Title"), location: T("Адрес", "Location") }[c], checked: crit === c, act: () => (crit = c) })))}><svg viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><circle cx="5" cy="5" r="3.6" fill="none" stroke="#333" stroke-width="1.4"/><path d="M7.6 7.6l3 3" stroke="#333" stroke-width="1.6"/><path d="M11.5 5h4l-2 2.5z" fill="#333"/></svg></button><input class="aq-field" bind:value={q} placeholder={collName(coll)} aria-label={T("Поиск", "Search")} /></div>
    </div>
  </div>
  {#if menu}<AquaMenu items={menu.items} x={menu.x} y={menu.y} onclose={() => (menu = null)} />{/if}
</div>

<style>
  .bm { position: absolute; inset: 0; display: flex; background: #fff; }
  .cols { width: 190px; flex: none; display: flex; flex-direction: column; gap: 1px; padding: 6px 0; background: #e8eef7; border-right: 1px solid #a6a6a6; overflow: auto; }
  .hd { padding: 2px 10px 4px; font: 700 11px/1.2 var(--aq-font); color: #6b7280; text-transform: uppercase; }
  .cols button { display: flex; align-items: center; gap: 6px; padding: 2px 10px; min-height: 20px; border: 0; background: none; text-align: left; font: 12px/1.3 var(--aq-font); color: #000; cursor: default; }
  .cols button :global(svg) { width: 16px; height: 16px; flex: none; }
  .cols button.sel { background: var(--aq-sel); color: #fff; }
  .cols hr { border: 0; border-top: 1px solid #c2c9d6; margin: 6px 10px; }
  .main { flex: 1; min-width: 0; display: flex; flex-direction: column; }
  .tbl { flex: 1; overflow: auto; outline: 0; }
  .th { position: sticky; top: 0; display: grid; grid-template-columns: 1.3fr 1fr; background: linear-gradient(#fdfdfd, #e3e3e3); border-bottom: 1px solid #a6a6a6; font: 11px/1.2 var(--aq-font); }
  .th span { padding: 3px 8px; border-right: 1px solid #c7c7c7; }
  .tr { width: 100%; display: grid; grid-template-columns: 1.3fr 1fr; align-items: center; min-height: 19px; border: 0; background: #fff; padding: 0; text-align: left; font: 12px/1.3 var(--aq-font); color: #000; cursor: default; }
  .tr.odd { background: #edf3fe; }
  .tr.sel { background: var(--aq-sel-flat); color: #fff; }
  .tr span { padding: 1px 8px; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; }
  .ti { display: flex; align-items: center; gap: 5px; } .ti :global(svg) { width: 14px; height: 14px; flex: none; }
  .lo { color: #555; } .tr.sel .lo { color: #e8f0ff; }
  .empty { padding: 20px; color: #777; font-size: 12px; text-align: center; }
  .foot { flex: none; display: flex; align-items: center; gap: 4px; padding: 4px 6px; background: linear-gradient(#ececec, #cfcfcf); border-top: 1px solid #9a9a9a; }
  .fb { width: 30px; height: 22px; padding: 0; border: 1px solid rgba(0, 0, 0, .4); border-radius: 4px; background: linear-gradient(#fff, #e3e3e3 50%, #d6d6d6 50%, #f0f0f0); font: 13px/1 var(--aq-font); cursor: default; }
  .fb:disabled { opacity: .45; }
  .sp { flex: 1; text-align: center; font-size: 11px; color: #444; }
  .srch { display: flex; align-items: center; gap: 0; } .srch input { width: 160px; height: 20px; border-radius: 10px; }
  .crit { border: 0; background: none; font-size: 11px; padding: 0 3px; cursor: default; }
  .compact { flex-direction: column; }
  .compact .cols { width: auto; flex-direction: row; overflow-x: auto; padding: 4px; border-right: 0; border-bottom: 1px solid #a6a6a6; scrollbar-width: none; }
  .compact .cols button { min-height: 40px; white-space: nowrap; border-radius: 6px; flex: none; }
  .compact .tr { min-height: 44px; grid-template-columns: 1fr; }
  .compact .lo { font-size: 11px; }
  .compact .th { grid-template-columns: 1fr; } .compact .th span + span { display: none; }
  .compact .fb { width: 44px; height: 40px; }
  .compact .srch input { width: 110px; height: 36px; }
</style>
