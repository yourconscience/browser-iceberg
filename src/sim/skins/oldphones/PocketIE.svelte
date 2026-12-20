<!--
  Pocket Internet Explorer on a Pocket PC, 2003: the address bar on top (View can hide it), the command
  bar with View and Tools at the bottom, one button for Refresh and Stop, Home, Favorites and the
  keyboard button. Layouts: Default with Fit to Screen, One Column, Desktop. Tap and hold opens the
  pop-up menu. The system bar above belongs to the device.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import "./kit/old.css";
  import "./kit/wm.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { MenuCtl, type Item } from "./kit/menu.svelte";
  import { ago, host } from "./kit/pages";
  import PageView from "./kit/PageView.svelte";
  import SoftMenu from "./kit/SoftMenu.svelte";
  import PhoneDialog from "./kit/PhoneDialog.svelte";
  import Sip from "./kit/Sip.svelte";
  import TapHold from "./kit/TapHold.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.homeUrl = sim.getState("home", "home.ice/");
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl;

  const nav = new LinkNav();
  nav.native = true;
  const menu = new MenuCtl();
  menu.digits = false;
  type Layout = "one" | "default" | "desktop";
  interface Opts { addr: boolean; fit: boolean; layout: Layout; text: number; full: boolean; cookies: boolean; warn: boolean; days: number }
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", { addr: true, fit: true, layout: "default", text: 2, full: false, cookies: true, warn: true, days: 30 }));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  const mode = $derived<"fit" | "wide">(opts.layout === "one" || (opts.layout === "default" && opts.fit) ? "fit" : "wide");
  const TEXT = [0.75, 0.87, 1, 1.18, 1.4];

  type View = "page" | "fav" | "history" | "options" | "props";
  let view = $state<View>("page");
  let which = $state<"view" | "tools" | "ctx">("view");
  let ctx = $state({ x: 0, y: 0 });
  let sip = $state(false);
  let addr = $state("");
  let typing = $state(false);
  let drop = $state(false);
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let box = $state({ w: 240, h: 240 });
  const busy = $derived(!!sim.tab?.busy);
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => { nav.reset(); view = "page"; sim.zoom = TEXT[opts.text]; });
  });
  $effect(() => { if (!typing) addr = sim.displayUrl(false); });
  nav.onEdit = () => (sip = true);
  // Lists and forms of the browser need the whole screen.
  $effect(() => { if (view !== "page") untrack(() => { sip = false; typing = false; }); });

  function go(u: string) { drop = false; typing = false; sip = false; (document.activeElement as HTMLElement | null)?.blur?.(); view = "page"; if (u.trim()) sim.go(u); }
  const typed = $derived([...new Map([...sim.visits].reverse().map((v) => [v.url, v])).values()].slice(0, 8));
  const set = (f: () => void) => () => { f(); save(); };
  const viewMenu = $derived<Item[]>([
    { label: t("Во весь экран", "Full Screen"), checked: opts.full, act: set(() => (opts.full = !opts.full)) },
    { label: t("Адресная строка", "Address Bar"), checked: opts.addr, act: set(() => (opts.addr = !opts.addr)) },
    { label: t("По размеру экрана", "Fit to Screen"), checked: opts.fit, disabled: opts.layout !== "default", act: set(() => (opts.fit = !opts.fit)) },
    { label: t("Макет", "Layout"), items: ([["one", t("Один столбец", "One Column")], ["default", t("По умолчанию", "Default")], ["desktop", t("Рабочий стол", "Desktop")]] as [Layout, string][]).map(([k, label]) => ({ label, checked: opts.layout === k, act: set(() => (opts.layout = k)) })) },
    { label: t("Показывать рисунки", "Show Pictures"), checked: sim.caps.img === 1, act: () => sim.setCap("img", sim.caps.img !== 1) },
    { label: t("Размер шрифта", "Text Size"), items: [t("Самый крупный", "Largest"), t("Крупный", "Larger"), t("Средний", "Medium"), t("Мелкий", "Smaller"), t("Самый мелкий", "Smallest")].map((label, i) => ({ label, checked: opts.text === 4 - i, act: set(() => { opts.text = 4 - i; sim.zoom = TEXT[4 - i]; }) })) },
    { label: t("Журнал...", "History..."), act: () => (view = "history") },
    { label: t("Свойства", "Properties"), act: () => (view = "props") },
  ]);
  let clip = $state("");
  function copy(s: string) { clip = s; navigator.clipboard?.writeText(s).catch(() => {}); }
  const picked = () => getSelection()?.toString() ?? "";
  const toolsMenu = $derived<Item[]>([
    { label: t("Отправить ссылку по почте...", "Send Link via E-mail..."), act: () => sim.prompt(t("Кому:", "To:"), t("Морж", "Walrus"), (v) => sim.alert(`${t("Ссылка отправлена", "Link sent")}: ${v}\n${sim.displayUrl(false)}`, { title: t("Входящие", "Inbox") }), { title: t("Отправить ссылку", "Send Link") }) },
    { label: t("Копировать", "Copy"), act: () => { const s = picked(); copy(s || sim.displayUrl(false)); sim.alert(s ? t("Текст скопирован.", "The text was copied.") : t("Адрес страницы скопирован.", "The page address was copied."), { title: "Internet Explorer" }); } },
    { label: t("Вставить в адрес", "Paste in Address"), disabled: !clip, act: () => { opts.addr = true; typing = true; addr = clip; sip = true; } },
    { label: t("Выделить всё", "Select All"), act: () => sim.selectAll() },
    { label: t("Найти...", "Find..."), act: () => { sip = true; sim.prompt(t("Найти:", "Find:"), sim.find?.q ?? "", (v) => { sip = false; sim.findIn(v); }, { title: t("Найти", "Find") }); } },
    { label: t("Найти далее", "Find Next"), disabled: !sim.find?.count, act: () => sim.findStep(1) },
    { label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() },
    { label: t("Параметры...", "Options..."), act: () => { tab = 0; view = "options"; } },
  ]);
  function pop(w: "view" | "tools") { if (menu.open && which === w) { menu.close(); return; } which = w; drop = false; menu.show(w === "view" ? viewMenu : toolsMenu); }
  function fav(u = sim.url, title = sim.tab.title) { if (sim.isBookmarked(u)) sim.alert(t("Страница уже в избранном.", "This page is already in Favorites."), { title: t("Избранное", "Favorites") }); else sim.prompt(t("Имя:", "Name:"), title, (v) => { sip = false; sim.toggleBookmark(u, v.trim() || title); }, { title: t("Добавить в избранное", "Add Favorite") }); sip = !sim.isBookmarked(u); }
  function hold(el: Element, x: number, y: number) {
    const a = el.closest<HTMLAnchorElement>("a[href]"), img = el.closest("img");
    if (a) nav.set(a, false);
    const u = a?.getAttribute("href") ?? "";
    which = "ctx";
    const list: Item[] = a ? [
      { label: t("Открыть", "Open"), act: () => a.click() }, { label: t("Копировать ярлык", "Copy Shortcut"), act: () => copy("http://" + u) }, { label: t("В избранное...", "Add to Favorites..."), act: () => fav(u, a.textContent!.trim()) }, { label: t("Отправить ссылку", "Send Link via E-mail"), act: () => sim.alert(`${t("Ссылка отправлена", "Link sent")}: ${t("Морж", "Walrus")}\nhttp://${u}`, { title: t("Входящие", "Inbox") }) },
    ] : [
      { label: t("Копировать", "Copy"), act: () => { const p = el.closest("p, li, td, h1, h2, dd"); copy(picked() || p?.textContent?.trim() || sim.displayUrl(false)); sim.alert(t("Текст скопирован.", "The text was copied."), { title: "Internet Explorer" }); } },
      { label: t("Обновить", "Refresh"), act: () => sim.reload() }, { label: t("В избранное...", "Add to Favorites..."), act: () => fav() },
      ...(img ? [{ label: t("Рисунки", "Show Pictures"), checked: true, act: () => sim.setCap("img", false) }] : []), { label: t("Свойства", "Properties"), act: () => (view = "props") },
    ];
    ctx = { x: Math.min(x, box.w - 148), y: Math.max(2, Math.min(y, box.h - list.length * 24 - 6)) };
    menu.show(list);
  }

  // ---------- favorites, history, options ----------
  let favTab = $state(0);
  let sel = $state(0);
  let tab = $state(0);
  const hist = $derived([...sim.visits].reverse());
  const isHome = $derived(sim.homeUrl === sim.url);
  const facts = $derived<[string, string][]>([[t("Имя", "Name"), sim.tab?.title ?? ""], [t("Тип", "Type"), "HTML"], [t("Адрес", "URL"), sim.displayUrl(false)], [t("Размер", "Size"), `${(new TextEncoder().encode(sim.page?.html ?? "").length / 1024).toFixed(1)} ${t("КБ", "KB")}`], [t("Защита", "Security"), t("Незащищённое соединение", "Not a secure connection")]]);

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, isTyping) => {
    const k = e.key;
    if (sim.dialog) return dlg?.key(k, isTyping) ?? false;
    if (menu.open) return menu.key(k);
    if (k === "Escape") { if (drop || view !== "page" || typing) { drop = false; view = "page"; typing = false; return true; } if (opts.full) { opts.full = false; save(); return true; } return false; }
    const f = document.activeElement;
    if (k === "Enter" && f instanceof HTMLInputElement && f.name === "addr") { go(addr); return true; }
    if (isTyping) return false;
    if (view === "fav" || view === "history") {
      const n = view === "fav" ? sim.bookmarks.length : hist.length;
      if (k === "ArrowDown") sel = Math.min(n - 1, sel + 1); else if (k === "ArrowUp") sel = Math.max(0, sel - 1);
      else if (k === "Enter") { const x = view === "fav" ? sim.bookmarks[sel] : hist[sel]; if (x) go(x.url); } else return false;
      return true;
    }
    if (view !== "page") return false;
    if (k === "ArrowDown") nav.step(1); else if (k === "ArrowUp") nav.step(-1); else if (k === "ArrowRight") { if (mode === "wide" && nav.vp) nav.vp.scrollLeft += 60; else nav.page(1); } else if (k === "ArrowLeft") { if (mode === "wide" && nav.vp) nav.vp.scrollLeft -= 60; else nav.page(-1); }
    else if (k === "Enter") return nav.click(); else if (k === "Backspace" || k === "GoBack") { if (!sim.canBack) return false; sim.back(); } else return false;
    return true;
  };
  const enter = () => { const f = document.activeElement; if (sim.dialog) dlg?.key("Enter"); else if (f instanceof HTMLInputElement) { if (f.name === "addr") go(addr); else { f.form?.requestSubmit(); sip = false; } } };
</script>

<div class="op wm pie">
  {#if opts.addr && !opts.full}
    <form class="ad" onsubmit={(e) => { e.preventDefault(); go(addr); }}>
      <input name="addr" bind:value={addr} inputmode="none" autocomplete="off" spellcheck="false" aria-label={t("Адрес", "Address")} onfocus={(e) => { typing = true; sip = true; e.currentTarget.select(); }} onclick={() => { typing = true; sip = true; }} onblur={() => { if (!sip) typing = false; }} />
      <button type="button" tabindex="-1" class="dd" aria-label={t("Введённые адреса", "Typed addresses")} onclick={() => { drop = !drop; menu.close(); }}>▾</button>
      <button type="submit" tabindex="-1" class="go" aria-label={t("Переход", "Go")}><svg viewBox="0 0 16 16" width="15" height="15"><circle cx="8" cy="8" r="7.500" fill="#2f9e3c" /><path d="M4 8h7M8 4.500 11.500 8 8 11.500" stroke="#fff" stroke-width="1.800" fill="none" /></svg></button>
    </form>
  {/if}
  <div class="mn" bind:clientWidth={box.w} bind:clientHeight={box.h}>
    <TapHold onhold={hold}>
      <div class="pg" class:dflt={opts.layout === "default"}><PageView {sim} {nav} ua="classic" mode={mode} wide={opts.layout === "desktop" ? 800 : 460} bars vp="wm-sb" /></div>
    </TapHold>
    {#if busy}<div class="ld"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></div>{/if}
    {#if drop}<div class="wm-full drp"><div class="wm-l">{#each typed as v (v.url)}<button type="button" onclick={() => go(v.url)}><span><b>http://{host(v.url)}</b></span></button>{:else}<p>{t("Адресов пока нет.", "No addresses yet.")}</p>{/each}</div></div>{/if}
    {#if menu.open && which === "ctx"}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="cov" onclick={() => menu.close()}></div><div class="ctx" style:left="{ctx.x}px" style:top="{ctx.y}px"><SoftMenu {menu} class="wm-pop" /></div>
    {/if}
    {#if sim.find}<div class="fnd"><span>"{sim.find.q}": {sim.find.count ? sim.find.index + 1 : 0}/{sim.find.count}</span><button type="button" tabindex="-1" class="wm-btn" disabled={!sim.find.count} onclick={() => sim.findStep(1)}>{t("Далее", "Next")}</button><button type="button" tabindex="-1" class="wm-btn" onclick={() => (sim.find = null)}>{t("Закрыть", "Close")}</button></div>{/if}

    {#if view === "fav"}
      <div class="wm-full"><div class="wm-h">{t("Избранное", "Favorites")}</div>
        <div class="wm-l">{#each sim.bookmarks as m, i (m.url)}<button type="button" class:sel={i === sel} onclick={() => { if (favTab) sel = i; else go(m.url); }}><Icon name="globe-simple" size="16px" /><span><b>{m.title}</b><small>{host(m.url)}</small></span></button>{:else}<p>{t("Список пуст. Добавьте страницу на вкладке ниже.", "The list is empty. Add a page on the tab below.")}</p>{/each}</div>
        {#if favTab}<div class="bts"><button type="button" class="wm-btn" onclick={() => fav()}>{t("Добавить...", "Add...")}</button><button type="button" class="wm-btn" disabled={!sim.bookmarks[sel]} onclick={() => { sim.toggleBookmark(sim.bookmarks[sel].url); sel = Math.max(0, sel - 1); }}>{t("Удалить", "Delete")}</button></div>{/if}
        <div class="wm-tabs"><button type="button" class:on={!favTab} onclick={() => (favTab = 0)}>{t("Открыть", "Open")}</button><button type="button" class:on={favTab === 1} onclick={() => { favTab = 1; sel = 0; }}>{t("Добавить/Удалить", "Add/Delete")}</button></div></div>
    {:else if view === "history"}
      <div class="wm-full"><div class="wm-h">{t("Журнал", "History")}</div><div class="wm-l">{#each hist as v, i (v.url)}<button type="button" class:sel={i === sel} onclick={() => go(v.url)}><Icon name="clock" size="16px" /><span><b>{v.title}</b><small>{host(v.url)}, {ago(sim, v.at)}</small></span></button>{:else}<p>{t("Журнал пуст.", "History is empty.")}</p>{/each}</div>
        <div class="bts"><button type="button" class="wm-btn" onclick={() => (view = "page")}>OK</button><button type="button" class="wm-btn" disabled={!hist.length} onclick={() => { sim.visits = []; }}>{t("Очистить", "Clear")}</button></div></div>
    {:else if view === "props"}
      <div class="wm-full"><div class="wm-h">{t("Свойства", "Properties")}</div><dl>{#each facts as [k, v] (k)}<dt>{k}:</dt><dd>{v}</dd>{/each}</dl><div class="bts"><button type="button" class="wm-btn" onclick={() => (view = "page")}>OK</button></div></div>
    {:else if view === "options"}
      <div class="wm-full"><div class="wm-h">{t("Параметры", "Options")}</div><div class="opt">
        {#if tab === 0}
          <b>{t("Домашняя страница", "Home page")}:</b><p>http://{host(sim.homeUrl)}</p><div class="bts"><button type="button" class="wm-btn" disabled={isHome} onclick={() => { sim.homeUrl = sim.url; sim.setState("home", sim.homeUrl); }}>{t("Текущая", "Use Current")}</button><button type="button" class="wm-btn" disabled={sim.homeUrl === "home.ice/"} onclick={() => { sim.homeUrl = "home.ice/"; sim.setState("home", sim.homeUrl); }}>{t("Обычная", "Use Default")}</button></div>
          <b>{t("Журнал", "History")}:</b><label class="wm-row">{t("Хранить, дней", "Save links for, days")}<select bind:value={opts.days} onchange={save}>{#each [7, 14, 30, 60] as d (d)}<option value={d}>{d}</option>{/each}</select></label><div class="bts"><button type="button" class="wm-btn" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}>{t("Очистить журнал", "Clear History")}</button></div>
        {:else}
          <label class="wm-row"><input type="checkbox" checked={opts.cookies} onchange={() => { opts.cookies = !opts.cookies; save(); }} />{t("Разрешить файлы cookie", "Allow cookies")}</label>
          <label class="wm-row"><input type="checkbox" checked={opts.warn} onchange={() => { opts.warn = !opts.warn; save(); }} />{t("Предупреждать о незащищённых страницах", "Warn when changing to a page that is not secure")}</label>
          <label class="wm-row"><input type="checkbox" checked={sim.caps.img === 1} onchange={() => sim.setCap("img", sim.caps.img !== 1)} />{t("Показывать рисунки", "Show pictures")}</label>
        {/if}</div><div class="bts"><button type="button" class="wm-btn" onclick={() => (view = "page")}>OK</button></div>
        <div class="wm-tabs"><button type="button" class:on={!tab} onclick={() => (tab = 0)}>{t("Общие", "General")}</button><button type="button" class:on={tab === 1} onclick={() => (tab = 1)}>{t("Дополнительно", "Advanced")}</button></div></div>
    {/if}
  </div>
  {#if sip}<Sip onenter={enter} />{/if}
  {#if menu.open && which !== "ctx"}
    <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
    <div class="cov" onclick={() => menu.close()}></div><div class="mwrap {which}"><SoftMenu {menu} cascade class="wm-pop pie-m" /></div>
  {/if}
  {#if opts.full}<button type="button" tabindex="-1" class="unfull" aria-label={t("Показать панель", "Show the command bar")} onclick={() => { opts.full = false; save(); }}><Icon name="arrows-in" size="16px" /></button>
  {:else}
    <div class="wm-bar"><button type="button" tabindex="-1" class="t" class:on={menu.open && which === "view"} onclick={() => pop("view")}>{t("Вид", "View")}</button><button type="button" tabindex="-1" class="t" class:on={menu.open && which === "tools"} onclick={() => pop("tools")}>{t("Сервис", "Tools")}</button>
      <button type="button" tabindex="-1" aria-label={t("Назад", "Back")} disabled={!sim.canBack} onclick={() => { view = "page"; sim.back(); }}><Icon name="arrow-left" size="17px" /></button>
      {#if busy}<button type="button" tabindex="-1" aria-label={t("Остановить", "Stop")} onclick={() => sim.stop()}><Icon name="x" size="16px" /></button>{:else}<button type="button" tabindex="-1" aria-label={t("Обновить", "Refresh")} onclick={() => { view = "page"; sim.reload(); }}><Icon name="arrows-clockwise" size="17px" /></button>{/if}
      <button type="button" tabindex="-1" aria-label={t("Домой", "Home")} onclick={() => { view = "page"; sim.home(); }}><Icon name="house" size="17px" /></button>
      <button type="button" tabindex="-1" class:on={view === "fav"} aria-label={t("Избранное", "Favorites")} onclick={() => { view = view === "fav" ? "page" : "fav"; favTab = 0; sel = 0; }}><Icon name="star" size="17px" /></button>
      <span class="sp"></span><button type="button" tabindex="-1" class:on={sip} aria-label={t("Клавиатура", "Keyboard")} onmousedown={(e) => e.preventDefault()} onclick={() => (sip = !sip)}><Icon name="keyboard" size="19px" /></button></div>
  {/if}
  <PhoneDialog bind:this={dlg} {sim} soft={false} native />
</div>

<style>
  .pie { position: relative; }
  .ad { flex: none; display: flex; align-items: center; height: 25px; padding: 2px 3px; gap: 2px; background: #e7edf7; border-bottom: 1px solid #9fb3d3; } .ad input { flex: 1; min-width: 0; height: 20px; padding: 0 4px; border: 1px solid #6b84b0; background: #fff; color: #000; font: 12px/1 var(--op-tahoma); outline: 0; } .ad button { height: 20px; border: 1px solid #6b84b0; background: linear-gradient(#f4f7fc, #b6c6e0); padding: 0; } .dd { width: 18px; margin-left: -3px; } .go { width: 25px; display: grid; place-items: center; border-radius: 2px; }
  .mn { position: relative; flex: 1; min-height: 0; overflow: hidden; } .pg { position: absolute; inset: 0; }
  .pg :global(.op-narrow) { --ff: var(--op-tahoma); --fs: 12px; } .pg :global(.op-narrow .pr h1) { font-size: 1.45em !important; }
  .dflt :global(.op-narrow .floe-grid) { display: table !important; } .dflt :global(.op-narrow .floe-grid tbody) { display: table-row-group !important; } .dflt :global(.op-narrow .floe-grid tr) { display: table-row !important; } .dflt :global(.op-narrow .floe-grid td) { display: table-cell !important; width: 50%; padding: 4px 3px !important; border-bottom: 1px solid #c9d7e0 !important; }
  .ld { position: absolute; left: 0; right: 0; bottom: 0; z-index: 8; height: 5px; background: #cdd9ec; } .ld i { display: block; height: 100%; background: linear-gradient(#7db0ff, #1f4fa3); }
  .drp { z-index: 12; bottom: auto; max-height: 180px; border-bottom: 1px solid #16305e; box-shadow: 0 3px 6px rgba(0, 0, 0, .3); }
  .cov { position: absolute; inset: 0; z-index: 24; } .ctx { position: absolute; z-index: 25; width: 146px; } .ctx :global(.sm) { left: 0; top: 0; width: 100%; }
  .mwrap { position: absolute; z-index: 27; bottom: 26px; left: 2px; width: 220px; height: 0; } .mwrap.tools { left: 34px; } .mwrap :global(.pie-m) { bottom: calc(var(--lv) * 12px); left: calc(var(--lv) * 52px); width: max-content; min-width: 138px; max-width: 200px; }
  .fnd { position: absolute; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center; gap: 4px; padding: 4px 6px; background: #ffffe6; border-top: 1px solid #16305e; } .fnd span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .bts { flex: none; display: flex; gap: 6px; padding: 6px 9px; } dl { flex: 1; overflow-y: auto; margin: 0; padding: 8px 10px; } dt { color: #5c6b84; } dd { margin: 0 0 7px; overflow-wrap: anywhere; } .opt { flex: 1; overflow-y: auto; padding: 7px 0; } .opt b { display: block; margin: 3px 10px; } .opt p { margin: 2px 10px; } select { font: inherit; height: 22px; border: 1px solid #6b84b0; background: #fff; color: #000; }
  .unfull { position: absolute; right: 16px; bottom: 5px; z-index: 12; width: 32px; height: 28px; display: grid; place-items: center; border: 1px solid #16305e; border-radius: 4px; background: rgba(244, 247, 252, .9); }
</style>
