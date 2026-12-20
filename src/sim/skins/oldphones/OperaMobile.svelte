<!--
  Opera Mobile 8.60 on Windows Mobile, 2006: page tabs under the system bar, the address bar with its
  history arrow ("g penguin" searches), the page, and the menu bar with navigation buttons and the
  Small-Screen Rendering switch. Menu, Display holds Fit to screen, zoom, full screen and landscape.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { savePage } from "$sim/parts/menus";
  import { mark } from "$lib/icons.js";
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

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const ru = $derived(sim.lang === "ru");
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  // svelte-ignore state_referenced_locally
  sim.homeUrl = sim.getState("home", "newtab");

  const nav = new LinkNav();
  nav.native = true;
  const menu = new MenuCtl();
  menu.digits = false;
  interface Opts { ssr: boolean; zoom: number; images: 0 | 1 | 2; cookies: boolean; popups: boolean; complete: boolean }
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>(sim.getState<Opts>("opts", { ssr: true, zoom: 100, images: 2, cookies: true, popups: true, complete: true }));
  const save = () => sim.setState("opts", $state.snapshot(opts));
  type View = "page" | "bookmarks" | "history" | "saved" | "settings" | "help";
  let view = $state<View>("page");
  let full = $state(false);
  let land = $state(false);
  let sip = $state(false);
  let addr = $state("");
  let typing = $state(false);
  let drop = $state(false);
  let ctxOpen = $state(false);
  let ctx = $state({ x: 0, y: 0 });
  let box = $state({ w: 240, h: 240 });
  let note = $state("");
  let noteId: ReturnType<typeof setTimeout> | undefined;
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let root: HTMLDivElement;
  function say(s: string) { note = s; clearTimeout(noteId); noteId = setTimeout(() => (note = ""), 1700); }
  const start = $derived(sim.page?.kind === "newtab" || !sim.page);
  const busy = $derived(!!sim.tab?.busy);
  const ZOOMS = [50, 75, 90, 100, 125, 150, 200];
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => { nav.reset(); view = "page"; });
  });
  $effect(() => { const z = opts.ssr ? opts.zoom / 100 : 1; untrack(() => (sim.zoom = z)); sim.page; });
  $effect(() => { if (!typing) addr = start ? "" : sim.displayUrl(false); });
  $effect(() => { const on = opts.images > 0; if (on !== (sim.caps.img === 1)) untrack(() => { if (sim.page) sim.setCap("img", on); else sim.capsOverride = { img: on ? 1 : 0 }; }); });
  nav.onEdit = () => (sip = true);
  $effect(() => { if (view !== "page") untrack(() => { sip = false; typing = false; }); });

  function go(u: string) {
    drop = false; typing = false; sip = false; (document.activeElement as HTMLElement | null)?.blur?.(); view = "page";
    const g = u.trim().match(/^g\s+(.+)/i);
    if (g) sim.go("search.ice/?q=" + encodeURIComponent(g[1])); else if (u.trim()) sim.go(u);
  }
  function ssr() { opts.ssr = !opts.ssr; save(); say(opts.ssr ? t("По ширине экрана", "Fit to screen") : t("Как на компьютере", "Desktop layout")); }
  function setZoom(z: number) { opts.zoom = z; save(); say(`${z}%`); }
  function turn() { land = !land; nav.rot = land; menu.close(); root.dispatchEvent(new CustomEvent("simrotate", { bubbles: true, detail: land })); }
  const quit = () => sim.confirm(t("Закрыть Opera?", "Do you really want to exit Opera?"), () => sim.exit(), { title: "Opera", buttons: [{ label: t("Да", "Yes"), primary: true, act: () => sim.exit() }, { label: t("Нет", "No") }] });
  type Copy = { url: string; title: string };
  // svelte-ignore state_referenced_locally
  let copies = $state<Copy[]>(sim.getState<Copy[]>("saved", []));
  function keep() { copies = [{ url: sim.url, title: sim.tab.title }, ...copies.filter((c) => c.url !== sim.url)]; sim.setState("saved", $state.snapshot(copies)); say(t("Страница сохранена", "Page saved")); }
  function mark2(u = sim.url, title = sim.tab.title) { const on = sim.isBookmarked(u); sim.toggleBookmark(u, title); say(on ? t("Закладка удалена", "Bookmark removed") : t("Закладка добавлена", "Bookmark added")); }
  function find() { sip = true; sim.prompt(t("Найти:", "Find:"), sim.find?.q ?? "", (v) => { sip = false; sim.findIn(v); }, { title: t("Найти на странице", "Find in page") }); }

  const items = $derived<Item[]>([
    { label: t("Навигация", "Navigation"), items: [
      { label: t("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { label: t("Обновить", "Reload"), act: () => sim.reload() },
      { label: t("Домашняя страница", "Home page"), act: () => sim.home() }, { label: t("История", "History"), act: () => (view = "history") }] },
    { label: t("Страницы", "Window"), items: [
      { label: t("Новая страница", "New page"), act: () => sim.newTab() }, { label: t("Закрыть страницу", "Close page"), disabled: sim.tabs.length < 2, act: () => sim.closeTab() },
      ...sim.tabs.map((x, i) => ({ label: name(i), checked: i === sim.ti, act: () => sim.switchTab(i) }))] },
    { label: t("Закладки", "Bookmarks"), items: [{ label: sim.isBookmarked() ? t("Удалить закладку", "Remove bookmark") : t("Добавить закладку", "Add bookmark"), disabled: start, act: () => mark2() }, { label: t("Все закладки", "Manage bookmarks"), act: () => (view = "bookmarks") }, ...sim.bookmarks.slice(0, 5).map((m) => ({ label: m.title, act: () => go(m.url) }))] },
    { label: t("Вид", "Display"), items: [
      { label: t("По ширине экрана", "Fit to screen"), checked: opts.ssr, act: ssr }, { label: t("Масштаб", "Zoom"), items: ZOOMS.map((z) => ({ label: `${z}%`, checked: opts.zoom === z, act: () => setZoom(z) })) },
      { label: t("Во весь экран", "Full screen"), checked: full, act: () => (full = !full) }, { label: t("Альбомный вид", "Landscape"), checked: land, act: turn },
      { label: t("Картинки", "Images"), items: [t("Не показывать", "No images"), t("В серых тонах", "Greyscale"), t("Показывать", "Show images")].map((label, i) => ({ label, checked: opts.images === i, act: () => { opts.images = i as 0; save(); } })) }] },
    { label: t("Инструменты", "Tools"), items: [
      { label: t("Найти на странице", "Find in page"), disabled: start, act: find }, { label: t("Сохранить страницу", "Save page"), disabled: start, act: keep }, { label: t("Сохранённые страницы", "Saved pages"), act: () => (view = "saved") },
      { label: t("Копировать адрес", "Copy address"), disabled: start, act: () => { navigator.clipboard?.writeText(sim.displayUrl(false)).catch(() => {}); say(t("Адрес скопирован", "Address copied")); } },
      { label: t("Файл на компьютер", "Send to computer"), disabled: start, act: () => { savePage(sim); say(t("Файл отправлен", "File sent")); } }, { label: t("Настройки", "Settings"), act: () => (view = "settings") }] },
    { label: t("Справка", "Help"), items: [{ label: t("Советы", "Tips"), act: () => (view = "help") }, { label: t("О программе", "About Opera"), act: () => go("about:") }] },
    { label: t("Выход", "Exit"), act: quit },
  ]);
  function name(i: number) { const x = sim.tabs[i]; return !x.page || x.page.kind === "newtab" ? t("Стартовая", "Start page") : x.title; }
  function hold(el: Element, x: number, y: number) {
    const a = el.closest<HTMLAnchorElement>("a[href]");
    if (a) nav.set(a, false);
    const u = a?.getAttribute("href") ?? "";
    const l: Item[] = a ? [{ label: t("Открыть", "Open"), act: () => a.click() }, { label: t("Открыть в новой странице", "Open in new page"), act: () => sim.newTab(u) }, { label: t("Добавить в закладки", "Bookmark link"), act: () => mark2(u, a.textContent!.trim()) }, { label: t("Копировать адрес", "Copy link address"), act: () => { navigator.clipboard?.writeText("http://" + u).catch(() => {}); say(t("Адрес скопирован", "Address copied")); } }]
      : [{ label: t("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { label: t("Обновить", "Reload"), act: () => sim.reload() }, { label: t("По ширине экрана", "Fit to screen"), checked: opts.ssr, act: ssr }, { label: t("Во весь экран", "Full screen"), checked: full, act: () => (full = !full) }, { label: t("Найти", "Find in page"), disabled: start, act: find }];
    ctx = { x: Math.max(2, Math.min(x, box.w - 160)), y: Math.max(2, Math.min(y, box.h - l.length * 24 - 6)) };
    ctxOpen = true;
    menu.show(l);
  }
  menu.onclose = () => (ctxOpen = false);

  let sel = $state(0);
  const rows = $derived<Copy[]>(view === "bookmarks" ? sim.bookmarks : view === "saved" ? copies : [...sim.visits].reverse());
  const heads = $derived<Record<View, string>>({ page: "", bookmarks: t("Закладки", "Bookmarks"), history: t("История", "History"), saved: t("Сохранённые страницы", "Saved pages"), settings: t("Настройки", "Settings"), help: t("Советы", "Tips") });
  function drop1() { const x = rows[sel]; if (!x) return; if (view === "bookmarks") sim.toggleBookmark(x.url); else if (view === "saved") { copies = copies.filter((c) => c.url !== x.url); sim.setState("saved", copies); } else sim.visits = sim.visits.filter((v) => v.url !== x.url); sel = Math.max(0, sel - 1); }
  const hits = $derived.by(() => { const q = addr.replace(/^https?:\/\//, "").toLowerCase(); return [...sim.bookmarks, ...[...sim.visits].reverse()].filter((x, i, a) => a.findIndex((y) => y.url === x.url) === i && (drop || x.url.includes(q) || x.title.toLowerCase().includes(q))).slice(0, 6); });
  const suggest = $derived((drop || (typing && opts.complete && addr.length > 0 && addr !== sim.displayUrl(false))) && hits.length > 0);

  const TURN: Record<string, string> = { ArrowUp: "ArrowLeft", ArrowRight: "ArrowUp", ArrowDown: "ArrowRight", ArrowLeft: "ArrowDown" };
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, isTyping) => {
    let k = e.key;
    if (land && !e.isTrusted && TURN[k]) k = TURN[k];
    if (sim.dialog) return dlg?.key(k, isTyping) ?? false;
    if (menu.open) return menu.key(k);
    if (k === "Escape") { if (drop || typing || view !== "page") { drop = typing = false; sip = false; view = "page"; return true; } if (full) { full = false; return true; } return false; }
    const f = document.activeElement;
    if (k === "Enter" && f instanceof HTMLInputElement && (f.name === "addr" || f.name === "sq")) { if (f.name === "addr") go(addr); else go("g " + f.value); return true; }
    if (isTyping) return false;
    if (view !== "page") { if (k === "ArrowDown") sel = Math.min(rows.length - 1, sel + 1); else if (k === "ArrowUp") sel = Math.max(0, sel - 1); else if (k === "Enter" && rows[sel]) go(rows[sel].url); else return false; return true; }
    if (k === "ArrowDown") nav.step(1); else if (k === "ArrowUp") nav.step(-1);
    else if (k === "ArrowRight" || k === "ArrowLeft") { const d = k === "ArrowRight" ? 1 : -1; if (!opts.ssr && nav.vp && !start) nav.vp.scrollLeft += 60 * d; else nav.page(d); }
    else if (k === "Enter") return nav.click(); else if (k === "Backspace" || k === "GoBack") { if (!sim.canBack) return false; sim.back(); } else return false;
    return true;
  };
  const enter = () => { const f = document.activeElement; if (sim.dialog) dlg?.key("Enter"); else if (f instanceof HTMLInputElement) { if (f.name === "addr") go(addr); else if (f.name === "sq") go("g " + f.value); else { f.form?.requestSubmit(); sip = false; } } };
  let sq = $state("");
  const bars = $derived(!full);
</script>

<div class="op wm opm" bind:this={root}>
  <div class="cv" class:land data-img={opts.images}>
    {#if bars}
      <div class="tabs" role="tablist">{#each sim.tabs as x, i (x.id)}<div class="tb" class:on={i === sim.ti}><button type="button" role="tab" tabindex="-1" aria-selected={i === sim.ti} onclick={() => { view = "page"; if (i === sim.ti) { ctxOpen = false; menu.show(items[1].items as Item[]); } else sim.switchTab(i); }}>{name(i)}</button>{#if i === sim.ti && sim.tabs.length > 1}<button type="button" tabindex="-1" class="tx" aria-label={t("Закрыть страницу", "Close page")} onclick={() => sim.closeTab(i)}><Icon name="x" size="9px" /></button>{/if}</div>{/each}<button type="button" tabindex="-1" class="tn" aria-label={t("Новая страница", "New page")} onclick={() => { view = "page"; sim.newTab(); }}><Icon name="plus" size="11px" /></button></div>
      <form class="ad" onsubmit={(e) => { e.preventDefault(); go(addr); }}>
        {@html mark(b, "om-mk")}<input name="addr" bind:value={addr} inputmode="none" autocomplete="off" spellcheck="false" placeholder={t("Адрес или g и запрос", "Address, or g and a search")} aria-label={t("Адрес", "Address")} onfocus={(e) => { typing = true; sip = true; e.currentTarget.select(); }} onclick={() => { typing = true; sip = true; }} onblur={() => { if (!sip) typing = false; }} />
        <button type="button" tabindex="-1" aria-label={t("Список адресов", "Address list")} onclick={() => { drop = !drop; }}>▾</button><button type="submit" tabindex="-1" aria-label={t("Перейти", "Go")}><Icon name="arrow-right" size="13px" /></button>
      </form>
    {/if}
    <div class="mn" bind:clientWidth={box.w} bind:clientHeight={box.h}>
      {#if start}
        <div class="sp" {@attach nav.attach}><div class="sp-in wm-sb" data-nav>
          <div class="sp-h">{@html mark(b, "sp-mk")}<div><b>Opera</b><small>{sim.b.sim.ver}</small></div></div>
          <form onsubmit={(e) => { e.preventDefault(); go("g " + sq); }}><input name="sq" bind:value={sq} inputmode="none" autocomplete="off" aria-label={t("Поиск", "Search")} /><input type="submit" value={t("Найти", "Search")} /></form>
          <ul>{#each sim.bookmarks as m (m.url)}<li><a href={m.url} onclick={(e) => { e.preventDefault(); go(m.url); }}>{m.title}</a></li>{/each}</ul>
          {#if sim.visits.length}<h4>{t("Недавние страницы", "Recent pages")}</h4><ul>{#each [...sim.visits].reverse().slice(0, 4) as v (v.url)}<li><a href={v.url} onclick={(e) => { e.preventDefault(); go(v.url); }}>{v.title}</a></li>{/each}</ul>{/if}
          <p>{t("Кнопка с телефоном внизу включает вид по ширине экрана.", "The phone button below switches Fit to screen on and off.")}</p>
        </div></div>
      {:else}
        <TapHold onhold={hold}><div class="pg"><PageView {sim} {nav} ua="classic" mode={opts.ssr ? "fit" : "wide"} wide={680} scale={opts.zoom / 100} bars vp="wm-sb" /></div></TapHold>
      {/if}
      {#if busy}<div class="ld"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i><span>{Math.round(sim.tab.progress * 100)}%</span></div>{/if}
      {#if suggest && bars}<div class="wm-full sg"><div class="wm-l">{#each hits as x (x.url)}<button type="button" onmousedown={(e) => e.preventDefault()} onclick={() => go(x.url)}><span><b>{host(x.url)}</b><small>{x.title}</small></span></button>{/each}</div></div>{/if}
      {#if sim.find}<div class="fnd"><span>"{sim.find.q}": {sim.find.count ? sim.find.index + 1 : 0}/{sim.find.count}</span><button type="button" tabindex="-1" class="wm-btn" disabled={!sim.find.count} onclick={() => sim.findStep(1)}>{t("Далее", "Next")}</button><button type="button" tabindex="-1" class="wm-btn" onclick={() => (sim.find = null)}>{t("Закрыть", "Close")}</button></div>{/if}
      {#if view === "settings"}
        <div class="wm-full"><div class="wm-h">{heads[view]}</div><div class="set">
          <label class="wm-row"><input type="checkbox" checked={opts.ssr} onchange={ssr} />{t("Подгонять страницы по ширине", "Fit pages to the screen")}</label>
          <label class="wm-row"><input type="checkbox" checked={opts.images > 0} onchange={() => { opts.images = opts.images ? 0 : 2; save(); }} />{t("Загружать картинки", "Load images")}</label>
          <label class="wm-row"><input type="checkbox" checked={opts.complete} onchange={() => { opts.complete = !opts.complete; save(); }} />{t("Подсказывать адреса", "Complete addresses")}</label>
          <label class="wm-row"><input type="checkbox" checked={opts.cookies} onchange={() => { opts.cookies = !opts.cookies; save(); }} />{t("Принимать cookie", "Accept cookies")}</label>
          <label class="wm-row"><input type="checkbox" checked={opts.popups} onchange={() => { opts.popups = !opts.popups; save(); }} />{t("Блокировать всплывающие окна", "Block pop-ups")}</label>
          <div class="bts"><button type="button" class="wm-btn" disabled={start || sim.homeUrl === sim.url} onclick={() => { sim.homeUrl = sim.url; sim.setState("home", sim.url); say(t("Домашняя страница задана", "Home page set")); }}>{t("Сделать домашней", "Set as home page")}</button><button type="button" class="wm-btn" disabled={!sim.visits.length} onclick={() => { sim.visits = []; say(t("История удалена", "History deleted")); }}>{t("Удалить историю", "Delete history")}</button></div>
        </div><div class="bts"><button type="button" class="wm-btn" onclick={() => (view = "page")}>OK</button></div></div>
      {:else if view === "help"}
        <div class="wm-full"><div class="wm-h">{heads[view]}</div><ul class="tips">{#each ru ? ["Наберите g и слово в адресной строке, чтобы искать.", "Удерживайте стилус на ссылке, чтобы открыть меню.", "Вид, По ширине экрана: страница в одну колонку.", "Вид, Альбомный вид поворачивает только браузер.", "Вид, Масштаб: от 50 до 200 процентов."] : ["Type g and a word in the address bar to search.", "Hold the stylus on a link to open its menu.", "Display, Fit to screen puts the page in one column.", "Display, Landscape turns only the browser.", "Display, Zoom goes from 50 to 200 percent."] as s (s)}<li>{s}</li>{/each}</ul><div class="bts"><button type="button" class="wm-btn" onclick={() => (view = "page")}>OK</button></div></div>
      {:else if view !== "page"}
        <div class="wm-full"><div class="wm-h">{heads[view]}</div><div class="wm-l">{#each rows as x, i (x.url)}<button type="button" class:sel={i === sel} onclick={() => { if (i === sel) go(x.url); else sel = i; }}><Icon name={view === "saved" ? "floppy-disk" : view === "history" ? "clock" : "bookmark-simple"} size="16px" /><span><b>{x.title}</b><small>{host(x.url)}{"at" in x ? `, ${ago(sim, (x as unknown as { at: number }).at)}` : ""}</small></span></button>{:else}<p>{view === "saved" ? t("Сохраните открытую страницу: Меню, Инструменты.", "Save the open page: Menu, Tools.") : t("Список пуст.", "The list is empty.")}</p>{/each}</div>
          <div class="bts"><button type="button" class="wm-btn" disabled={!rows[sel]} onclick={() => go(rows[sel].url)}>{t("Открыть", "Open")}</button><button type="button" class="wm-btn" disabled={!rows[sel]} onclick={drop1}>{t("Удалить", "Delete")}</button><button type="button" class="wm-btn" onclick={() => (view = "page")}>OK</button></div></div>
      {/if}
      {#if menu.open && ctxOpen}
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="cov" onclick={() => menu.close()}></div><div class="ctx" style:left="{ctx.x}px" style:top="{ctx.y}px"><SoftMenu {menu} class="wm-pop" /></div>
      {/if}
      {#if note}<div class="note" role="status">{note}</div>{/if}
    </div>
    {#if sip}<Sip onenter={enter} />{/if}
    {#if menu.open && !ctxOpen}
      <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
      <div class="cov" onclick={() => menu.close()}></div><div class="mw"><SoftMenu {menu} cascade class="wm-pop om-m" /></div>
    {/if}
    {#if full}<button type="button" tabindex="-1" class="unfull" aria-label={t("Выйти из полного экрана", "Leave full screen")} onclick={() => (full = false)}><Icon name="arrows-in" size="16px" /></button>
    {:else}
      <div class="wm-bar"><button type="button" tabindex="-1" class="t" class:on={menu.open && !ctxOpen} onclick={() => { if (menu.open) menu.close(); else { ctxOpen = false; drop = false; menu.show(items); } }}>{t("Меню", "Menu")}</button>
        <button type="button" tabindex="-1" aria-label={t("Назад", "Back")} disabled={!sim.canBack} onclick={() => { view = "page"; sim.back(); }}><Icon name="arrow-left" size="17px" /></button><button type="button" tabindex="-1" aria-label={t("Вперёд", "Forward")} disabled={!sim.canFwd} onclick={() => { view = "page"; sim.fwd(); }}><Icon name="arrow-right" size="17px" /></button>
        {#if busy}<button type="button" tabindex="-1" aria-label={t("Остановить", "Stop")} onclick={() => sim.stop()}><Icon name="x" size="16px" /></button>{:else}<button type="button" tabindex="-1" aria-label={t("Обновить", "Reload")} onclick={() => { view = "page"; sim.reload(); }}><Icon name="arrow-clockwise" size="17px" /></button>{/if}
        <button type="button" tabindex="-1" aria-label={t("Стартовая страница", "Start page")} onclick={() => { view = "page"; sim.go("newtab"); }}><Icon name="house" size="17px" /></button>
        <button type="button" tabindex="-1" class:on={opts.ssr} aria-pressed={opts.ssr} aria-label={t("По ширине экрана", "Fit to screen")} onclick={() => { view = "page"; ssr(); }}><Icon name="device-mobile" size="17px" /></button>
        <span class="sp"></span><button type="button" tabindex="-1" class:on={sip} aria-label={t("Клавиатура", "Keyboard")} onmousedown={(e) => e.preventDefault()} onclick={() => (sip = !sip)}><Icon name="keyboard" size="19px" /></button></div>
    {/if}
    <PhoneDialog bind:this={dlg} {sim} soft={false} native />
  </div>
</div>

<style>
  .opm { position: relative; --m-sel: #b5121b; --opf: 2px solid #b5121b; --opf-bg: #ffe6e7; --d-b-on: #ffe1e2; --d-ic: #b5121b; }
  .cv { position: absolute; left: 0; top: 0; width: 100%; height: 100%; display: flex; flex-direction: column; background: #fff; } .cv.land { width: 294px; height: 240px; transform-origin: 0 0; transform: translateX(240px) rotate(90deg); }
  .tabs { flex: none; display: flex; align-items: flex-end; gap: 2px; height: 22px; padding: 0 3px; background: linear-gradient(#8f97a3, #5f6875); } .tb { display: flex; flex: 0 1 100px; min-width: 0; height: 18px; border-radius: 4px 4px 0 0; background: #b9c0ca; } .tb.on { flex-basis: 130px; height: 20px; background: #eef1f5; } .tb button { flex: 1; min-width: 0; padding: 0 7px; border: 0; background: transparent; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tb .tx { flex: none; width: 20px; padding: 0; display: grid; place-items: center; } .tn { width: 24px; height: 18px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 4px 4px 0 0; background: #b9c0ca; }
  .ad { flex: none; display: flex; align-items: center; gap: 3px; height: 26px; padding: 2px 4px; background: linear-gradient(#eef1f5, #cfd5dd); border-bottom: 1px solid #8c95a1; } .ad :global(.om-mk) { --s: 18px; } .ad input { flex: 1; min-width: 0; height: 20px; padding: 0 4px; border: 1px solid #7d8794; background: #fff; color: #000; font: 12px/1 var(--op-tahoma); outline: 0; } .ad input:focus { border-color: #b5121b; } .ad button { width: 22px; height: 20px; padding: 0; display: grid; place-items: center; border: 1px solid #7d8794; border-radius: 2px; background: linear-gradient(#fff, #cfd5dd); }
  .mn { position: relative; flex: 1; min-height: 0; overflow: hidden; } .pg { position: absolute; inset: 0; } .pg :global(.op-narrow) { --ff: var(--op-tahoma); --fs: 12px; } [data-img="1"] .pg :global(img) { filter: grayscale(1); }
  .sp { position: absolute; inset: 0; } .sp-in { position: absolute; inset: 0; overflow-y: auto; padding-bottom: 8px; background: linear-gradient(#fff 55%, #e9edf2); } .sp-h { display: flex; align-items: center; gap: 10px; padding: 10px; color: #fff; background: radial-gradient(120% 170% at 10% 0, #ff5a62, #cc0f16 45%, #7c0012); } .sp-h :global(.sp-mk) { --s: 38px; box-shadow: 0 0 0 2px #fff; } .sp-h b { display: block; font: 700 20px/1 var(--op-noto); } .sp-in form { display: flex; gap: 5px; margin: 10px; } .sp-in form input:first-child { flex: 1; min-width: 0; height: 23px; padding: 0 4px; border: 1px solid #7d8794; background: #fff; color: #000; font: 12px/1 var(--op-tahoma); outline: 0; } .sp-in form input[type="submit"] { padding: 0 9px; border: 1px solid #7d8794; background: linear-gradient(#fff, #cfd5dd); font: inherit; color: #000; } .sp-in ul { margin: 6px 0; padding-left: 24px; } .sp-in li { padding: 2px 0; } .sp-in a { color: #0a3e9e; } .sp-in h4 { margin: 8px 10px 0; font: inherit; font-weight: 700; color: #b5121b; } .sp-in p { margin: 10px; color: #5c6570; }
  .ld { position: absolute; left: 0; right: 0; bottom: 0; z-index: 8; height: 13px; background: #e3e7ec; border-top: 1px solid #8c95a1; text-align: center; font: 10px/12px var(--op-tahoma); } .ld i { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(#ff9a9f, #cc0f16); opacity: .75; } .ld span { position: relative; }
  .sg { z-index: 12; bottom: auto; max-height: 150px; border-bottom: 1px solid #16305e; box-shadow: 0 3px 6px rgba(0, 0, 0, .3); }
  .cov { position: absolute; inset: 0; z-index: 24; } .ctx { position: absolute; z-index: 25; width: 158px; } .ctx :global(.sm) { left: 0; top: 0; width: 100%; }
  .mw { position: absolute; z-index: 27; left: 2px; bottom: 26px; width: 236px; height: 0; } .mw :global(.om-m) { bottom: calc(var(--lv) * 6px); left: calc(var(--lv) * 50px); width: max-content; min-width: 124px; max-width: 184px; max-height: 234px; } .land .mw :global(.om-m) { max-height: 205px; }
  .fnd { position: absolute; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center; gap: 4px; padding: 4px 6px; background: #eef1f5; border-top: 1px solid #8c95a1; } .fnd span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .set { flex: 1; overflow-y: auto; padding: 5px 0; } .bts { flex: none; display: flex; flex-wrap: wrap; gap: 6px; padding: 6px 9px; } .tips { flex: 1; overflow-y: auto; margin: 0; padding: 8px 12px 8px 26px; } .tips li { margin-bottom: 7px; }
  .note { position: absolute; left: 50%; top: 40%; z-index: 28; transform: translateX(-50%); width: max-content; max-width: 88%; padding: 8px 14px; border: 1px solid #16305e; background: #ffffe6; box-shadow: 2px 2px 4px rgba(0, 0, 0, .35); pointer-events: none; }
  .unfull { position: absolute; right: 16px; bottom: 5px; z-index: 12; width: 32px; height: 28px; display: grid; place-items: center; border: 1px solid #16305e; border-radius: 4px; background: rgba(244, 247, 252, .9); }
</style>
