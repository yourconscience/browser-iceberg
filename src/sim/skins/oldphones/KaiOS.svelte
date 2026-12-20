<!--
  The browser of KaiOS 2.5 (Gecko) on a phone without a touch screen. Its home has three sections
  switched with left and right: Search, Top sites, History. A page takes the whole screen: an arrow is
  steered with the pad, 2 switches between the arrow and scrolling, 1 and 3 zoom, 5 and 8 jump to the
  ends. Options hold the rest: pin to top sites or to the apps menu (the launcher of the phone,
  desktops/kaios.svelte, reads the state "apps"), share by SMS, windows, volume, settings.
  Text is typed right into the fields with the keypad.
-->
<script lang="ts">
  import { tick, untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import "./kit/old.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { Pointer } from "./kit/pointer.svelte";
  import { MenuCtl, reveal, type Item } from "./kit/menu.svelte";
  import { MultiTap } from "./kit/multitap.svelte";
  import { ago, host } from "./kit/pages";
  import { fav } from "../distinct/kit";
  import PageView from "./kit/PageView.svelte";
  import SoftMenu from "./kit/SoftMenu.svelte";
  import PhoneDialog from "./kit/PhoneDialog.svelte";
  import TextField from "./kit/TextField.svelte";

  let { sim }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = "newtab";

  type Site = { url: string; title: string };
  type Sec = "search" | "top" | "history";
  type View = "windows" | "share" | "sms" | "settings" | "keys";
  const SECS: Sec[] = ["search", "top", "history"];
  let sec = $state<Sec>("search");
  let view = $state<View | null>(null);
  let sel = $state(0);
  let q = $state("");
  let sug = $state(-1);
  let field = $state<HTMLInputElement>();
  let edit = $state.raw<HTMLInputElement | null>(null);
  let tap = $state.raw<MultiTap>(new MultiTap(false, true));
  let note = $state("");
  let vol = $state(-1);
  let arrow = $state(true);
  let z = $state(1);
  let W = $state(240);
  let H = $state(264);
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  // svelte-ignore state_referenced_locally
  let apps = $state<Site[]>(sim.getState<Site[]>("apps", []));
  interface Sms { to: string; text: string; me: boolean }
  // svelte-ignore state_referenced_locally
  let sms = $state<Sms[]>(sim.getState<Sms[]>("sms", []));
  let pal = $state("");
  const nav = new LinkNav();
  nav.native = true;
  const ptr = new Pointer(nav);
  const menu = new MenuCtl();
  const home = $derived(sim.page?.kind === "newtab" || !sim.page);
  const busy = $derived(!!sim.tab?.busy);
  let noteId: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { note = s; clearTimeout(noteId); noteId = setTimeout(() => (note = ""), 1900); }

  // ---------- page, arrow, zoom ----------
  const ZOOMS = [0.5, 0.75, 1, 1.25, 1.5, 2, 3];
  $effect(() => { ptr.w = W / z; ptr.h = H / z; });
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => { nav.reset(); edit = null; view = null; q = ""; sug = -1; tap = new MultiTap(false, true); if (p.kind !== "newtab") { ptr.reset(W / 2 / z, 46 / z); say(host(sim.displayUrl(true))); } else sel = 0; });
  });
  async function zoom(d: 1 | -1) {
    const i = ZOOMS.indexOf(z) + d, v = nav.vp;
    if (!v || !ZOOMS[i]) { say(`${Math.round(z * 100)}%`); return; }
    const sx = ptr.x * z, sy = ptr.y * z, dx = (v.scrollLeft + ptr.x) / v.scrollWidth, dy = (v.scrollTop + ptr.y) / v.scrollHeight;
    z = ZOOMS[i];
    await tick();
    ptr.x = sx / z; ptr.y = sy / z;
    v.scrollLeft = dx * v.scrollWidth - ptr.x;
    v.scrollTop = dy * v.scrollHeight - ptr.y;
    nav.set(arrow ? ptr.under() : null, false);
    say(`${Math.round(z * 100)}%`);
  }
  function setArrow(on: boolean) { arrow = on; nav.set(on ? ptr.under() : null, false); say(on ? t("Курсор", "Cursor") : t("Прокрутка", "Scrolling")); }
  nav.onEdit = (el) => { edit = el; tap = new MultiTap(sim.lang === "ru"); el.addEventListener("blur", () => { tap.commit(); if (edit === el) edit = null; }, { once: true }); };
  const link = () => nav.cur?.closest("a")?.getAttribute("href") ?? "";

  // ---------- lists ----------
  interface Row { title: string; sub?: string; url?: string; icon?: string; pin?: boolean; on?: boolean; v?: string; act: () => void }
  const open = (u: string) => { view = null; edit = null; sim.go(u); };
  const sugs = $derived.by<Site[]>(() => {
    const s = q.trim().toLowerCase(), out: Site[] = [];
    for (const x of [...sim.bookmarks, ...[...sim.visits].reverse()]) if (s && !out.some((o) => o.url === x.url) && (x.url.includes(s) || x.title.toLowerCase().includes(s))) out.push({ url: x.url, title: x.title });
    return out.slice(0, 5);
  });
  const rows = $derived.by<Row[]>(() => {
    const site = (x: Site, sub = host(x.url)): Row => ({ title: x.title, sub, url: x.url, act: () => open(x.url) });
    if (view === "windows") return sim.tabs.map((x, i) => { const u = x.h[x.i] ?? ""; return { title: u === "newtab" ? t("Начало", "Browser home") : x.title || host(u), sub: u === "newtab" ? "" : host(u), url: u, on: i === sim.ti, act: () => { view = null; seen = sim.tabs[i].page; sim.switchTab(i); } }; });
    if (view === "share") return PALS.map((p) => ({ title: t(p[0], p[1]), sub: p[2], icon: "user", act: () => send(t(p[0], p[1])) }));
    if (view === "settings") return [
      { title: t("Показывать картинки", "Show images"), v: sim.caps.img === 1 ? t("Вкл.", "On") : t("Выкл.", "Off"), icon: "image", act: () => { const p = home; sim.setCap("img", sim.caps.img !== 1); if (p) view = "settings"; } },
      { title: t("Курсор на страницах", "Cursor on pages"), v: arrow ? t("Вкл.", "On") : t("Выкл.", "Off"), icon: "cursor", act: () => { arrow = !arrow; if (!arrow) nav.set(null); } },
      { title: t("Масштаб", "Zoom"), v: `${Math.round(z * 100)}%`, icon: "magnifying-glass-plus", act: () => { z = ZOOMS[(ZOOMS.indexOf(z) + 1) % ZOOMS.length]; } },
      { title: t("Очистить историю", "Clear browsing history"), v: String(sim.visits.length), icon: "trash", act: () => wipe() },
      { title: t("Вернуть лучшие сайты", "Restore top sites"), v: String(sim.bookmarks.length), icon: "arrow-counter-clockwise", act: () => { for (const x of START) if (!sim.isBookmarked(x[0])) sim.toggleBookmark(x[0], t(x[1], x[2])); say(t("Список восстановлен", "List restored")); } },
    ];
    if (view === "keys") return [
      { title: t("Мельче", "Zoom out"), v: "1", act: () => { view = null; void zoom(-1); } }, { title: t("Курсор или прокрутка", "Cursor or scrolling"), v: "2", act: () => { view = null; setArrow(!arrow); } }, { title: t("Крупнее", "Zoom in"), v: "3", act: () => { view = null; void zoom(1); } },
      { title: t("В начало страницы", "Top of the page"), v: "5", act: () => { view = null; nav.top(); } }, { title: t("В конец страницы", "End of the page"), v: "8", act: () => { view = null; nav.bottom(); } },
    ];
    if (sec === "top") return [...sim.bookmarks.map((x) => ({ ...site(x), pin: true })), ...[...sim.visits].reverse().filter((v) => !sim.isBookmarked(v.url)).slice(0, 5).map((v) => site(v))];
    return [...sim.visits].reverse().map((v) => site(v, `${host(v.url)}, ${ago(sim, v.at)}`));
  });
  const START: [string, string, string][] = [["home.ice/", "Льдина", "The Floe"], ["wiki.ice/", "Энциклопедия", "Encyclopedia"], ["news.ice/", "Ледовые ведомости", "The Ice Gazette"], ["test.ice/", "Тест рендеринга", "Rendering test"]];
  const PALS: [string, string, string][] = [["Пингвин", "Penguin", "19-97"], ["Морж", "Walrus", "07-07"], ["Тюлень", "Seal", "28-02"]];
  const list = $derived(view && view !== "sms" ? true : home && sec !== "search");
  const row = $derived<Row | undefined>(list ? rows[sel] : undefined);
  $effect(() => { const n = rows.length; if (untrack(() => sel) >= n) sel = Math.max(0, n - 1); });
  function show(v: View) { (document.activeElement as HTMLElement | null)?.blur?.(); sel = v === "windows" ? sim.ti : 0; view = v; }
  function section(d: 1 | -1) { sec = SECS[(SECS.indexOf(sec) + d + 3) % 3]; sel = 0; sug = -1; }
  function go(v = sug >= 0 && sugs[sug] ? sugs[sug].url : q) { tap.commit(); if (v.trim()) open(v); }
  function wipe() { sim.confirm(t("Удалить всю историю?", "Delete all browsing history?"), () => { sim.visits = []; say(t("История удалена", "History cleared")); }, { title: t("История", "History") }); }

  // ---------- pins, sharing ----------
  function pinTop(u = sim.url, title = sim.tab.title) { const on = sim.isBookmarked(u); sim.toggleBookmark(u, title); say(on ? t("Убрано из лучших сайтов", "Removed from Top sites") : t("Добавлено в лучшие сайты", "Pinned to Top sites")); }
  const inApps = (u: string) => apps.some((x) => x.url === u);
  function pinApps(u = sim.url, title = sim.tab.title) {
    const now = sim.getState<Site[]>("apps", []), on = now.some((x) => x.url === u);
    apps = on ? now.filter((x) => x.url !== u) : [...now, { url: u, title: title.split(":")[0] }];
    sim.setState("apps", $state.snapshot(apps));
    say(on ? t("Убрано из меню приложений", "Removed from the apps menu") : t("Значок в меню приложений", "Added to the apps menu"));
  }
  function send(to: string) {
    pal = to;
    sms = [...sms, { to, text: `${sim.tab.title} http://${sim.url}`, me: true }].slice(-20);
    sim.setState("sms", $state.snapshot(sms));
    view = "sms";
    sim.later(() => { sms = [...sms, { to, text: t("Открыл на своём телефоне. Спасибо!", "Opened it on my phone. Thanks!"), me: false }]; sim.setState("sms", $state.snapshot(sms)); sim.sound("beep"); }, 1500);
  }
  const key = (k: string) => sim.onKey?.(new KeyboardEvent("keydown", { key: k }), false);
  const minimise = () => key("EndCall");
  function volume() { vol = sim.getState("vol", prefs.sound ? 6 : 0); }
  function setVol(v: number) { vol = Math.max(0, Math.min(10, v)); sim.setState("vol", vol); if (prefs.sound !== vol > 0) prefs.setSound(vol > 0); sim.sound("click"); }

  // ---------- Options ----------
  const common = $derived<Item[]>([
    { label: t(`Окна (${sim.tabs.length})`, `Windows (${sim.tabs.length})`), act: () => show("windows") },
    { label: t("Настройки", "Settings"), act: () => show("settings") },
    { label: t("Свернуть браузер", "Minimize browser"), act: minimise },
    { label: t("Закрыть браузер", "Exit"), act: () => sim.exit() },
  ]);
  const options = $derived.by<Item[]>(() => {
    if (view === "windows") return [{ label: t("Открыть", "Open"), act: () => row?.act() }, { label: t("Новое окно", "New window"), act: () => { view = null; sec = "search"; sim.newTab("newtab"); } }, { label: t("Закрыть окно", "Close window"), act: () => shut(sel) }, ...(sim.tabs.length > 1 ? [{ label: t("Закрыть остальные", "Close the others"), act: () => { for (let i = sim.tabs.length - 1; i >= 0; i--) if (i !== sel) sim.closeTab(i); sel = 0; } }] : [])];
    if (home) return [
      ...(row?.url ? [{ label: t("Открыть", "Open"), act: () => row!.act() }, { label: t("Открыть в новом окне", "Open in new window"), act: () => { const u = row!.url!; view = null; sim.newTab(u); } },
        { label: sim.isBookmarked(row.url) ? t("Убрать из лучших сайтов", "Unpin from Top sites") : t("В лучшие сайты", "Pin to Top sites"), act: () => pinTop(row!.url, row!.title) },
        { label: inApps(row.url) ? t("Убрать из меню приложений", "Unpin from Apps menu") : t("В меню приложений", "Pin to Apps menu"), act: () => pinApps(row!.url, row!.title) }] : []),
      ...(sec === "history" && rows.length ? [{ label: t("Удалить запись", "Delete entry"), act: () => { const u = row!.url; sim.visits = sim.visits.filter((v) => v.url !== u); } }, { label: t("Очистить историю", "Clear history"), act: wipe }] : []),
      ...(sim.canBack ? [{ label: t("Вернуться на страницу", "Back to the page"), act: () => sim.back() }] : []), ...common];
    return [
      ...(link() ? [{ label: t("Ссылка в новом окне", "Link in new window"), act: () => sim.newTab(link()) }] : []),
      busy ? { label: t("Остановить", "Stop"), act: () => sim.stop() } : { label: t("Обновить", "Refresh"), act: () => sim.reload() },
      ...(sim.canFwd ? [{ label: t("Вперёд", "Forward"), act: () => sim.fwd() }] : []),
      { label: t("К лучшим сайтам", "Go to Top sites"), act: () => { sec = "top"; sim.home(); } },
      { label: sim.isBookmarked() ? t("Убрать из лучших сайтов", "Unpin from Top sites") : t("В лучшие сайты", "Pin to Top sites"), act: () => pinTop() },
      { label: inApps(sim.url) ? t("Убрать из меню приложений", "Unpin from Apps menu") : t("В меню приложений", "Pin to Apps menu"), act: () => pinApps() },
      { label: t("Поделиться", "Share"), act: () => show("share") },
      { label: arrow ? t("Режим прокрутки", "Scrolling mode") : t("Режим курсора", "Cursor mode"), value: "2", act: () => setArrow(!arrow) },
      { label: t("Крупнее", "Zoom in"), value: "3", disabled: z === 3, act: () => zoom(1) }, { label: t("Мельче", "Zoom out"), value: "1", disabled: z === 0.5, act: () => zoom(-1) },
      { label: t("Громкость", "Volume"), act: volume }, { label: t("Клавиши", "Keypad shortcuts"), act: () => show("keys") }, ...common];
  });
  function shut(i: number) { if (sim.tabs.length === 1) { view = null; sec = "search"; sim.go("newtab"); } else { sim.closeTab(i); seen = sim.page; } }

  // ---------- soft keys ----------
  const soft = $derived<[string, string, string]>(
    menu.open ? ["", t("ВЫБРАТЬ", "SELECT"), t("Отмена", "Cancel")]
    : vol >= 0 ? ["", "OK", ""]
    : edit ? [tap.mode, t("ВВОД", "ENTER"), t("Готово", "Done")]
    : view === "sms" ? ["", "OK", ""]
    : view === "settings" || view === "keys" ? ["", t("ВЫБРАТЬ", "SELECT"), t("Назад", "Back")]
    : view === "share" ? [t("Отмена", "Cancel"), t("ОТПРАВИТЬ", "SEND"), ""]
    : view === "windows" ? [t("Новое", "New"), t("ОТКРЫТЬ", "OPEN"), t("Опции", "Options")]
    : busy ? [t("Стоп", "Stop"), "", t("Опции", "Options")]
    : home ? [sec === "search" ? tap.mode : "", sec === "search" ? (q.trim() || sug >= 0 ? t("НАЙТИ", "GO") : "") : rows.length ? t("ОТКРЫТЬ", "OPEN") : "", t("Опции", "Options")]
    : [t("Поиск", "Search"), arrow && nav.cur ? (nav.cur.matches("input:not([type=submit])") ? t("ПРАВИТЬ", "EDIT") : t("НАЖАТЬ", "CLICK")) : "", t("Опции", "Options")]);
  function left() {
    if (menu.open || vol >= 0) return;
    if (edit) tap.next();
    else if (view === "share") view = null;
    else if (view === "windows") { view = null; sec = "search"; sim.newTab("newtab"); }
    else if (view) return;
    else if (busy) sim.stop();
    else if (home) { if (sec === "search") tap.next(); }
    else { sec = "search"; sim.home(); }
  }
  function mid() {
    if (menu.open) return menu.pick();
    if (vol >= 0) { vol = -1; return; }
    if (edit) { const e = edit; tap.commit(e); e.blur(); nav.submit(e); return; }
    if (view === "sms") { view = null; return; }
    if (view || (home && sec !== "search")) { row?.act(); return; }
    if (home) return go();
    if (arrow) nav.click();
  }
  function right() {
    if (menu.open) return menu.back();
    if (vol >= 0) { vol = -1; return; }
    if (edit) return edit.blur();
    if (view === "settings" || view === "keys") { view = null; return; }
    if (view === "share" || view === "sms") return;
    menu.show(options, t("Опции", "Options"));
  }
  function backKey() {
    if (menu.open) menu.back(); else if (vol >= 0) vol = -1; else if (view) view = null;
    else if (sim.canBack) sim.back(); else if (!home) { sec = "search"; sim.home(); } else minimise();
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    if (sim.dialog) return dlg?.key(k, typing) ?? false;
    if (k === "SoftLeft") { left(); return true; }
    if (k === "SoftRight") { right(); return true; }
    if (k === "Escape") { if (menu.open || vol >= 0 || view) { backKey(); return true; } if (edit) { edit.blur(); return true; } return false; }
    if (menu.open) return menu.key(k);
    if (vol >= 0) { if (k === "ArrowUp" || k === "ArrowRight") setVol(vol + 1); else if (k === "ArrowDown" || k === "ArrowLeft") setVol(vol - 1); else if (k === "Enter" || k === "Backspace") vol = -1; else return false; return true; }
    if (edit) {
      if (typing && k !== "Enter" && !/^Arrow(Up|Down)$/.test(k)) return false;
      if (k === "Enter") mid(); else if (k === "ArrowUp" || k === "ArrowDown") { edit.blur(); ptr.move(k); } else if (k === "Backspace" && !edit.value) edit.blur(); else return tap.key(edit, k);
      return true;
    }
    if (view === "sms") { if (k === "Enter" || k === "Backspace" || k === "GoBack") { view = null; return true; } return false; }
    if (!view && home && sec === "search") {
      if (k === "ArrowDown" || k === "ArrowUp") { if (sugs.length) sug = Math.max(-1, Math.min(sugs.length - 1, sug + (k === "ArrowDown" ? 1 : -1))); else if (k === "ArrowDown") section(1); return true; }
      if (k === "Enter") { if (q.trim() || sug >= 0) go(); return true; }
      if ((k === "ArrowLeft" || k === "ArrowRight") && !q) { section(k === "ArrowRight" ? 1 : -1); return true; }
      if ((k === "Backspace" || k === "GoBack") && !q) { backKey(); return true; }
      if (typing) { sug = -1; return false; }
      sug = -1;
      return !!field && tap.key(field, k);
    }
    if (typing) return false;
    if (k === "Backspace" || k === "GoBack") { backKey(); return true; }
    if (list) {
      const n = rows.length;
      if (k === "ArrowDown") { if (n) sel = (sel + 1) % n; } else if (k === "ArrowUp") { if (n) sel = (sel + n - 1) % n; }
      else if (k === "Enter") row?.act();
      else if (!view && (k === "ArrowLeft" || k === "ArrowRight")) section(k === "ArrowRight" ? 1 : -1);
      else if (!view && /^[0-9*#]$/.test(k)) { sec = "search"; void tick().then(() => field && tap.key(field, k)); }
      else return false;
      return true;
    }
    const v = nav.vp;
    if (/^Arrow/.test(k)) {
      if (arrow) ptr.move(k, e.repeat);
      else if (v) { if (k === "ArrowDown") v.scrollTop += 64 / z; else if (k === "ArrowUp") v.scrollTop -= 64 / z; else v.scrollLeft += (k === "ArrowRight" ? 50 : -50) / z; }
    } else if (k === "Enter") mid();
    else if (k === "1") void zoom(-1); else if (k === "3") void zoom(1); else if (k === "2") setArrow(!arrow);
    else if (k === "5") { nav.top(); ptr.move("ArrowUp", true); } else if (k === "8") { nav.bottom(); ptr.move("ArrowDown", true); }
    else return false;
    return true;
  };
  function press(e: PointerEvent) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); ptr.put((e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); if (arrow) nav.set(ptr.under(), false); }
</script>

{#snippet rowsView()}
  <div class="rows" data-scroll>
    {#each rows as r, i (i + r.title + (r.url ?? ""))}
      {@const f = r.url ? fav(r.url, sim.lang) : null}
      <button type="button" tabindex="-1" class:sel={i === sel} onclick={() => { sel = i; r.act(); }} {@attach reveal(i === sel)}>
        {#if r.url}<span class="fv" style:background={f?.color ?? "#6b6b75"}>{f?.letter ?? (r.url === "newtab" ? "+" : "W")}</span>{:else if r.icon}<span class="ri"><Icon name={r.icon} size="22px" /></span>{/if}
        <span class="rt"><b>{r.title}</b>{#if r.sub}<small>{r.sub}</small>{/if}</span>
        {#if r.pin}<i><Icon name="push-pin" size="15px" /></i>{/if}{#if r.on}<i><Icon name="check" size="16px" /></i>{/if}{#if r.v}<em>{r.v}</em>{/if}
      </button>
    {:else}<p>{sec === "history" ? t("Здесь появятся открытые страницы", "Pages you open will be listed here") : t("Список пуст", "The list is empty")}</p>{/each}
  </div>
{/snippet}

<div class="op kai">
  <div class="main">
    {#if !home}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="pg op-narrow" bind:clientWidth={W} bind:clientHeight={H} onpointerdown={press}>
        <PageView {sim} {nav} ua="modern" mode="wide" wide={Math.round(W / Math.min(1, z))} scale={z} />
        {#if arrow && !edit}<span class="arw" style:transform="translate({ptr.x * z}px, {ptr.y * z}px)" aria-hidden="true">{#if nav.cur}<svg viewBox="0 0 16 20" width="20" height="25"><path d="M5 1.500v9L3 9c-1-.800-2.200.200-1.500 1.500L5 17.500c.500 1 1 1.500 2.200 1.500h4c2 0 3.300-1.300 3.300-3.300V9c0-1.800-2.300-1.800-2.300-.300 0-1.700-2.400-1.900-2.400-.300 0-1.600-2.300-1.800-2.300-.200V1.500C7.500-.200 5-.200 5 1.500z" fill="#fff" stroke="#202020" /></svg>{:else}<svg viewBox="0 0 14 20" width="16" height="23"><path d="M1 1v15l4-3.500 2.500 6 2.500-1-2.500-5.800H13z" fill="#fff" stroke="#202020" stroke-width="1.300" stroke-linejoin="round" /></svg>{/if}</span>{/if}
      </div>
    {:else}
      <div class="hm">
        <div class="secs" role="tablist">{#each SECS as s (s)}<button type="button" role="tab" tabindex="-1" aria-selected={s === sec} class:on={s === sec} onclick={() => { sec = s; sel = 0; }}>{{ search: t("Поиск", "Search"), top: t("Сайты", "Top sites"), history: t("История", "History") }[s]}</button>{/each}</div>
        {#if sec === "search"}
          <div class="srch" data-scroll>
            <div class="fld"><Icon name="magnifying-glass" size="17px" /><TextField bind:value={q} bind:el={field} {tap} auto={!view} label={t("Поиск или адрес", "Search or enter address")} placeholder={t("Поиск или адрес", "Search or address")} /></div>
            {#each sugs as s, i (s.url)}<button type="button" tabindex="-1" class="sg" class:sel={i === sug} onclick={() => open(s.url)} {@attach reveal(i === sug)}><b>{host(s.url)}</b><small>{s.title}</small></button>
            {:else}<div class="tips"><p>{t("Наберите слова или адрес на клавиатуре телефона.", "Type words or an address on the keypad.")}</p><p>{t("Клавиша # меняет буквы на цифры, * даёт знаки.", "The # key switches letters and digits, * gives symbols.")}</p><p>{t("Стрелки влево и вправо листают разделы.", "Left and right turn the sections.")}</p></div>{/each}
          </div>
        {:else}{@render rowsView()}{/if}
      </div>
    {/if}
    {#if busy}<div class="bar"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></div>{/if}

    {#if view}
      <div class="vw"><h4>{{ windows: t("Окна", "Windows"), share: t("Кому отправить", "Send to"), sms: pal, settings: t("Настройки", "Settings"), keys: t("Клавиши", "Keypad shortcuts") }[view]}</h4>
        {#if view === "sms"}<div class="sms" data-scroll>{#each sms.filter((m) => m.to === pal).slice(-4) as m, i (i + m.text)}<p class:me={m.me}>{m.text}</p>{/each}</div>{:else}{@render rowsView()}{/if}</div>
    {/if}
    {#if vol >= 0}<div class="vol" role="status"><Icon name={vol ? "speaker-high" : "speaker-slash"} size="24px" /><span>{#each { length: 10 } as _, i (i)}<button type="button" tabindex="-1" class:on={i < vol} onclick={() => setVol(i + 1 === vol ? 0 : i + 1)} aria-label="{t('Громкость', 'Volume')} {i + 1}"></button>{/each}</span></div>{/if}
    {#if note}<div class="note" role="status">{note}</div>{/if}
    {#if menu.open}<div class="veil" aria-hidden="true"></div><h5 class="mt" style:bottom="{Math.min(209, menu.top!.items.length * 38)}px">{menu.top!.title}</h5><SoftMenu {menu} class="k-menu" />{/if}
  </div>
  <div class="soft"><button type="button" tabindex="-1" disabled={!soft[0]} onclick={left}>{soft[0]}</button><button type="button" tabindex="-1" class="c" disabled={!soft[1]} onclick={mid}>{soft[1]}</button><button type="button" tabindex="-1" disabled={!soft[2]} onclick={right}>{soft[2]}</button></div>
  <PhoneDialog bind:this={dlg} {sim} class="k-dlg" />
</div>

<style>
  .kai { display: flex; flex-direction: column; background: #fff; color: #202020; font: 14px/1.25 var(--op-open); --k: #6f3cff; --opf: 2px solid #6f3cff; --opf-off: 1px; --opf-bg: rgba(111, 60, 255, .13); --opf-r: 2px;
    --d-s-bg: #f2f2f2; --d-s-ink: #202020; --d-s-h: 30px; --d-t-bg: #dcdce0; --d-t-ink: #202020; --d-border: 0; --d-ic: #6f3cff; }
  .main { position: relative; flex: 1; min-height: 0; overflow: hidden; } .pg { position: absolute; inset: 0; --ff: var(--op-open); --fs: 14px; } .pg :global(.pv-in) { container-type: normal; } .pg :global(.pr) { color-scheme: light; } .pg :global(.vp) { scrollbar-width: none; }
  .arw { position: absolute; left: -2px; top: -2px; z-index: 4; pointer-events: none; line-height: 0; filter: drop-shadow(1px 2px 1px rgba(0, 0, 0, .45)); }
  .bar { position: absolute; left: 0; right: 0; top: 0; z-index: 12; height: 3px; background: rgba(111, 60, 255, .2); } .bar i { display: block; height: 100%; background: var(--k); }
  .hm, .vw { position: absolute; inset: 0; display: flex; flex-direction: column; background: #fff; } .vw { z-index: 8; } .vw h4 { flex: none; margin: 0; height: 28px; font: 600 15px/28px var(--op-open); text-align: center; background: #320374; color: #fff; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 8px; }
  .secs { flex: none; display: grid; grid-template-columns: repeat(3, 1fr); height: 32px; background: #f2f2f2; } .secs button { border: 0; border-bottom: 3px solid transparent; padding: 0; background: transparent; font-size: 14px; color: #6b6b75; white-space: nowrap; } .secs .on { color: #320374; font-weight: 700; border-color: var(--k); }
  .rows, .srch { position: relative; flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; } .rows p { margin: 0; padding: 26px 16px; text-align: center; color: #6b6b75; }
  .rows button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 50px; padding: 4px 9px; border: 0; border-bottom: 1px solid #e6e6ea; background: #fff; text-align: left; } .rt { flex: 1; min-width: 0; display: grid; } .rt b, .rt small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rt b { font-weight: 400; font-size: 16px; } .rt small { font-size: 12.5px; color: #6b6b75; } .rows i, .rows em { flex: none; font-style: normal; color: #6b6b75; display: grid; } .rows em { font-size: 14px; font-weight: 600; } .ri { color: #320374; display: grid; }
  .fv { flex: none; display: grid; place-items: center; width: 30px; height: 30px; border-radius: 8px; color: #fff; font-weight: 700; font-size: 15px; }
  .rows .sel, .sg.sel { background: var(--k); color: #fff; } .rows .sel :is(small, i, em, .ri), .sg.sel small { color: inherit; }
  .fld { display: flex; align-items: center; gap: 7px; height: 40px; margin: 10px 10px 8px; padding: 0 10px; border: 2px solid var(--k); border-radius: 4px; background: #fff; color: #202020; font-size: 16px; } .fld :global(input::placeholder) { color: #80808a; }
  .sg { display: grid; width: 100%; min-height: 44px; padding: 4px 12px; border: 0; border-top: 1px solid #e6e6ea; background: #fff; text-align: left; } .sg b { font-weight: 400; font-size: 15px; } .sg small { font-size: 12.5px; color: #6b6b75; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .tips { padding: 2px 14px; color: #6b6b75; font-size: 13.5px; } .tips p { margin: 0 0 9px; }
  .sms { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; display: flex; flex-direction: column; justify-content: flex-end; gap: 7px; padding: 9px; background: #f2f2f2; } .sms p { margin: 0; max-width: 84%; padding: 6px 9px; border-radius: 10px; background: #fff; overflow-wrap: anywhere; } .sms .me { align-self: flex-end; background: #dcd0ff; }
  .vol { position: absolute; left: 10px; right: 10px; top: 10px; z-index: 22; display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 6px; background: rgba(20, 16, 32, .92); color: #fff; } .vol span { flex: 1; display: flex; gap: 3px; } .vol button { flex: 1; height: 20px; padding: 0; border: 0; background: rgba(255, 255, 255, .25); } .vol .on { background: #a98bff; }
  .note { position: absolute; left: 0; right: 0; top: 0; z-index: 14; padding: 6px 10px; background: rgba(20, 16, 32, .9); color: #fff; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; animation: nt .18s; } @keyframes nt { from { transform: translateY(-100%); } }
  .veil { position: absolute; inset: 0; z-index: 18; background: rgba(0, 0, 0, .5); } .main :global(.k-menu) { left: 0; right: 0; bottom: 0; max-height: 209px; --m-border: 0; --m-row: 38px; --m-pad: 2px 10px; --m-sel: #6f3cff; --m-font: 16px/1.2 var(--op-open); }
  .mt { position: absolute; left: 0; right: 0; z-index: 20; height: 28px; margin: 0; font: 600 14px/28px var(--op-open); text-align: center; background: #dcdce0; box-shadow: 0 -4px 14px rgba(0, 0, 0, .25); }
  .soft { flex: none; position: relative; z-index: 25; display: grid; grid-template-columns: 1fr 1fr 1fr; height: 30px; background: #f2f2f2; border-top: 1px solid #d8d8dc; } .soft button { border: 0; padding: 0 7px; background: transparent; text-align: left; white-space: nowrap; overflow: hidden; font-size: 13px; font-weight: 600; } .soft button:last-child { text-align: right; } .soft .c { padding: 0; text-align: center; font-weight: 700; } .soft button:disabled { color: inherit; }
</style>
