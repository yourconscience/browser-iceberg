<!--
  NetFront 3 on a 2004 flip phone: status line, page title, page tabs (five at most), the page and
  three soft key labels. View switches between Smart-Fit (one column), Just-Fit (the wide page shrunk
  to the screen) and Normal. Page Memo keeps pages, Auto-Cruise collects them for reading offline.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { normalize } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import "./kit/old.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { MenuCtl, reveal, type Item } from "./kit/menu.svelte";
  import { EntryCtl } from "./kit/entry.svelte";
  import { Traffic, bytes } from "./kit/traffic.svelte";
  import { ago, host, peek } from "./kit/pages";
  import PageView from "./kit/PageView.svelte";
  import SoftMenu from "./kit/SoftMenu.svelte";
  import PhoneDialog from "./kit/PhoneDialog.svelte";
  import EntryScreen from "./kit/EntryScreen.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const ru = $derived(sim.lang === "ru");
  // svelte-ignore state_referenced_locally
  sim.homeUrl = sim.getState("home", "home.ice/");
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl;
  const MAXTABS = 5;

  const nav = new LinkNav();
  const menu = new MenuCtl();
  const list = new MenuCtl();
  list.wrap = false;
  // svelte-ignore state_referenced_locally
  const entry = new EntryCtl(sim);
  // svelte-ignore state_referenced_locally
  const net = new Traffic(sim);

  type Fit = "smart" | "just" | "normal";
  interface Opts { fit: Fit; font: 0 | 1 | 2; search: boolean; depth: 1 | 2; hour: number; offline: boolean }
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", { fit: "smart", font: 1, search: false, depth: 1, hour: 7, offline: false }));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  type Saved = { url: string; title: string; size: number };
  // svelte-ignore state_referenced_locally
  let memo = $state<Saved[]>(sim.getState<Saved[]>("memo", []));
  // svelte-ignore state_referenced_locally
  let cruise = $state<Saved[]>(sim.getState<Saved[]>("cruise", []));
  // svelte-ignore state_referenced_locally
  let picked = $state<string[]>(sim.getState<string[]>("picked", ["news.ice/", "home.ice/"]));
  type View = "page" | "marks" | "history" | "memo" | "cruise" | "windows";
  let view = $state<View>("page");
  let pv = $state<ReturnType<typeof PageView>>();
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let mode = $state<"fit" | "wide" | "over">("fit");
  let note = $state("");
  let noteId: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { note = s; clearTimeout(noteId); noteId = setTimeout(() => (note = ""), 1600); }
  const busy = $derived(!!sim.tab?.busy);
  const FIT: Record<Fit, "fit" | "over" | "wide"> = { smart: "fit", just: "over", normal: "wide" };

  // Offline reading: only pages that Page Memo or Auto-Cruise has kept open.
  const online = sim.go.bind(sim);
  const kept = (u: string) => [...memo, ...cruise].some((x) => x.url === u);
  sim.go = (input: string) => {
    const u = normalize(input);
    if (opts.offline && u && !kept(u)) { sim.alert(t("Вы работаете автономно, а эта страница не сохранена.", "You are offline and this page has not been saved."), { title: t("Автономный режим", "Offline") }); return; }
    online(input);
  };

  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => { nav.reset(); view = "page"; list.stack = []; mode = FIT[opts.fit]; void net.count(p); queueMicrotask(() => nav.reset(mode !== "over")); });
  });
  entry.bind(nav, () => t("Ввод текста", "Text input"));
  entry.oncancel = () => { if (view !== "page" && view !== "cruise") again(); };
  const address = () => { menu.close(); entry.ask(t("Ввод URL", "Enter URL"), "", (v) => { if (v.trim()) open(v); }, true); };
  const search = () => entry.ask(t("Поиск", "Search"), "", (v) => { if (v.trim()) open("search.ice/?q=" + encodeURIComponent(v.trim())); });
  function open(u: string) { view = "page"; list.stack = []; sim.go(u); }
  function newTab(u = sim.homeUrl) { if (sim.tabs.length >= MAXTABS) { sim.alert(t("Открыто пять окон. Закройте одно из них.", "Five windows are open. Close one of them first."), { title: t("Окна", "Windows") }); return; } if (opts.offline && !kept(normalize(u)!)) { sim.go(u); return; } view = "page"; list.stack = []; sim.newTab(u); }
  function fit(f: Fit) { opts.fit = f; save(); sim.setZoom(1); mode = FIT[f]; say({ smart: "Smart-Fit", just: "Just-Fit", normal: "Normal" }[f]); }
  const size = (u: string) => new TextEncoder().encode(peek(sim, u).html).length;
  function keep() { memo = [{ url: sim.url, title: sim.tab.title, size: size(sim.url) }, ...memo.filter((x) => x.url !== sim.url)]; sim.setState("memo", $state.snapshot(memo)); say(t("Сохранено в Page Memo", "Saved to Page Memo")); }

  // ---------- Auto-Cruise ----------
  let cSel = $state(0);
  let run = $state<{ i: number; n: number; got: number } | null>(null);
  let runId: ReturnType<typeof setInterval> | undefined;
  $effect(() => () => clearInterval(runId));
  const plan = $derived.by(() => {
    const out: string[] = [];
    for (const u of picked) {
      if (!out.includes(u)) out.push(u);
      if (opts.depth > 1) for (const m of [...peek(sim, u).html.matchAll(/href="([a-z0-9.]+\.ice\/[^"]*)"/g)].slice(0, 8)) { const n = normalize(m[1])!; if (!out.includes(n)) out.push(n); }
    }
    return out;
  });
  function start() {
    if (run || !plan.length) return;
    const todo = [...plan];
    cruise = [];
    run = { i: 0, n: todo.length, got: 0 };
    clearInterval(runId);
    runId = setInterval(() => {
      const u = todo[run!.i], s = size(u);
      cruise = [...cruise, { url: u, title: peek(sim, u).title, size: s }];
      run = { i: run!.i + 1, n: todo.length, got: run!.got + s };
      if (run.i >= todo.length) { clearInterval(runId); sim.setState("cruise", $state.snapshot(cruise)); say(`${t("Собрано страниц", "Pages collected")}: ${todo.length}`); sim.sound("done"); run = null; }
    }, 260);
  }
  interface C { l: string; v?: string; on?: boolean; act: () => void; off?: boolean }
  const cruiseRows = $derived<C[]>([
    { l: run ? `${t("Сбор", "Collecting")} ${run.i}/${run.n}, ${bytes(run.got, ru)}` : `${t("Начать обход", "Cruise now")} (${plan.length})`, act: start, off: !plan.length },
    { l: t("Автономный режим", "Offline mode"), on: opts.offline, act: () => { opts.offline = !opts.offline; save(); } },
    { l: t("Глубина ссылок", "Link depth"), v: String(opts.depth), act: () => { opts.depth = opts.depth === 1 ? 2 : 1; save(); } },
    { l: t("Каждый день в", "Every day at"), v: `${String(opts.hour).padStart(2, "0")}:00`, act: () => { opts.hour = (opts.hour + 1) % 24; save(); } },
    ...sim.bookmarks.map((m) => ({ l: m.title, on: picked.includes(m.url), act: () => { picked = picked.includes(m.url) ? picked.filter((x) => x !== m.url) : [...picked, m.url]; sim.setState("picked", $state.snapshot(picked)); } })),
    ...cruise.map((c) => ({ l: c.title, v: bytes(c.size, ru), act: () => open(c.url) })),
  ]);
  // The daily round runs when its hour comes while the browser is open.
  $effect(() => { const id = setInterval(() => { const d = new Date(); if (d.getHours() === opts.hour && d.getMinutes() === 0 && !run) start(); }, 60000); return () => clearInterval(id); });

  // ---------- lists ----------
  const heads = $derived<Record<View, string>>({ page: "", marks: t("Закладки", "Bookmarks"), history: t("Журнал", "History"), memo: "Page Memo", cruise: "Auto-Cruise", windows: t("Окна", "Windows") });
  let last = 0;
  $effect(() => { if (list.top) last = list.top.sel; });
  function show(w: View, sel = 0) {
    menu.close(); view = w;
    if (w === "cruise") { cSel = 0; list.stack = []; return; }
    list.stack = [{ title: heads[w], sel, items: w === "marks" ? sim.bookmarks.map((m) => ({ label: m.title, sub: host(m.url), icon: "bookmark-simple", id: m.url, act: () => open(m.url) }))
      : w === "history" ? [...sim.visits].reverse().map((v) => ({ label: v.title, sub: `${host(v.url)}, ${ago(sim, v.at)}`, icon: "clock", id: v.url, act: () => open(v.url) }))
      : w === "memo" ? memo.map((m) => ({ label: m.title, sub: `${host(m.url)}, ${bytes(m.size, ru)}`, icon: "note", id: m.url, act: () => open(m.url) }))
      : sim.tabs.map((x, i) => ({ label: x.title || "...", sub: host(x.h[x.i] ?? ""), icon: i === sim.ti ? "check" : "browser", act: () => { view = "page"; seen = sim.tabs[i].page; sim.switchTab(i); } })) }];
  }
  const again = () => show(view, Math.max(0, last - 1));
  const cur = () => list.top?.items[last];
  const listMenu = $derived<Item[]>([
    { label: t("Открыть", "Open"), disabled: !list.item, act: () => list.top!.items[last].act?.() },
    ...(view === "windows" ? [{ label: t("Новое окно", "New window"), act: () => newTab() }, { label: t("Закрыть окно", "Close window"), disabled: sim.tabs.length < 2, act: () => { sim.closeTab(last); show("windows", Math.max(0, last - 1)); } }]
      : [{ label: t("Открыть в новом окне", "Open in new window"), disabled: !list.item, act: () => newTab(cur()!.id!) }, { label: t("Удалить", "Delete"), disabled: !list.item, act: () => { const u = cur()!.id!; if (view === "marks") sim.toggleBookmark(u); else if (view === "memo") { memo = memo.filter((m) => m.url !== u); sim.setState("memo", $state.snapshot(memo)); } else sim.visits = sim.visits.filter((v) => v.url !== u); again(); } }]),
    ...(view === "marks" ? [{ label: t("Добавить страницу", "Add this page"), disabled: sim.isBookmarked(), act: () => { sim.toggleBookmark(); again(); } }] : view === "memo" ? [{ label: t("Сохранить страницу", "Save this page"), act: () => { keep(); show("memo"); } }] : view === "history" ? [{ label: t("Удалить всё", "Delete all"), disabled: !sim.visits.length, act: () => { sim.visits = []; again(); } }] : []),
  ]);
  const main = $derived<Item[]>([
    { label: t("Ввод URL", "Enter URL"), icon: "globe-simple", act: address },
    { label: t("Закладки", "Bookmarks"), icon: "bookmark-simple", items: [{ label: t("Список", "Show list"), act: () => show("marks") }, { label: sim.isBookmarked() ? t("Удалить закладку", "Remove bookmark") : t("Добавить закладку", "Add bookmark"), act: () => { const on = sim.isBookmarked(); sim.toggleBookmark(); say(on ? t("Закладка удалена", "Bookmark removed") : t("Закладка добавлена", "Bookmark added")); } }, { label: t("Сделать домашней", "Set as home page"), act: () => { sim.homeUrl = sim.url; sim.setState("home", sim.url); say(t("Домашняя страница задана", "Home page set")); } }] },
    { label: t("Вид", "View"), icon: "eye", items: [
      { label: "Smart-Fit", checked: opts.fit === "smart", act: () => fit("smart") }, { label: "Just-Fit", checked: opts.fit === "just", act: () => fit("just") }, { label: "Normal", checked: opts.fit === "normal", act: () => fit("normal") },
      { label: t("Размер текста", "Text size"), value: [t("мелкий", "S"), t("средний", "M"), t("крупный", "L")][opts.font], act: () => { opts.font = ((opts.font + 1) % 3) as 0; save(); } },
      { label: t("Картинки", "Images"), checked: sim.caps.img === 1, act: () => sim.setCap("img", sim.caps.img !== 1) }, { label: t("Строка поиска", "Search bar"), checked: opts.search, act: () => { opts.search = !opts.search; save(); } }] },
    { label: t("Окна", "Windows"), icon: "cards", items: [{ label: t("Новое окно", "New window"), act: () => newTab() }, { label: t("Список окон", "Window list"), act: () => show("windows", sim.ti) }, { label: t("Закрыть окно", "Close window"), disabled: sim.tabs.length < 2, act: () => sim.closeTab() }] },
    { label: "Page Memo", icon: "note", items: [{ label: t("Сохранить страницу", "Save this page"), act: keep }, { label: t("Сохранённые", "Saved pages"), act: () => show("memo") }] },
    { label: "Auto-Cruise", icon: "cloud-arrow-down", act: () => show("cruise") },
    { label: t("Найти", "Find text"), icon: "magnifying-glass", act: () => entry.ask(t("Найти", "Find text"), sim.find?.q ?? "", (v) => { if (mode === "over") mode = "fit"; sim.findIn(v); }) },
    { label: t("Журнал", "History"), icon: "clock", act: () => show("history") },
    { label: t("Ещё", "More"), icon: "list", items: [{ label: t("Обновить", "Reload"), act: () => sim.reload() }, { label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: t("Домой", "Home"), act: () => sim.home() }, { label: t("О странице", "Page info"), act: () => sim.alert(`${sim.tab.title}\n${sim.displayUrl(false)}\n${bytes(net.page.full, ru)}`, { title: t("О странице", "Page info") }) }, { label: t("О браузере", "About NetFront"), act: () => open("about:") }, { label: t("Выход", "Exit"), act: () => sim.exit() }] },
  ]);

  const soft = $derived<[string, string, string]>(
    entry.open ? ["OK", entry.tap?.mode ?? "", entry.value ? t("Стереть", "Clear") : t("Назад", "Back")]
    : menu.open ? ["", t("Выбор", "Select"), t("Назад", "Back")]
    : view === "cruise" ? ["", t("Выбор", "Select"), t("Назад", "Back")]
    : view !== "page" ? [t("Меню", "Menu"), t("Открыть", "Open"), t("Назад", "Back")]
    : [t("Меню", "Menu"), sim.find ? t("Далее", "Next") : mode === "over" ? t("Крупнее", "Zoom") : nav.cur ? t("Открыть", "Open") : "", busy ? t("Стоп", "Stop") : sim.find ? t("Готово", "Done") : sim.canBack ? t("Назад", "Back") : t("Выход", "Exit")]);
  function left() { if (entry.open) entry.enter(); else if (menu.open) menu.close(); else if (view === "page") menu.show(main); else if (view !== "cruise") menu.show(listMenu); }
  function mid() {
    if (entry.open) return entry.tap?.next();
    if (menu.open) return menu.pick();
    if (view === "cruise") { const r = cruiseRows[cSel]; if (r && !r.off) r.act(); return; }
    if (view !== "page") return list.pick();
    if (sim.find) return sim.findStep(1);
    if (mode === "over") return void pv?.zoomIn();
    nav.click();
  }
  function right() {
    if (entry.open) return entry.clear();
    if (menu.open) return menu.back();
    if (view !== "page") { view = "page"; list.stack = []; return; }
    if (busy) return sim.stop();
    if (sim.find) { sim.find = null; return; }
    if (mode !== FIT[opts.fit]) { mode = FIT[opts.fit]; return; }
    if (sim.canBack) return sim.back();
    sim.confirm(t("Закрыть браузер?", "Close the browser?"), () => sim.exit(), { title: "NetFront" });
  }
  list.onclose = () => { if (view !== "page") view = "page"; };

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    if (sim.dialog) return dlg?.key(k, typing) ?? false;
    if (entry.open) return entry.key(k, typing);
    if (typing) return false;
    if (k === "SoftLeft") { left(); return true; }
    if (k === "SoftRight") { right(); return true; }
    if (k === "Escape") { if (menu.open || view !== "page" || sim.find) { right(); return true; } return false; }
    if (menu.open) return menu.key(k);
    if (k === "Home") { view = "page"; list.stack = []; sim.home(); return true; }
    if (view === "cruise") {
      if (k === "ArrowDown") cSel = (cSel + 1) % cruiseRows.length; else if (k === "ArrowUp") cSel = (cSel + cruiseRows.length - 1) % cruiseRows.length; else if (k === "Enter") mid(); else if (k === "Backspace" || k === "ArrowLeft") right(); else return false;
      return true;
    }
    if (k === "Backspace" || k === "GoBack") { right(); return true; }
    if (view !== "page") return /^(Arrow|Enter|[1-9]$)/.test(k) ? list.key(k) : false;
    if (pv?.key(k)) return true;
    const v = nav.vp;
    switch (k) {
      case "ArrowDown": nav.step(1); break;
      case "ArrowUp": nav.step(-1); break;
      case "ArrowRight": if (mode === "wide" && v) v.scrollLeft += 70; else nav.page(1); break;
      case "ArrowLeft": if (mode === "wide" && v) v.scrollLeft -= 70; else nav.page(-1); break;
      case "Enter": mid(); break;
      case "*": fit(opts.fit === "smart" ? "just" : opts.fit === "just" ? "normal" : "smart"); break;
      case "#": if (sim.tabs.length > 1) { const i = (sim.ti + 1) % sim.tabs.length; seen = sim.tabs[i].page; sim.switchTab(i); } else newTab(); break;
      case "2": nav.top(); break;
      case "8": nav.bottom(); break;
      case "0": address(); break;
      default: return false;
    }
    return true;
  };
</script>

<div class="op nf op-pix" data-font={opts.font}>
  <div class="stl"><span class="sig"><i></i><i></i><i></i></span><em>{opts.offline ? t("АВТОНОМНО", "OFFLINE") : "i"}</em><span class="sp"></span><span class="bat"><i></i><i></i><i></i></span></div>
  <div class="ttl"><span class="g" class:spin={busy}><Icon name="globe" size="13px" /></span><b>{view !== "page" ? heads[view] : busy ? `${t("Получение", "Receiving")} ${bytes(Math.round(sim.tab.progress * Math.max(2200, net.page.got * 2)), ru)}` : sim.tab?.title}</b>{#if sim.find}<em>{sim.find.count ? sim.find.index + 1 : 0}/{sim.find.count}</em>{/if}</div>
  {#if sim.tabs.length > 1}<div class="tabs" role="tablist">{#each sim.tabs as x, i (x.id)}<button type="button" role="tab" tabindex="-1" aria-selected={i === sim.ti} class:on={i === sim.ti} onclick={() => { if (i === sim.ti) show("windows", i); else { view = "page"; seen = x.page; sim.switchTab(i); } }}>{i + 1} {x.title}</button>{/each}</div>{/if}
  {#if opts.search && view === "page"}<button type="button" tabindex="-1" class="srch" onclick={search}><Icon name="magnifying-glass" size="12px" /><span>{t("Искать в Ледорубе", "Search with Icepick")}</span></button>{/if}
  <div class="main">
    <div class="pg"><PageView bind:this={pv} bind:mode {sim} {nav} ua="classic" wide={640} into={opts.fit === "normal" ? "wide" : "fit"} pointer={false} /></div>
    {#if busy}<div class="bar"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></div>{/if}
    {#if view === "cruise"}
      <div class="scr cr" data-scroll>{#each cruiseRows as r, i (i)}
        {#if i === 4}<h5>{t("Какие страницы собирать", "Pages to collect")}</h5>{/if}{#if i === 4 + sim.bookmarks.length}<h5>{t("Собрано", "Collected")}</h5>{/if}
        <button type="button" tabindex="-1" class:sel={i === cSel} disabled={r.off} onclick={() => { cSel = i; r.act(); }} {@attach reveal(i === cSel)}>{#if r.on !== undefined}<i class="ck" class:on={r.on}></i>{/if}<span>{r.l}</span>{#if r.v}<em>{r.v}</em>{/if}</button>{/each}
        {#if run}<u style:width="{(run.i / run.n) * 100}%"></u>{/if}</div>
    {:else if view !== "page"}
      <div class="scr">{#if list.top?.items.length}<SoftMenu menu={list} class="nf-list" numbers />{:else}<p>{view === "memo" ? t("Сохраните открытую страницу: Меню, Page Memo.", "Keep the open page here: Menu, Page Memo.") : t("Список пуст.", "The list is empty.")}</p>{/if}</div>
    {/if}
    <EntryScreen {entry} />
    {#if menu.open}<div class="veil" aria-hidden="true"></div><SoftMenu {menu} numbers class="nf-menu" />{/if}
    {#if note}<div class="note" role="status">{note}</div>{/if}
  </div>
  <div class="soft"><button type="button" tabindex="-1" disabled={!soft[0]} onclick={left}>{soft[0]}</button><button type="button" tabindex="-1" class="c" disabled={!soft[1]} onclick={mid}>{soft[1]}</button><button type="button" tabindex="-1" onclick={right}>{soft[2]}</button></div>
  <PhoneDialog bind:this={dlg} {sim} />
</div>

<style>
  .nf { display: flex; flex-direction: column; background: #fff; color: #1a1a1a; font: 12px/1.2 var(--op-12); --opf: 0; --opf-bg: #004c97; --opf-ink: #fff; --lens: 2px solid #004c97; --e-h: linear-gradient(#3f7dc4, #004c97); --e-sel: #004c97; --e-sel-ink: #fff;
    --d-s-bg: linear-gradient(#eef3fa, #b9c7de); --d-s-ink: #10203c; --d-s-h: 20px; --d-t-bg: linear-gradient(#3f7dc4, #004c97); --d-t-ink: #fff; --d-border: 1px solid #10305c; --d-ic: #004c97; }
  .stl { flex: none; display: flex; align-items: center; gap: 5px; height: 13px; padding: 0 4px; background: #10203c; color: #ffd84d; font: 10px/1 var(--op-10); } .stl em { font-style: normal; } .sp { flex: 1; } .sig, .bat { display: flex; align-items: flex-end; gap: 1px; } .sig i { width: 3px; height: 3px; background: #7fe0ff; } .sig i:nth-child(2) { height: 6px; } .sig i:nth-child(3) { height: 9px; } .bat { padding: 1px; border: 1px solid #fff; } .bat i { width: 3px; height: 4px; background: #8ee35b; }
  .ttl { flex: none; display: flex; align-items: center; gap: 5px; height: 18px; padding: 0 5px; color: #fff; background: linear-gradient(#5b93d4, #004c97); } .ttl b { flex: 1; min-width: 0; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ttl em { font-style: normal; } .g { display: grid; } .spin { animation: s 1s steps(8) infinite; } @keyframes s { to { transform: rotate(1turn); } }
  .tabs { flex: none; display: flex; gap: 1px; height: 17px; padding: 1px 2px 0; background: #9fb3d3; } .tabs button { flex: 1; min-width: 0; padding: 0 4px; border: 0; border-radius: 3px 3px 0 0; background: #d6dfef; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tabs .on { flex: 2; background: #fff; }
  .srch { flex: none; display: flex; align-items: center; gap: 5px; height: 21px; margin: 0; padding: 0 6px; border: 0; border-bottom: 1px solid #9fb3d3; background: linear-gradient(#eef3fa, #d6dfef); text-align: left; } .srch span { flex: 1; padding: 1px 4px; background: #fff; border: 1px solid #8094b5; color: #66758f; }
  .main { position: relative; flex: 1; min-height: 0; overflow: hidden; } .pg { position: absolute; inset: 0; } .pg :global(.op-narrow) { --ff: var(--op-12); --fs: 12px; } [data-font="0"] .pg :global(.op-narrow) { --ff: var(--op-10); --fs: 10px; } [data-font="2"] .pg :global(.op-narrow) { --ff: var(--op-noto); --fs: 15px; -webkit-font-smoothing: antialiased; }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; z-index: 6; height: 4px; background: #d6dfef; } .bar i { display: block; height: 100%; background: #ff8a1f; }
  .scr { position: absolute; inset: 0; z-index: 8; background: #fff; } .scr p { margin: 12px 10px; color: #55637c; } .scr :global(.nf-list) { inset: 0; border: 0; --m-row: 31px; --m-line: #dbe4f1; --m-sel: #004c97; --m-ic: #004c97; }
  .cr { overflow-y: auto; scrollbar-width: none; } .cr button { display: flex; align-items: center; gap: 7px; width: 100%; min-height: 23px; padding: 0 8px; border: 0; border-bottom: 1px solid #dbe4f1; background: transparent; text-align: left; } .cr button span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cr em { font-style: normal; } .cr .sel { background: #004c97; color: #fff; } .cr button:disabled { color: #9aa6ba; } .cr h5 { margin: 0; padding: 3px 8px; font: inherit; background: #d6dfef; } .cr u { position: absolute; left: 0; top: 20px; height: 3px; background: #ff8a1f; } .ck { width: 10px; height: 10px; border: 1px solid currentColor; position: relative; } .ck.on::after { content: ""; position: absolute; inset: 1px; background: currentColor; }
  .veil { position: absolute; inset: 0; z-index: 18; background: rgba(10, 25, 55, .3); } .main :global(.nf-menu) { left: 8px; right: 8px; bottom: 5px; max-height: 258px; --m-border: 2px solid #004c97; --m-row: 25px; --m-line: #dbe4f1; --m-sel: #004c97; --m-ic: #004c97; --m-bg: linear-gradient(#fff, #e7edf7); box-shadow: 3px 3px 0 rgba(10, 25, 55, .35); }
  .note { position: absolute; left: 50%; top: 44%; z-index: 30; transform: translateX(-50%); width: max-content; max-width: 90%; padding: 7px 12px; border: 2px solid #004c97; background: #fff; box-shadow: 3px 3px 0 rgba(10, 25, 55, .35); }
  .soft { flex: none; position: relative; z-index: 25; display: grid; grid-template-columns: 1fr 1fr 1fr; height: 20px; background: linear-gradient(#eef3fa, #b9c7de); border-top: 1px solid #8094b5; color: #10203c; } .soft button { border: 0; padding: 0 6px; background: transparent; text-align: left; white-space: nowrap; overflow: hidden; } .soft button:last-child { text-align: right; } .soft .c { text-align: center; } .soft button:disabled { color: inherit; }
</style>
