<!--
  Skyfire 2.0 for Android (2010) on a phone with a Menu key. The page opens in the phone's own WebKit;
  only Flash video goes to the cloud. Top: the address field with the page title and a reload button.
  The Menu key brings the toolbar (Back, Bookmarks, Windows, user agent, More) and the SkyBar at the
  bottom: Video finds the Flash videos of the page (tv.ice) and the cloud converts them to H.264 for a
  full-screen player, Explore finds related videos, pages and buzz, Share sends or saves the page.
  A page with Flash video raises the SkyBar by itself. Up to eight windows in a carousel.
  Layout from PCMag's screenshots of the 2.0 beta and wapreview's description (research/mobile.json).
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { TV, tvThumb, tvLen } from "$lib/web/web.js";
  import "./kit/old.css";
  import { LinkNav } from "./kit/nav.svelte";
  import { host, peek, ago } from "./kit/pages";
  import PageView from "./kit/PageView.svelte";
  import PageThumb from "./kit/PageThumb.svelte";
  import PhoneDialog from "./kit/PhoneDialog.svelte";
  import Player from "./skyfire/Player.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  sim.start = sim.homeUrl = sim.getState("home", "newtab");

  type UA = "android" | "iphone" | "desktop";
  type View = "page" | "edit" | "windows" | "marks" | "settings" | "explore";
  interface Opts { q: number; wipe: boolean; awake: boolean; text: number; tour: boolean }
  interface Saved { url: string; title: string; html: string; at: number }
  const DEF: Opts = { q: 1, wipe: false, awake: true, text: 2, tour: false };
  // svelte-ignore state_referenced_locally
  let opts = $state<Opts>({ ...DEF, ...sim.getState<Partial<Opts>>("opts", {}) });
  // svelte-ignore state_referenced_locally
  let ua = $state<UA>(sim.getState<UA>("ua", "android"));
  // svelte-ignore state_referenced_locally
  let saved = $state<Saved[]>(sim.getState<Saved[]>("saved", []));
  // svelte-ignore state_referenced_locally
  let watched = $state<{ n: number; s: number }>(sim.getState("watched", { n: 0, s: 0 }));
  $effect(() => sim.setState("opts", $state.snapshot(opts)));
  $effect(() => sim.setState("ua", ua));
  $effect(() => sim.setState("saved", $state.snapshot(saved)));
  $effect(() => sim.setState("watched", $state.snapshot(watched)));

  const nav = new LinkNav();
  nav.native = true;
  let root: HTMLDivElement;
  let pv = $state<ReturnType<typeof PageView>>();
  let dlg = $state<ReturnType<typeof PhoneDialog>>();
  let view = $state<View>("page");
  let menu = $state(false);
  let bar = $state(false);
  let bubble = $state<"video" | "explore" | "share" | null>(null);
  let pop = $state<"ua" | "more" | null>(null);
  let mode = $state<"fit" | "wide" | "over">("fit");
  let play = $state<{ id: string; title: string; len: number } | null>(null);
  let toast = $state("");
  let finding = $state(false);
  let info = $state(false);
  let tour = $state(-1);
  let zoomUi = $state(false);
  let picked = $state(0);
  let shareTo = $state<"msg" | null>(null);
  let choice = $state<"q" | "text" | null>(null);
  let toastId: ReturnType<typeof setTimeout> | undefined, zoomId: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { toast = s; clearTimeout(toastId); toastId = setTimeout(() => (toast = ""), 2400); }
  const keyboard = (on: boolean) => root?.dispatchEvent(new CustomEvent("simkeyboard", { bubbles: true, detail: on }));
  const busy = $derived(!!sim.tab?.busy);
  const ntp = $derived(sim.url === "newtab");
  const TEXT = [0.8, 0.9, 1, 1.15, 1.3];
  // svelte-ignore state_referenced_locally
  if (!opts.tour) tour = 0;

  // ---------- Flash videos of the page ----------
  const vids = $derived.by(() => {
    const html = sim.page?.html ?? "", out: typeof TV = [];
    for (const m of html.matchAll(/data-swf="([a-z0-9]+)"/g)) { const v = TV.find((x) => x.id === m[1]); if (v && !out.includes(v)) out.push(v); }
    return out;
  });
  const vt = (v: (typeof TV)[number]) => t(v.ru, v.en);
  let seen: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === seen) return;
    seen = p;
    untrack(() => {
      nav.reset(); sim.zoom = TEXT[opts.text]; picked = 0;
      mode = ua === "desktop" ? "over" : "fit";
      if (bubble !== "explore" || !menu) bubble = null;
      if (vids.length && ua !== "desktop" && !menu) { bar = true; say(vids.length > 1 ? t(`На странице видео: ${vids.length}. Нажмите «Видео»`, `${vids.length} videos on this page. Tap Video`) : t("На странице есть видео. Нажмите «Видео»", "This page has a video. Tap Video")); }
      else if (!menu) bar = false;
    });
  });
  function watch(v: (typeof TV)[number]) {
    if (ua === "desktop") return;
    bubble = null; menu = false; bar = false;
    play = { id: v.id, title: vt(v), len: v.len };
  }

  // ---------- address ----------
  let q = $state("");
  let goEl = $state<HTMLInputElement>();
  function openEdit() { closeAll(); q = ntp ? "" : sim.displayUrl(false); view = "edit"; keyboard(true); }
  $effect(() => { if (view === "edit" && goEl) { goEl.focus({ preventScroll: true }); goEl.select(); } });
  const hits = $derived.by(() => {
    const s = q.trim().toLowerCase().replace(/^https?:\/\//, "");
    const all = [...sim.bookmarks.map((x) => ({ ...x, m: true })), ...[...sim.visits].reverse().map((x) => ({ url: x.url, title: x.title, m: false }))];
    const out: typeof all = [];
    for (const x of all) if (!out.some((o) => o.url === x.url) && (!s || s === host(sim.url) || (x.url + " " + x.title).toLowerCase().includes(s))) out.push(x);
    return out.slice(0, 6);
  });
  function go(u: string) { view = "page"; keyboard(false); (document.activeElement as HTMLElement | null)?.blur(); if (u.trim()) sim.go(u); }
  function closeAll() { menu = false; bubble = null; pop = null; shareTo = null; }

  // ---------- windows ----------
  let wi = $state(0);
  function openWindows() { closeAll(); wi = sim.ti; view = "windows"; }
  function newWin(u = "newtab") { if (sim.tabs.length >= 8) { say(t("Можно открыть не больше 8 окон", "You can open up to 8 windows")); return; } closeAll(); sim.newTab(u); view = "page"; }
  function shutWin(i: number) { if (sim.tabs.length === 1) { sim.closeTab(0); view = "page"; return; } sim.closeTab(i); wi = Math.min(wi, sim.tabs.length - 1); }
  let sx = 0;

  // ---------- bookmarks, saved pages ----------
  let tabOf = $state<"marks" | "history" | "saved">("marks");
  function openMarks(tab: typeof tabOf = "marks") { closeAll(); tabOf = tab; view = "marks"; }
  function saveOffline() {
    const p = sim.page;
    if (!p || ntp) return;
    saved = [{ url: sim.url, title: p.title, html: p.html, at: Date.now() }, ...saved.filter((s) => s.url !== sim.url)].slice(0, 20);
    bubble = null; menu = false;
    say(t("Страница сохранена для чтения без сети", "Page saved for offline reading"));
  }
  let reading = $state<Saved | null>(null);

  // ---------- explore ----------
  const STOP = new Set("the a an of and or in on to for with by from is at as what how энциклопедия encyclopedia и в на с по для от о как что".split(" "));
  const topics = $derived.by(() => {
    if (ntp || !sim.page) return [] as string[];
    const title = sim.page.title.split(/[:|]/)[0].trim();
    const words = title.split(/\s+/).filter((w) => w.length > 3 && !STOP.has(w.toLowerCase()));
    return [...new Set([title, ...words.slice(0, 2)])].filter(Boolean).slice(0, 3);
  });
  let topic = $state("");
  let etab = $state<"video" | "web" | "buzz">("video");
  function explore(s: string) { closeAll(); topic = s; etab = "video"; view = "explore"; }
  function ownTopic() { sim.prompt(t("Тема", "Topic"), "", (v) => { keyboard(false); if (v.trim()) explore(v.trim()); }, { title: t("Своя тема", "Enter your own") }); keyboard(true); }
  const words = $derived(topic.toLowerCase().split(/\s+/).filter((w) => w.length > 2));
  const exVideos = $derived.by(() => {
    const m = TV.filter((v) => words.some((w) => (v.ru + " " + v.en + " " + v.id).toLowerCase().includes(w)));
    return m.length ? m : [...TV].sort((a, z) => z.views - a.views).slice(0, 3);
  });
  const exWeb = $derived.by(() => {
    if (view !== "explore") return [] as { url: string; title: string }[];
    const html = peek(sim, "search.ice/?q=" + encodeURIComponent(topic)).html;
    return [...html.matchAll(/<li><a href="([^"]+)">([^<]+)<\/a>/g)].slice(0, 8).map((m) => ({ url: m[1], title: m[2].replace(/&amp;/g, "&").replace(/&quot;/g, '"') }));
  });
  const FRIENDS = $derived([t("Морж", "Walrus"), t("Пингвин", "Penguin"), t("Тюлень", "Seal")]);
  const buzz = $derived([
    { who: FRIENDS[0], text: t(`Читаю про «${topic}». Кто знал, что это так интересно?`, `Reading about "${topic}". Who knew it was this interesting?`), url: exWeb[0]?.url ?? "wiki.ice/" },
    { who: FRIENDS[1], text: t(`«${topic}»: посмотрите это видео, я плакал`, `"${topic}": watch this video, I cried`), url: "tv.ice/watch?v=" + (exVideos[0]?.id ?? "penguin") },
    { who: FRIENDS[2], text: t(`А у меня «${topic}» не открывается. У меня Lynx...`, `"${topic}" won't open for me. I'm on Lynx...`), url: "penguin.ice/" },
  ]);

  // ---------- share ----------
  function copy(s: string) { void navigator.clipboard?.writeText(s).catch(() => {}); say(t("Ссылка скопирована", "Link copied")); }
  function mail() { bubble = null; sim.prompt(t("Кому", "To"), "walrus@floe.ice", (v) => { keyboard(false); say(t(`Письмо отправлено: ${v}`, `Email sent to ${v}`)); }, { title: t("Отправить ссылку по почте", "Email the link") }); keyboard(true); }

  // ---------- user agent ----------
  const UAS: [UA, string, string, string][] = [["android", "Android", "Android", "device-mobile"], ["iphone", "iPhone", "iPhone", "device-mobile"], ["desktop", "Компьютер", "Desktop", "desktop"]];
  const UASTR: Record<UA, string> = {
    android: "Mozilla/5.0 (Linux; U; Android 2.1; en-us) AppleWebKit/530.17 (KHTML, like Gecko) Version/4.0 Mobile Safari/530.17",
    iphone: "Mozilla/5.0 (iPhone; U; CPU iPhone OS 3_1_3 like Mac OS X) AppleWebKit/528.18 (KHTML, like Gecko) Version/4.0 Mobile/7E18 Safari/528.16",
    desktop: "Mozilla/5.0 (Windows; U; Windows NT 6.1; en-US) AppleWebKit/533.4 (KHTML, like Gecko) Chrome/5.0.375.70 Safari/533.4",
  };
  function setUa(u: UA) { pop = null; menu = false; ua = u; mode = u === "desktop" ? "over" : "fit"; if (!ntp) sim.reload(); say(t(`Сайты видят браузер как: ${UAS.find((x) => x[0] === u)![1]}`, `Sites now see: ${UAS.find((x) => x[0] === u)![2]}`)); }

  // ---------- more, settings ----------
  const QN = $derived([t("Экономия трафика", "Data saver"), t("Автоматически", "Automatic"), t("Наилучшее", "Best")]);
  const TN = $derived([t("Мельчайший", "Tiny"), t("Мелкий", "Small"), t("Обычный", "Normal"), t("Крупный", "Large"), t("Огромный", "Huge")]);
  function find() { closeAll(); view = "page"; finding = true; sim.findIn(""); if (mode === "over") mode = "fit"; keyboard(true); }
  function leave() { closeAll(); if (opts.wipe) { sim.visits = []; say(t("История стёрта при выходе", "History cleared on exit")); } root.dispatchEvent(new CustomEvent("simhome", { bubbles: true })); }
  function feedback() { pop = null; menu = false; sim.prompt(t("Какое видео не играет?", "Which video does not play?"), sim.displayUrl(false), () => { keyboard(false); say(t("Спасибо! Отчёт отправлен в Skyfire", "Thanks! Report sent to Skyfire")); }, { title: t("Сообщить о проблеме", "Report a problem") }); keyboard(true); }
  const more = $derived([
    { l: t("Вперёд", "Forward"), off: !sim.canFwd, act: () => { pop = null; menu = false; sim.fwd(); } },
    { l: t("Найти на странице", "Find on page"), off: ntp, act: find },
    { l: t("Сохранённые страницы", "Saved pages"), act: () => openMarks("saved") },
    { l: t("О странице", "Page info"), off: ntp, act: () => { closeAll(); info = true; } },
    { l: t("Настройки", "Settings"), act: () => { closeAll(); view = "settings"; } },
    { l: t("Как пользоваться", "How to use Skyfire"), act: () => { closeAll(); tour = 0; } },
    { l: t("Сообщить о проблеме", "Report a problem"), act: feedback },
    { l: t("Выход", "Exit"), act: leave },
  ]);
  function setHome() { sim.prompt(t("Домашняя страница", "Home page"), sim.homeUrl === "newtab" ? "" : sim.homeUrl, (v) => { keyboard(false); const u = v.trim() || "newtab"; sim.homeUrl = u; sim.setState("home", u); say(t("Домашняя страница сохранена", "Home page saved")); }, { title: t("Домашняя страница", "Set home page") }); keyboard(true); }
  const TOUR = $derived([
    [t("Кнопка «Меню»", "The Menu key"), t("Нажмите «Меню» на телефоне (или F10): сверху появятся кнопки браузера, снизу SkyBar.", "Press Menu on the phone (or F10): browser buttons come up at the top, the SkyBar at the bottom.")],
    [t("Видео", "Video"), t("Flash не работает на Android? Не беда: «Видео» отправит ролик в облако Skyfire, там его перекодируют и пришлют обратно.", "No Flash on Android? Never mind: Video sends the clip to the Skyfire cloud, which converts it and streams it back.")],
    [t("Обзор и «Поделиться»", "Explore and Share"), t("«Обзор» найдёт похожие видео и страницы, «Поделиться» отправит ссылку друзьям или сохранит страницу.", "Explore finds related videos and pages, Share sends the link to friends or saves the page.")],
  ]);

  // ---------- keys ----------
  function back(): boolean {
    if (play) { play = null; return true; }
    if (tour >= 0) { tour = -1; opts.tour = true; return true; }
    if (choice) { choice = null; return true; }
    if (info) { info = false; return true; }
    if (reading) { reading = null; return true; }
    if (shareTo) { shareTo = null; return true; }
    if (pop) { pop = null; return true; }
    if (bubble) { bubble = null; return true; }
    if (finding) { finding = false; sim.find = null; keyboard(false); return true; }
    if (view === "edit") { view = "page"; keyboard(false); return true; }
    if (view !== "page") { view = "page"; return true; }
    if (menu) { menu = false; return true; }
    if (bar) { bar = false; return true; }
    if (busy && sim.page) { sim.stop(); return true; }
    if (sim.canBack) { sim.back(); return true; }
    return false;
  }
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    const k = e.key;
    if (sim.dialog) { if (k === "GoBack") { sim.closeDialog(); keyboard(false); return true; } return dlg?.key(k, typing) ?? false; }
    if (k === "GoBack" || (k === "Escape" && !typing)) { if (back()) return true; if (k === "Escape") return false; leave(); return true; }
    if (k === "ContextMenu") { if (play || tour >= 0) return true; pop = null; bubble = null; if (view !== "page") { view = "page"; keyboard(false); } menu = !menu; bar = false; return true; }
    if (k === "Enter" && view === "edit") { go(q); return true; }
    if (k === "Enter" && finding) { sim.findStep(1); return true; }
    if (typing) { if (k === "Enter") { const i = e.target as HTMLInputElement; i.form?.requestSubmit?.(); i.blur(); keyboard(false); return true; } return false; }
    if (view === "windows") { if (k === "ArrowLeft") wi = Math.max(0, wi - 1); else if (k === "ArrowRight") wi = Math.min(sim.tabs.length - 1, wi + 1); else if (k === "Enter") { sim.switchTab(wi); view = "page"; } else return false; return true; }
    if (view !== "page" || play || bubble || pop || tour >= 0) return roll(k);
    if (pv?.key(k)) return true;
    if (/^Arrow/.test(k)) { nav.go(k); return true; }
    if (k === "Enter") { nav.click(); return !!nav.cur; }
    return false;
  };
  nav.onEdit = () => keyboard(true);
  function roll(k: string): boolean {
    const box = root.querySelector(".sf-focus") ?? root;
    const l = [...box.querySelectorAll<HTMLElement>("button:not(:disabled)")].filter((x) => x.getClientRects().length);
    const i = l.indexOf(document.activeElement as HTMLElement);
    if (k === "ArrowDown" || k === "ArrowRight") l[Math.min(l.length - 1, i + 1)]?.focus();
    else if (k === "ArrowUp" || k === "ArrowLeft") l[Math.max(0, i - 1)]?.focus();
    else if (k === "Enter" && i >= 0) l[i].click();
    else return false;
    return true;
  }
  function showZoom() { zoomUi = true; clearTimeout(zoomId); zoomId = setTimeout(() => (zoomUi = false), 3000); }
  function pageTap(e: MouseEvent) {
    showZoom();
    const box = (e.target as Element).closest<HTMLElement>(".tv-swf");
    if (!box) return;
    const i = vids.findIndex((v) => v.id === box.dataset.swf);
    menu = false; bar = true; bubble = "video"; picked = Math.max(0, i);
  }
  const tabUrl = (i: number) => sim.tabs[i]?.h[sim.tabs[i].i] ?? "";
  const titleOf = (i: number) => (tabUrl(i) === "newtab" ? t("Стартовая страница Skyfire", "Skyfire start page") : sim.tabs[i]?.title || t("Загрузка...", "Loading..."));
</script>

{#snippet sky(which: "video" | "explore" | "share", icon: string, label: string)}
  <button type="button" class="sk" class:on={bubble === which} class:ping={which === "video" && vids.length > 0 && bubble !== "video"} aria-expanded={bubble === which} onclick={() => { pop = null; shareTo = null; bubble = bubble === which ? null : which; }}><Icon name={icon} size="22px" /><span>{label}</span>{#if which === "video" && vids.length}<em>{vids.length}</em>{/if}</button>
{/snippet}

<div class="op sf" bind:this={root}>
  <div class="hd">
    <button type="button" class="fld" onclick={openEdit} aria-label="{t('Адрес', 'Address')}: {ntp ? t('Стартовая страница', 'Start page') : sim.displayUrl(false)}">
      {#if busy}<i class="pb" style:width="{Math.round(sim.tab.progress * 100)}%"></i>{/if}
      <span class="fv">{@html mark(b, "sf-mk")}</span><span class="tt">{busy ? sim.displayUrl(false) : ntp ? t("Стартовая страница Skyfire", "Skyfire start page") : sim.tab?.title}</span>{#if ua !== "android"}<em class="ua">{ua === "iphone" ? "iPhone" : t("ПК", "PC")}</em>{/if}
    </button>
    <button type="button" class="rl" onclick={() => (busy ? sim.stop() : sim.reload())} aria-label={busy ? t("Остановить", "Stop") : t("Обновить", "Refresh")}><Icon name={busy ? "x" : "arrow-clockwise"} size="22px" /></button>
  </div>
  {#if menu}
    <div class="tl" role="toolbar" aria-label={t("Панель Skyfire", "Skyfire toolbar")}>
      <button type="button" disabled={!sim.canBack} onclick={() => { menu = false; sim.back(); }} aria-label={t("Назад", "Back")}><Icon name="arrow-left" size="24px" /></button>
      <button type="button" onclick={() => openMarks()} aria-label={t("Закладки", "Bookmarks")}><Icon name="star" size="24px" /></button>
      <button type="button" onclick={openWindows} aria-label="{t('Окна', 'Windows')}: {sim.tabs.length}"><Icon name="cards" size="24px" /><small>{sim.tabs.length}</small></button>
      <button type="button" class:on={pop === "ua"} onclick={() => { bubble = null; pop = pop === "ua" ? null : "ua"; }} aria-label={t("Браузер для сайтов", "User agent")} aria-expanded={pop === "ua"}><Icon name={ua === "desktop" ? "desktop" : "device-mobile"} size="24px" /></button>
      <button type="button" class:on={pop === "more"} onclick={() => { bubble = null; pop = pop === "more" ? null : "more"; }} aria-label={t("Ещё", "More")} aria-expanded={pop === "more"}><Icon name="caret-down" size="24px" /></button>
    </div>
  {/if}

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="pg" onclick={pageTap}>
    {#if ntp}
      <div class="start">
        <form class="ss" onsubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); const v = String(f.get("q") ?? "").trim(); if (v) go(v); }}><input name="q" inputmode="search" autocomplete="off" placeholder={t("Поиск в Ледорубе", "Search Icepick")} aria-label={t("Поиск в Ледорубе", "Search Icepick")} onfocus={() => keyboard(true)} /><button type="submit" aria-label={t("Искать", "Search")}><Icon name="magnifying-glass" size="20px" /></button></form>
        <h3>{t("Популярное видео", "Popular videos")}</h3>
        <div class="vl">{#each [...TV].sort((a, z) => z.views - a.views).slice(0, 4) as v (v.id)}<button type="button" onclick={() => go("tv.ice/watch?v=" + v.id)}><img src={tvThumb(v.id)} alt="" width="64" height="48" /><span><b>{vt(v)}</b><small>{tvLen(v.len)} · {t("Льдина ТВ", "Floe TV")}</small></span></button>{/each}</div>
        <h3>{t("Сайты", "Sites")}</h3>
        <div class="gr">{#each [["home.ice/", "Льдина", "The Floe"], ["wiki.ice/", "Энциклопедия", "Encyclopedia"], ["news.ice/", "Ведомости", "Gazette"], ["tv.ice/", "Льдина ТВ", "Floe TV"], ["penguin.ice/", "Пингвин", "Penguin"], ["test.ice/", "Тест", "Test"]] as s (s[0])}<button type="button" onclick={() => go(s[0])}><i>{t(s[1], s[2]).slice(0, 1)}</i>{t(s[1], s[2])}</button>{/each}</div>
      </div>
    {:else}
      <PageView bind:this={pv} bind:mode {sim} {nav} ua="classic" wide={980} into="wide" pointer={false} class="sf-pv" />
    {/if}
  </div>
  {#if view === "page" && !ntp && zoomUi && !finding && mode !== "over"}
    <div class="zm" class:up={menu || bar}><button type="button" aria-label={t("Мельче", "Zoom out")} disabled={sim.zoom <= 0.6} onclick={() => { sim.setZoom(sim.zoom - 0.15); showZoom(); }}><Icon name="minus" size="20px" /></button><button type="button" aria-label={t("Крупнее", "Zoom in")} disabled={sim.zoom >= 2.2} onclick={() => { sim.setZoom(sim.zoom + 0.15); showZoom(); }}><Icon name="plus" size="20px" /></button></div>
  {/if}
  {#if view === "page" && mode === "over" && !ntp}<div class="tip">{t("Коснитесь места, которое хотите приблизить", "Tap the part you want to zoom in on")}</div>{/if}
  {#if view === "page" && mode === "wide" && ua === "desktop"}<button type="button" class="ov" class:up={menu || bar} onclick={() => void pv?.zoomOut()} aria-label={t("Вся страница", "Page overview")}><Icon name="frame-corners" size="22px" /></button>{/if}

  {#if finding}
    <div class="fnd"><button type="button" aria-label={t("Назад", "Previous")} disabled={!sim.find?.count} onclick={() => sim.findStep(-1)}><Icon name="caret-left" size="18px" /></button>
      <!-- svelte-ignore a11y_autofocus -->
      <span><input autofocus aria-label={t("Найти на странице", "Find on page")} oninput={(e) => sim.findIn(e.currentTarget.value)} /><small>{sim.find?.count ?? 0} {t("совпадений", "matches")}</small></span>
      <button type="button" aria-label={t("Далее", "Next")} disabled={!sim.find?.count} onclick={() => sim.findStep(1)}><Icon name="caret-right" size="18px" /></button><button type="button" aria-label={t("Закрыть поиск", "Close find")} onclick={back}><Icon name="x" size="16px" /></button></div>
  {/if}

  {#if (menu || bar) && view === "page"}
    <div class="sb" role="toolbar" aria-label="SkyBar">
      {@render sky("video", "video-camera", t("Видео", "Video"))}{@render sky("explore", "compass", t("Обзор", "Explore"))}{@render sky("share", "share-network", t("Поделиться", "Share"))}
    </div>
  {/if}

  {#if bubble === "video"}
    <div class="bb v sf-focus" role="dialog" aria-label={t("Видео", "Video")}>
      {#if ua === "desktop"}
        <p>{t("Видео играет только в режимах Android и iPhone.", "Video plays only in the Android and iPhone modes.")}</p><button type="button" class="bt" onclick={() => setUa("android")}>{t("Открыть как Android", "Load as Android")}</button>
      {:else if vids.length}
        {@const v = vids[Math.min(picked, vids.length - 1)]}
        <button type="button" class="big" onclick={() => watch(v)} aria-label="{t('Смотреть', 'Watch')}: {vt(v)}"><img src={tvThumb(v.id)} alt="" /><i><Icon name="play" size="34px" /></i><small>{t("Работает на облаке", "Powered by")} <b>skyfire</b></small></button>
        <p class="vt">{vt(v)} · {tvLen(v.len)}</p>
        {#if vids.length > 1}<div class="more">{#each vids as x, i (x.id)}{#if i !== picked}<button type="button" onclick={() => (picked = i)}><img src={tvThumb(x.id)} alt="" width="40" height="30" />{vt(x)}</button>{/if}{/each}</div>{/if}
      {:else}
        <p>{t("На этой странице нет Flash-видео.", "No Flash video on this page.")}</p><button type="button" class="bt" onclick={() => { bubble = null; go("tv.ice/"); }}>{t("Популярное видео", "Popular videos")}</button>
      {/if}
    </div>
  {:else if bubble === "explore"}
    <div class="bb e sf-focus" role="menu" aria-label={t("Обзор", "Explore")}>
      {#each topics as s (s)}<button type="button" role="menuitem" onclick={() => explore(s)}>{s}</button>{/each}
      <button type="button" role="menuitem" onclick={ownTopic}>[ {t("Своя тема", "Enter your own")} ]</button>
    </div>
  {:else if bubble === "share"}
    <div class="bb s sf-focus" role="menu" aria-label={t("Поделиться", "Share")}>
      {#if shareTo === "msg"}
        {#each FRIENDS as f (f)}<button type="button" role="menuitem" onclick={() => { bubble = null; shareTo = null; say(t(`Ссылка отправлена: ${f}`, `Link sent to ${f}`)); }}><Icon name="user" size="22px" />{f}</button>{/each}
      {:else}
        <button type="button" role="menuitem" disabled={ntp} onclick={() => (shareTo = "msg")}><Icon name="chat-circle-dots" size="22px" />{t("Сообщение", "Messages")}</button>
        <button type="button" role="menuitem" disabled={ntp} onclick={mail}><Icon name="envelope-simple" size="22px" />{t("Почта", "Mail")}</button>
        <button type="button" role="menuitem" disabled={ntp} onclick={() => { bubble = null; copy("http://" + sim.url); }}><Icon name="link" size="22px" />{t("Копировать ссылку", "Copy link")}</button>
        <button type="button" role="menuitem" disabled={ntp} onclick={saveOffline}><Icon name="download-simple" size="22px" />{t("Сохранить без сети", "Save for offline")}</button>
        <button type="button" role="menuitem" disabled={ntp} onclick={() => { bubble = null; const on = sim.isBookmarked(); sim.toggleBookmark(); say(on ? t("Закладка удалена", "Bookmark removed") : t("Добавлено в закладки", "Bookmarked")); }}><Icon name="star" size="22px" />{sim.isBookmarked() ? t("Убрать закладку", "Remove bookmark") : t("В закладки", "Bookmark")}</button>
      {/if}
    </div>
  {/if}

  {#if pop === "ua"}
    <div class="pp sf-focus" role="menu" aria-label={t("Браузер для сайтов", "User agent")}><h4>{t("Показывать сайты как", "Load pages as")}</h4>{#each UAS as u (u[0])}<button type="button" role="menuitemradio" aria-checked={ua === u[0]} onclick={() => setUa(u[0])}><Icon name={u[3]} size="20px" />{t(u[1], u[2])}<i class:on={ua === u[0]}></i></button>{/each}</div>
  {:else if pop === "more"}
    <div class="pp sf-focus" role="menu" aria-label={t("Ещё", "More")}>{#each more as x (x.l)}<button type="button" role="menuitem" disabled={x.off} onclick={x.act}>{x.l}</button>{/each}</div>
  {/if}

  {#if view === "edit"}
    <div class="ed sf-focus">
      <form class="eb" onsubmit={(e) => { e.preventDefault(); go(q); }}><span class="fv">{@html mark(b, "sf-mk")}</span><span class="in"><input bind:this={goEl} bind:value={q} spellcheck="false" autocomplete="off" aria-label={t("Адрес или запрос", "Search or URL")} />{#if q}<button type="button" class="cx" onclick={() => { q = ""; goEl?.focus(); }} aria-label={t("Стереть", "Clear")}><Icon name="x" size="16px" /></button>{/if}</span><button type="submit" class="gb" disabled={!q.trim()}>{t("Перейти", "Go")}</button></form>
      <div class="sg">
        {#if q.trim() && q !== sim.displayUrl(false)}<button type="button" onclick={() => go("search.ice/?q=" + encodeURIComponent(q.trim()))}><Icon name="magnifying-glass" size="22px" /><span><b>{q}</b><small>{t("Искать в Ледорубе", "Search Icepick")}</small></span></button>{/if}
        {#each hits as x (x.url)}<button type="button" onclick={() => go(x.url)}><Icon name={x.m ? "star" : "clock"} size="22px" /><span><b>{x.title}</b><small>http://{host(x.url)}</small></span></button>{/each}
      </div>
    </div>
  {:else if view === "windows"}
    <div class="wn sf-focus" role="dialog" aria-label={t("Окна", "Windows")}>
      <div class="wh"><b>{titleOf(wi)}</b><small>{tabUrl(wi) === "newtab" ? "" : "http://" + host(tabUrl(wi))}</small></div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="cr" onpointerdown={(e) => (sx = e.clientX)} onpointerup={(e) => { const d = e.clientX - sx; if (d < -40) wi = Math.min(sim.tabs.length - 1, wi + 1); else if (d > 40) wi = Math.max(0, wi - 1); }}>
        {#each sim.tabs as x, i (x.id)}
          <div class="cd" class:cur={i === wi} style:transform="translateX({(i - wi) * 78}%) scale({i === wi ? 1 : 0.86})">
            <button type="button" class="ph" tabindex={i === wi ? 0 : -1} onclick={() => { if (i === wi) { sim.switchTab(i); view = "page"; } else wi = i; }} aria-label="{i === wi ? t('Открыть', 'Open') : t('Показать', 'Show')}: {titleOf(i)}">{#if tabUrl(i) === "newtab"}<span class="nt">{@html mark(b, "sf-mk")}</span>{:else}<PageThumb {sim} page={x.page} ua="classic" w={360} scale={0.6} />{/if}</button>
            {#if i === wi}<button type="button" class="wx" onclick={() => shutWin(i)} aria-label="{t('Закрыть окно', 'Close window')}: {titleOf(i)}"><Icon name="x" size="20px" /></button>{/if}
          </div>
        {/each}
      </div>
      <div class="dots">{#each sim.tabs as x, i (x.id)}<i class:on={i === wi}></i>{/each}</div>
      <div class="wb"><button type="button" onclick={() => { sim.switchTab(wi); view = "page"; }}>{t("Готово", "Done")}</button><button type="button" disabled={sim.tabs.length >= 8} onclick={() => newWin()}>{t("Новая вкладка", "New Tab")}</button></div>
    </div>
  {:else if view === "marks"}
    <div class="lv sf-focus">
      <div class="tb">{#each [["marks", t("Закладки", "Bookmarks"), "star"], ["history", t("История", "History"), "clock-counter-clockwise"], ["saved", t("Сохранённые", "Saved"), "download-simple"]] as const as [id, l, ic] (id)}<button type="button" class:on={tabOf === id} aria-pressed={tabOf === id} onclick={() => (tabOf = id)}><Icon name={ic} size="22px" /><span>{l}</span></button>{/each}</div>
      <div class="ls">
        {#if tabOf === "marks"}
          {#if !ntp && !sim.isBookmarked()}<button type="button" class="rw add" onclick={() => { sim.toggleBookmark(); say(t("Добавлено в закладки", "Bookmarked")); }}><Icon name="plus" size="24px" /><span><b>{t("Добавить закладку...", "Add bookmark...")}</b><small>{t("с", "from")} http://{host(sim.url)}</small></span></button>{/if}
          {#each sim.bookmarks as x (x.url)}<div class="rw"><button type="button" class="m" onclick={() => go(x.url)}><Icon name="globe" size="22px" /><span><b>{x.title}</b><small>http://{host(x.url)}</small></span></button><button type="button" class="x" onclick={() => sim.toggleBookmark(x.url)} aria-label="{t('Удалить', 'Delete')}: {x.title}"><Icon name="trash" size="20px" /></button></div>{:else}<p class="none">{t("Закладок нет.", "No bookmarks.")}</p>{/each}
        {:else if tabOf === "history"}
          {#each [...sim.visits].reverse() as x (x.url)}<button type="button" class="rw" onclick={() => go(x.url)}><Icon name="clock" size="22px" /><span><b>{x.title}</b><small>http://{host(x.url)}, {ago(sim, x.at)}</small></span></button>{:else}<p class="none">{t("История пуста.", "No history.")}</p>{/each}
          {#if sim.visits.length}<button type="button" class="rw add" onclick={() => sim.confirm(t("Стереть всю историю?", "Clear all history?"), () => (sim.visits = []), { title: t("История", "History") })}><Icon name="trash" size="22px" /><span><b>{t("Очистить историю", "Clear history")}</b></span></button>{/if}
        {:else}
          {#each saved as x (x.url)}<div class="rw"><button type="button" class="m" onclick={() => { view = "page"; reading = x; }}><Icon name="file-text" size="22px" /><span><b>{x.title}</b><small>{ago(sim, x.at)}, {Math.max(1, Math.round(x.html.length / 1024))} {t("КБ", "KB")}</small></span></button><button type="button" class="x" onclick={() => (saved = saved.filter((s) => s.url !== x.url))} aria-label="{t('Удалить', 'Delete')}: {x.title}"><Icon name="trash" size="20px" /></button></div>{:else}<p class="none">{t("Сохраняйте страницы через «Поделиться», чтобы читать их без сети.", "Save pages with Share to read them offline.")}</p>{/each}
        {/if}
      </div>
    </div>
  {:else if view === "settings"}
    <div class="lv sf-focus"><div class="wt">{t("Настройки Skyfire", "Skyfire settings")}</div><div class="ls set">
      <h4>{t("Видео", "Video")}</h4>
      <button type="button" class="rw" onclick={() => (choice = "q")}><span><b>{t("Качество видео", "Video quality")}</b><small>{QN[opts.q]}</small></span><i class="ar"></i></button>
      <button type="button" class="rw" role="switch" aria-checked={opts.awake} onclick={() => (opts.awake = !opts.awake)}><span><b>{t("Не гасить экран", "Keep screen on")}</b><small>{t("Пока играет видео", "While a video plays")}</small></span><i class="ck" class:on={opts.awake}></i></button>
      <div class="rw st"><span><b>{t("Перекодировано в облаке", "Converted in the cloud")}</b><small>{watched.n} {t("видео", "videos")}, {tvLen(watched.s)}</small></span></div>
      <h4>{t("Страницы", "Pages")}</h4>
      <button type="button" class="rw" onclick={() => (choice = "text")}><span><b>{t("Размер текста", "Text size")}</b><small>{TN[opts.text]}</small></span><i class="ar"></i></button>
      <button type="button" class="rw" role="switch" aria-checked={sim.caps.img === 1} onclick={() => sim.setCap("img", sim.caps.img !== 1)}><span><b>{t("Загружать картинки", "Load images")}</b></span><i class="ck" class:on={sim.caps.img === 1}></i></button>
      <button type="button" class="rw" role="switch" aria-checked={sim.caps.js === 1} onclick={() => sim.setCap("js", sim.caps.js !== 1)}><span><b>{t("Включить JavaScript", "Enable JavaScript")}</b></span><i class="ck" class:on={sim.caps.js === 1}></i></button>
      <button type="button" class="rw" onclick={setHome}><span><b>{t("Домашняя страница", "Home page")}</b><small>{sim.homeUrl === "newtab" ? t("Стартовая страница Skyfire", "Skyfire start page") : host(sim.homeUrl)}</small></span><i class="ar"></i></button>
      <h4>{t("Конфиденциальность", "Privacy")}</h4>
      <button type="button" class="rw" role="switch" aria-checked={opts.wipe} onclick={() => (opts.wipe = !opts.wipe)}><span><b>{t("Стирать историю при выходе", "Clear history on exit")}</b></span><i class="ck" class:on={opts.wipe}></i></button>
      <button type="button" class="rw" disabled={!sim.visits.length} onclick={() => sim.confirm(t("Стереть всю историю?", "Clear all history?"), () => (sim.visits = []), { title: t("История", "History") })}><span><b>{t("Очистить историю", "Clear history")}</b><small>{sim.visits.length} {t("страниц", "pages")}</small></span></button>
      <h4>Skyfire</h4>
      <button type="button" class="rw" onclick={() => go("about:")}><span><b>{t("О программе", "About Skyfire")}</b><small>{b.sim.ver}</small></span><i class="ar"></i></button>
    </div></div>
  {/if}
  {#if view === "explore"}
    <div class="lv sf-focus"><div class="wt">{t("Обзор", "Explore")}: {topic}</div>
      <div class="tb">{#each [["video", t("Видео", "Videos"), "video-camera"], ["web", t("Сайты", "Web"), "globe"], ["buzz", t("Обсуждают", "Buzz"), "chats"]] as const as [id, l, ic] (id)}<button type="button" class:on={etab === id} aria-pressed={etab === id} onclick={() => (etab = id)}><Icon name={ic} size="22px" /><span>{l}</span></button>{/each}</div>
      <div class="ls">
        {#if etab === "video"}{#each exVideos as v (v.id)}<button type="button" class="rw" onclick={() => go("tv.ice/watch?v=" + v.id)}><img src={tvThumb(v.id)} alt="" width="56" height="42" /><span><b>{vt(v)}</b><small>{tvLen(v.len)} · {t("Льдина ТВ", "Floe TV")}</small></span></button>{/each}
        {:else if etab === "web"}{#each exWeb as x (x.url)}<button type="button" class="rw" onclick={() => go(x.url)}><Icon name="globe" size="22px" /><span><b>{x.title}</b><small>http://{host(x.url)}</small></span></button>{:else}<p class="none">{t("Ледоруб ничего не нашёл.", "Icepick found nothing.")}</p>{/each}
        {:else}{#each buzz as x (x.who)}<button type="button" class="rw" onclick={() => go(x.url)}><Icon name="user-circle" size="24px" /><span><b>{x.who}</b><small class="w">{x.text}</small></span></button>{/each}{/if}
      </div>
    </div>
  {/if}

  {#if reading}
    <div class="lv rdv" role="dialog" aria-label={reading.title}><div class="wt"><span>{t("Без сети", "Offline")}: {reading.title}</span><button type="button" onclick={() => (reading = null)}>{t("Закрыть", "Close")}</button></div><div class="rdb op-narrow"><div class="pr ua-classic f-img f-forms f-tables f-font f-css">{@html reading.html}</div></div></div>
  {/if}
  {#if choice}
    <div class="veil"><div class="dl sf-focus" role="dialog" aria-label={choice === "q" ? t("Качество видео", "Video quality") : t("Размер текста", "Text size")}><h3>{choice === "q" ? t("Качество видео", "Video quality") : t("Размер текста", "Text size")}</h3>
      {#each choice === "q" ? QN : TN as x, i (x)}<button type="button" class="rd" aria-pressed={(choice === "q" ? opts.q : opts.text) === i} onclick={() => { if (choice === "q") opts.q = i; else { opts.text = i; sim.zoom = TEXT[i]; } choice = null; }}>{x}<i class:on={(choice === "q" ? opts.q : opts.text) === i}></i></button>{/each}
      {#if choice === "q"}<p class="nt2">{t("Облако подбирает размер потока под сеть: экономия трафика даёт картинку мягче.", "The cloud fits the stream to the network: data saver gives a softer picture.")}</p>{/if}
      <div class="bts"><button type="button" onclick={() => (choice = null)}>{t("Отмена", "Cancel")}</button></div></div></div>
  {:else if info}
    <div class="veil"><div class="dl sf-focus" role="dialog" aria-label={t("О странице", "Page info")}><h3>{t("О странице", "Page info")}</h3><p><b>{sim.tab?.title}</b><br />http://{host(sim.url)}</p><p class="sm">{t("Браузер для сайтов", "User agent")}: {UASTR[ua]}</p><p>{t("Flash-видео на странице", "Flash videos on the page")}: {vids.length}</p><div class="bts"><button type="button" onclick={() => (info = false)}>OK</button></div></div></div>
  {:else if tour >= 0}
    <div class="veil"><div class="dl tour sf-focus" role="dialog" aria-label={TOUR[tour][0]}><h3>{TOUR[tour][0]}</h3><p>{TOUR[tour][1]}</p><div class="dt">{#each TOUR as _, i (i)}<i class:on={i === tour}></i>{/each}</div>
      <div class="bts"><button type="button" onclick={() => { tour = -1; opts.tour = true; }}>{t("Пропустить", "Skip")}</button><button type="button" onclick={() => { if (tour < TOUR.length - 1) tour++; else { tour = -1; opts.tour = true; menu = true; } }}>{tour < TOUR.length - 1 ? t("Далее", "Next") : t("Понятно", "Got it")}</button></div></div></div>
  {/if}
  {#if play}<Player id={play.id} title={play.title} len={play.len} q={opts.q} {t} ondone={() => (play = null)} onplayed={(s) => (watched = { n: watched.n + 1, s: watched.s + s })} />{/if}
  <PhoneDialog bind:this={dlg} {sim} soft={false} native class="sf-d" />
  {#if toast}<div class="toast" role="status">{toast}</div>{/if}
</div>

<style>
  .sf { display: flex; flex-direction: column; background: #fff; color: #1a1a1a; font: 15px/1.25 var(--op-noto);
    --d-bg: #fff; --d-border: 2px solid #fff; --d-r: 8px; --d-m: auto 14px; --d-t-bg: linear-gradient(#4c4c4c, #1c1c1c); --d-t-ink: #fff; --d-scrim: rgba(0, 0, 0, .55); --d-sh: 0 0 0 1px #555, 0 8px 22px #000; --d-b-bg: linear-gradient(#fdfdfd, #bcbcbc); --d-b-border: 1px solid #8a8a8a; --d-b-r: 5px; --d-b-h: 42px; --d-b-on: linear-gradient(#ffb15c, #e8731c); --d-ic: #e8731c;
    --opf: 3px solid #e8731c; --opf-off: 1px; --opf-bg: #ffd9b0; --opf-r: 4px; --lens: 3px solid #e8731c; --lens-dim: rgba(0, 0, 0, .3); }
  .sf :global(.pd) { justify-content: center; } .sf :global(.pd-b) { margin: 0 14px; } .sf :global(.pd-t) { padding: 10px 12px; font-size: 17px; } .sf :global(.pd-c) { padding: 14px 12px; } .sf :global(.pd-bs) { padding: 8px; background: #c9c9c9; border-radius: 0 0 6px 6px; } .sf :global(.pd-btn) { flex: 1; } .sf :global(.pd-f) { padding: 8px; font-size: 16px; border: 2px solid #e8731c; border-radius: 4px; }
  .sf button { cursor: pointer; }
  .hd { flex: none; position: relative; z-index: 6; display: flex; gap: 6px; padding: 5px 6px; background: linear-gradient(#f2f2f2, #d2d2d2); border-bottom: 1px solid #9a9a9a; }
  .fld { position: relative; flex: 1; min-width: 0; height: 40px; display: flex; align-items: center; gap: 7px; padding: 0 9px; border: 1px solid #a9a9a9; border-radius: 7px; background: #fff; box-shadow: inset 0 1px 3px rgba(0, 0, 0, .2); overflow: hidden; text-align: left; }
  .pb { position: absolute; left: 0; top: 0; bottom: 0; background: linear-gradient(#ffe0bd, #ffc68a); }
  .fv { position: relative; flex: none; display: grid; } .sf :global(.sf-mk) { --s: 22px; }
  .tt { position: relative; flex: 1; min-width: 0; font-size: 17px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ua { position: relative; flex: none; padding: 1px 5px; border-radius: 4px; background: #e8731c; color: #fff; font: 700 11px/1.3 var(--op-noto); font-style: normal; }
  .rl { flex: none; width: 44px; height: 40px; display: grid; place-items: center; border: 1px solid #9a9a9a; border-radius: 7px; background: linear-gradient(#fdfdfd, #cfcfcf); color: #555; }
  .rl:active, .tl button:active:not(:disabled), .tl .on { background: linear-gradient(#ffd09b, #f29a4a); }
  .tl { flex: none; position: relative; z-index: 6; display: grid; grid-template-columns: repeat(5, 1fr); height: 44px; background: linear-gradient(#e9e9e9, #c9c9c9); border-bottom: 1px solid #8d8d8d; animation: dn .14s ease-out; }
  .tl button { position: relative; border: 0; background: transparent; color: #525252; display: grid; place-items: center; } .tl button:disabled { color: #b5b5b5; } .tl small { position: absolute; right: 18px; bottom: 6px; font: 700 10px/1 var(--op-noto); }
  @keyframes dn { from { transform: translateY(-40%); opacity: 0; } }
  .pg { position: relative; flex: 1; min-height: 0; }
  .pg :global(.op-narrow) { --ff: var(--op-noto); --fs: 15px; } .pg :global(.op-narrow .pr) { padding: 8px 8px 70px !important; }
  .pg :global(.tv-swf) { cursor: pointer; }
  .start { position: absolute; inset: 0; overflow-y: auto; padding: 10px 10px 70px; background: linear-gradient(#e9f3fb, #fff 140px); }
  .ss { display: flex; gap: 6px; } .ss input { flex: 1; min-width: 0; height: 40px; padding: 0 10px; border: 1px solid #9fb3c4; border-radius: 6px; font: 16px var(--op-noto); background: #fff; color: #000; outline: 0; } .ss input:focus { border-color: #e8731c; } .ss button { width: 46px; border: 1px solid #c0561b; border-radius: 6px; background: linear-gradient(#ffad5c, #e4571b); color: #fff; display: grid; place-items: center; }
  .start h3 { margin: 14px 2px 6px; font: 700 14px/1.2 var(--op-noto); color: #4a5a6a; text-transform: uppercase; letter-spacing: .03em; }
  .vl { display: grid; gap: 6px; } .vl button { display: flex; align-items: center; gap: 10px; min-height: 58px; padding: 5px; border: 1px solid #d5dde4; border-radius: 6px; background: #fff; text-align: left; } .vl img { flex: none; border-radius: 3px; } .vl span { min-width: 0; display: grid; } .vl b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .vl small, .rw small { color: #777; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .gr { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; } .gr button { display: grid; justify-items: center; gap: 4px; min-height: 66px; padding: 6px 2px; border: 1px solid #d5dde4; border-radius: 6px; background: #fff; font-size: 13px; } .gr i { width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: linear-gradient(#ffad5c, #e4571b); color: #fff; font: 700 15px/1 var(--op-noto); font-style: normal; }
  .zm { position: absolute; left: 50%; bottom: 10px; z-index: 5; display: flex; transform: translateX(-50%); filter: drop-shadow(0 2px 4px rgba(0, 0, 0, .45)); } .zm.up { bottom: 62px; } .zm button { width: 70px; height: 44px; border: 1px solid #777; background: linear-gradient(#fff, #d3d3d3 50%, #b8b8b8); color: #333; display: grid; place-items: center; } .zm button:first-child { border-radius: 12px 0 0 12px; border-right: 0; } .zm button:last-child { border-radius: 0 12px 12px 0; } .zm button:disabled { color: #aaa; } .zm button:active:not(:disabled), .ov:active { background: #f2a25a; }
  .ov { position: absolute; right: 8px; bottom: 10px; z-index: 5; width: 44px; height: 44px; display: grid; place-items: center; border: 1px solid #777; border-radius: 12px; background: linear-gradient(#fff, #cfcfcf 50%, #b4b4b4); color: #333; } .ov.up { bottom: 62px; }
  .tip { position: absolute; left: 50%; bottom: 12px; z-index: 4; transform: translateX(-50%); width: max-content; max-width: 92%; padding: 7px 12px; border-radius: 6px; background: rgba(20, 20, 20, .82); color: #fff; font-size: 13px; pointer-events: none; text-align: center; }
  .fnd { position: absolute; left: 0; right: 0; bottom: 0; z-index: 9; display: flex; align-items: center; gap: 4px; padding: 5px; background: linear-gradient(#6e6e6e, #3a3a3a); } .fnd button { width: 40px; height: 42px; border: 1px solid #666; border-radius: 4px; background: linear-gradient(#fdfdfd, #bcbcbc); color: #333; display: grid; place-items: center; } .fnd button:disabled { opacity: .5; } .fnd span { flex: 1; min-width: 0; display: grid; } .fnd input { min-width: 0; height: 26px; padding: 0 6px; border: 2px solid #e8731c; background: #fff; color: #000; font: inherit; outline: 0; } .fnd small { color: #fff; font-size: 12px; }
  .sb { position: absolute; left: 0; right: 0; bottom: 0; z-index: 8; display: grid; grid-template-columns: repeat(3, 1fr); height: 52px; background: linear-gradient(#f4f4f4, #cfcfcf); border-top: 1px solid #8f8f8f; box-shadow: 0 -2px 8px rgba(0, 0, 0, .25); animation: up .16s ease-out; }
  @keyframes up { from { transform: translateY(60%); opacity: 0; } }
  .sk { position: relative; display: flex; align-items: center; justify-content: center; gap: 5px; min-width: 0; border: 0; border-left: 1px solid #b8b8b8; background: transparent; color: #444; font-size: 15px; } .sk:first-child { border-left: 0; } .sk :global(svg) { flex: none; color: #d0631c; } .sk span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sk.on, .sk:active { background: linear-gradient(#ffa24a, #e0601a); color: #fff; } .sk.on :global(svg), .sk:active :global(svg) { color: #fff; }
  .sk em { position: absolute; top: 5px; right: 6px; min-width: 18px; height: 18px; padding: 0 4px; border-radius: 9px; background: #d62d20; color: #fff; font: 700 11px/18px var(--op-noto); font-style: normal; }
  .sk.ping { animation: ping 1.4s ease-in-out 3; } @keyframes ping { 50% { background: #ffd7ad; } }
  .bb { position: absolute; z-index: 9; bottom: 62px; width: 228px; max-height: calc(100% - 120px); overflow-y: auto; padding: 10px; border: 2px solid #fff; border-radius: 14px; background: #1d1d1d; color: #fff; box-shadow: 0 6px 18px rgba(0, 0, 0, .6); animation: up .14s ease-out; }
  .bb.v { left: 6px; } .bb.e { left: 50%; transform: translateX(-50%); } .bb.s { right: 6px; }
  .bb p { margin: 2px 2px 10px; } .bb .vt { margin: 8px 2px 2px; font-size: 13px; color: #ddd; }
  .big { position: relative; display: block; width: 100%; padding: 0; border: 0; border-radius: 8px; overflow: hidden; background: #000; } .big img { display: block; width: 100%; opacity: .7; } .big i { position: absolute; left: 50%; top: 42%; width: 58px; height: 58px; margin: -29px 0 0 -29px; border: 3px solid #fff; border-radius: 50%; display: grid; place-items: center; background: rgba(0, 0, 0, .45); color: #fff; } .big small { position: absolute; right: 8px; bottom: 6px; font-size: 11px; color: #ddd; } .big small b { color: #ff9a2e; }
  .more { display: grid; gap: 4px; margin-top: 8px; } .more button { display: flex; align-items: center; gap: 8px; min-height: 40px; padding: 3px; border: 0; border-radius: 6px; background: #2e2e2e; color: #fff; text-align: left; font-size: 13px; }
  .bt { width: 100%; min-height: 42px; border: 1px solid #888; border-radius: 6px; background: linear-gradient(#5d5d5d, #2b2b2b); color: #fff; }
  .bb.e button, .bb.s button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 44px; padding: 0 8px; border: 0; border-radius: 6px; background: transparent; color: #fff; text-align: left; font-size: 16px; } .bb.e button:active, .bb.s button:active:not(:disabled), .bb.e button:focus-visible, .bb.s button:focus-visible { background: #e8731c; } .bb.s button:disabled { color: #777; }
  .pp { position: absolute; z-index: 9; top: 96px; right: 6px; width: 214px; max-height: calc(100% - 110px); overflow-y: auto; border-radius: 8px; background: #fff; box-shadow: 0 0 0 1px #555, 0 8px 20px rgba(0, 0, 0, .55); animation: dn .12s ease-out; }
  .pp h4 { margin: 0; padding: 8px 12px; font: 700 14px/1.2 var(--op-noto); background: linear-gradient(#4c4c4c, #1c1c1c); color: #fff; border-radius: 8px 8px 0 0; }
  .pp button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 44px; padding: 0 12px; border: 0; border-bottom: 1px solid #ddd; background: #fff; text-align: left; font-size: 15px; } .pp button:disabled { color: #aaa; } .pp button:active:not(:disabled), .pp button:focus-visible { background: linear-gradient(#ffd09b, #f29a4a); }
  .pp i, .rd i { margin-left: auto; width: 20px; height: 20px; border-radius: 50%; border: 2px solid #888; background: linear-gradient(#eee, #bbb); } .pp i.on, .rd i.on { box-shadow: inset 0 0 0 4px #eee; background: #e8731c; }
  .ed { position: absolute; inset: 0; z-index: 12; display: flex; flex-direction: column; background: #fff; }
  .eb { flex: none; display: flex; align-items: center; gap: 6px; padding: 6px; background: linear-gradient(#5d5d5d, #2f2f2f); } .eb .in { position: relative; flex: 1; min-width: 0; display: flex; } .eb input { flex: 1; min-width: 0; height: 40px; padding: 0 34px 0 8px; border: 2px solid #8bc34a; border-radius: 4px; background: #fff; color: #000; font: 17px/1 var(--op-noto); outline: 0; user-select: text; } .cx { position: absolute; right: 2px; top: 2px; width: 36px; height: 36px; border: 0; background: transparent; color: #555; display: grid; place-items: center; }
  .gb { flex: none; min-width: 52px; height: 40px; border: 1px solid #777; border-radius: 4px; background: linear-gradient(#fdfdfd, #bcbcbc); color: #222; } .gb:disabled { color: #999; }
  .sg { flex: 1; min-height: 0; overflow-y: auto; } .sg button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 54px; padding: 4px 12px; border: 0; border-bottom: 1px solid #ddd; background: #fff; text-align: left; } .sg :global(svg) { flex: none; color: #8a8a8a; } .sg span { min-width: 0; display: grid; } .sg b { font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sg small { color: #4a7f1e; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sg button:active, .sg button:focus-visible { background: linear-gradient(#ffd09b, #f29a4a); }
  .wn { position: absolute; inset: 0; z-index: 12; display: flex; flex-direction: column; background: radial-gradient(70% 50% at 50% 45%, #4a4a4a, #161616); color: #fff; }
  .wh { flex: none; display: grid; justify-items: center; padding: 12px 10px 6px; text-align: center; } .wh b { max-width: 100%; font: 400 21px/1.2 var(--op-noto); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .wh small { color: #aaa; font-size: 13px; }
  .cr { position: relative; flex: 1; min-height: 0; overflow: hidden; touch-action: pan-y; }
  .cd { position: absolute; left: 50%; top: 6px; bottom: 6px; width: 66%; margin-left: -33%; transition: transform .22s ease-out; } .cd:not(.cur) { opacity: .6; }
  .ph { width: 100%; height: 100%; padding: 0; border: 1px solid #000; background: #fff; overflow: hidden; display: block; box-shadow: 0 6px 16px rgba(0, 0, 0, .6); } .nt { height: 100%; display: grid; place-items: center; background: linear-gradient(#e9f3fb, #fff); } .nt :global(.sf-mk) { --s: 56px; }
  .wx { position: absolute; right: -6px; top: -6px; width: 40px; height: 40px; border: 2px solid #fff; border-radius: 8px; background: rgba(0, 0, 0, .75); color: #fff; display: grid; place-items: center; }
  .dots { flex: none; display: flex; justify-content: center; gap: 7px; padding: 6px; } .dots i { width: 8px; height: 8px; border-radius: 50%; background: #777; } .dots i.on { background: #fff; }
  .wb { flex: none; display: flex; justify-content: space-between; padding: 8px 10px 12px; } .wb button { min-width: 112px; min-height: 44px; border: 1px solid #222; border-radius: 9px; background: linear-gradient(#e6e6e6, #9b9b9b); color: #222; font-size: 17px; } .wb button:disabled { opacity: .5; } .wb button:active { background: linear-gradient(#ffd09b, #f29a4a); }
  .lv { position: absolute; inset: 0; z-index: 12; display: flex; flex-direction: column; background: #000; color: #fff; }
  .wt { flex: none; display: flex; align-items: center; gap: 8px; min-height: 30px; padding: 4px 9px; font-weight: 700; background: linear-gradient(#9b9b9b, #6c6c6c); text-shadow: 0 1px 1px #000; overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .wt span { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; } .wt button { min-height: 36px; padding: 0 12px; border: 1px solid #555; border-radius: 4px; background: linear-gradient(#fdfdfd, #bcbcbc); color: #222; text-shadow: none; font-weight: 400; }
  .tb { flex: none; display: grid; grid-auto-flow: column; grid-auto-columns: 1fr; gap: 2px; background: #222; border-bottom: 4px solid #9a9a9a; } .tb button { display: grid; justify-items: center; align-content: center; gap: 2px; height: 54px; border: 0; border-radius: 6px 6px 0 0; background: linear-gradient(#5f5f5f, #333); color: #ddd; font-size: 12.5px; min-width: 0; } .tb button.on { background: linear-gradient(#e4e4e4, #9a9a9a); color: #111; } .tb span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ls { flex: 1; min-height: 0; overflow-y: auto; }
  .rw { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 60px; padding: 4px 10px; border: 0; border-bottom: 1px solid #333; background: transparent; color: #fff; text-align: left; } div.rw { padding: 0; } .rw > :global(svg) { flex: none; color: #bdbdbd; } .rw img { flex: none; border-radius: 3px; } .rw span { flex: 1; min-width: 0; display: grid; gap: 2px; } .rw b { font-weight: 400; font-size: 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .rw small { color: #a9a9a9; } .rw small.w { white-space: normal; } .rw.add b { font-weight: 700; } .rw:disabled { opacity: .5; }
  .m { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; min-height: 60px; padding: 4px 0 4px 10px; border: 0; background: transparent; color: inherit; text-align: left; } .m > :global(svg) { flex: none; color: #bdbdbd; }
  .x { flex: none; width: 48px; height: 60px; border: 0; background: transparent; color: #999; display: grid; place-items: center; }
  button.rw:active:not(:disabled), .m:active, button.rw:focus-visible, .m:focus-visible { background: linear-gradient(#ffd09b, #f29a4a) !important; color: #000; } button.rw:active small, .m:active small { color: #333; }
  .none { margin: 18px 14px; color: #aaa; }
  .set h4 { margin: 0; padding: 3px 10px; font: 700 13px/1.4 var(--op-noto); background: linear-gradient(#4b4b4b, #2d2d2d); color: #ddd; } .set .rw small { white-space: normal; } .st { padding: 4px 10px !important; }
  .ck, .ar { flex: none; width: 26px; height: 26px; } .ck { position: relative; border: 2px solid #999; border-radius: 4px; background: linear-gradient(#eee, #bbb); } .ck.on::after { content: ""; position: absolute; left: 7px; top: 1px; width: 7px; height: 14px; border: solid #4f9c1c; border-width: 0 4px 4px 0; transform: rotate(42deg); } .ar { border-radius: 50%; background: linear-gradient(#888, #444); position: relative; } .ar::after { content: ""; position: absolute; left: 8px; top: 10px; border: 5px solid transparent; border-top: 7px solid #fff; }
  .rdv .wt { position: relative; } .rdb { flex: 1; min-height: 0; overflow-y: auto; background: #fff; color: #000; } .rdb :global(.pr) { padding: 8px; font: 15px/1.35 var(--op-noto); } .rdb :global(img) { max-width: 100%; height: auto; }
  .veil { position: absolute; inset: 0; z-index: 30; display: grid; place-items: center; background: rgba(0, 0, 0, .55); }
  .dl { width: calc(100% - 28px); max-height: calc(100% - 20px); overflow-y: auto; border-radius: 8px; background: #fff; color: #111; border: 2px solid #fff; box-shadow: 0 0 0 1px #555, 0 8px 22px #000; } .dl h3 { margin: 0; padding: 9px 12px; border-radius: 6px 6px 0 0; background: linear-gradient(#4c4c4c, #1c1c1c); color: #fff; font: 700 16px/1.25 var(--op-noto); } .dl p { margin: 12px; overflow-wrap: anywhere; } .dl .sm { font-size: 12px; color: #555; } .nt2 { font-size: 13px; color: #555; }
  .rd { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 48px; padding: 0 14px; border: 0; border-bottom: 1px solid #ddd; background: #fff; color: #111; text-align: left; font-size: 16px; } .rd:active, .rd:focus-visible { background: linear-gradient(#ffd09b, #f29a4a); }
  .bts { display: flex; gap: 6px; padding: 8px; background: #c9c9c9; border-radius: 0 0 6px 6px; } .bts button { flex: 1; min-height: 42px; border: 1px solid #8a8a8a; border-radius: 5px; background: linear-gradient(#fdfdfd, #bcbcbc); color: #111; } .bts button:active, .bts button:focus-visible { background: linear-gradient(#ffd09b, #f29a4a); outline: 0; }
  .tour p { font-size: 15px; line-height: 1.4; } .dt { display: flex; justify-content: center; gap: 6px; padding: 0 0 10px; } .dt i { width: 8px; height: 8px; border-radius: 50%; background: #ccc; } .dt i.on { background: #e8731c; }
  .toast { position: absolute; left: 50%; bottom: 64px; z-index: 50; transform: translateX(-50%); width: max-content; max-width: 88%; padding: 10px 15px; border-radius: 5px; background: rgba(45, 45, 45, .93); box-shadow: 0 0 0 2px rgba(255, 255, 255, .35); color: #fff; text-align: center; pointer-events: none; font-size: 14px; }
</style>
