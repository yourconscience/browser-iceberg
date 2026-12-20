<!--
  Puffin 4.0 on Android 4.4 (2014). The page is opened on a server and comes as a picture: here the
  picture is really made (puffin/snap.ts), cut into JPEG strips and weighed, the cloud in the address
  bar shows the sum. On top of the page: a virtual trackpad with a mouse arrow, a virtual gamepad
  (stick scrolls, cross moves the focus), the theatre with five quality steps, where the game of
  Puffin World runs. Tabs hide while reading; the menu is a side panel on the right.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, type Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { Mob, phone } from "./parts/mob.svelte";
  import Find from "./parts/Find.svelte";
  import Thumb from "./parts/Thumb.svelte";
  import { LinkNav } from "../oldphones/kit/nav.svelte";
  import { host, ago } from "../oldphones/kit/pages";
  import { cost } from "../oldphones/kit/traffic.svelte";
  import { download } from "$sim/skins/distinct/kit";
  import Holo from "./dolphin/Holo.svelte";
  import { edgeSwipe } from "./dolphin/edge";
  import Cloud, { type Sent } from "./puffin/Cloud.svelte";
  import Trackpad from "./puffin/Trackpad.svelte";
  import Gamepad, { PadState } from "./puffin/Gamepad.svelte";
  import Game from "./puffin/Game.svelte";
  import Start from "./puffin/Start.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  type Over = "tabs" | "history" | "downloads" | "settings" | "share" | "cloud" | "save" | "themes" | null;
  interface File { file: string; title: string; url: string; kb: number; at: number; to: "phone" | "dropbox" | "drive" }
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, {
    scheme: "puffin",
    set: { theme: "slate", sky: 0, photo: "", q: 3, seams: false, sent: 0, plain: 0, pages: 0, files: [] as File[], best: 0, text: 1 },
    closeFirst: () => { if (over) { over = null; return true; } if (side) { side = false; return true; } if (tool) { tool = null; return true; } if (theatre) { leave(); return true; } if (full) { full = false; return true; } return false; },
    keys: (e, typing) => { if (e.key === "ContextMenu" || e.key === "F10") { side = !side; return true; } if (!typing && tool === "track" && pad?.key(e.key)) return true; if (!typing && tool === "game" && !game && m.page && /^Arrow/.test(e.key)) { nav.go(e.key); return true; } if (!typing && tool === "game" && !game && e.key === "Enter") return nav.click(); return false; },
  });
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let over = $state<Over>(null);
  let side = $state(false);
  let pull = $state(0);
  let full = $state(false);
  let theatre = $state(false);
  let game = $state(false);
  let tool = $state<"track" | "game" | null>(null);
  let engine = $state<"web" | "wiki" | "history">("web");
  let q = $state("");
  let now = $state<{ pic: number; n: number; all: number; code: number }>({ pic: 0, n: 0, all: 0, code: 0 });
  let root: HTMLDivElement;
  let input = $state<HTMLInputElement>();
  let strip = $state<HTMLDivElement>();
  let pad = $state<ReturnType<typeof Trackpad>>();
  let cloud = $state<ReturnType<typeof Cloud>>();
  let arcade = $state<ReturnType<typeof Game>>();
  const nav = new LinkNav(), stick = new PadState();
  const busy = $derived(!!sim.tab?.busy);
  const bars = $derived(!full && !theatre);
  const kb = (n: number) => (n < 1024 * 1000 ? `${n < 10240 ? (n / 1024).toFixed(1) : Math.round(n / 1024)} ${t("КБ", "KB")}` : `${(n / 1048576).toFixed(1)} ${t("МБ", "MB")}`);
  $effect(() => phone.bars(true, true));
  $effect(() => { phone.hide = theatre; return () => (phone.hide = false); });
  $effect(() => { if (sim.zoom !== p.v.text) sim.setZoom(p.v.text); });
  $effect(() => { sim.ti; sim.tabs.length; untrack(() => strip?.querySelector(".tab.on")?.scrollIntoView({ block: "nearest", inline: "nearest" })); });
  $effect(() => { if (m.edit !== null) { const x = m.edit; untrack(() => { over = null; side = false; tool = null; engine = "web"; q = x; }); setTimeout(() => { input?.focus(); input?.select(); }, 20); } });
  $effect(() => { if (m.ntp && !game) untrack(() => { tool = null; theatre = false; }); });
  function show(o: Over) { side = false; m.edit = null; m.snack = null; over = o; }

  // ---------- what the server sent ----------
  let page: unknown = null;
  async function sent(s: Sent) {
    const pg = sim.page;
    if (!pg) return;
    const first = s.fresh && page !== pg;
    page = pg;
    const code = first ? (await cost(pg, true)).full : now.code;
    now = first ? { pic: s.bytes, n: s.strips, all: s.all, code } : { ...now, pic: now.pic + s.bytes, n: now.n + s.strips, all: s.all };
    p.patch({ sent: p.v.sent + s.bytes, plain: p.v.plain + (first ? code : 0), pages: p.v.pages + (first ? 1 : 0) });
  }
  const QN = $derived([t("Самое низкое", "Lowest"), t("Низкое", "Low"), t("Среднее", "Medium"), t("Высокое", "High"), t("Наилучшее", "Best")]);
  const THEMES: [string, string, string, string, string][] = [["slate", "Сланец", "Slate", "#4a4f57", "#1e73be"], ["sea", "Море", "Sea", "#1e5f8e", "#1e9bd0"], ["beak", "Клюв", "Beak", "#c4511d", "#e07a1f"], ["grass", "Трава", "Grass", "#3c7a3f", "#4ca64f"], ["plum", "Слива", "Plum", "#6a3a7c", "#a050bd"], ["coal", "Уголь", "Coal", "#1d1f23", "#cf3f3f"]];
  const th = $derived(THEMES.find((x) => x[0] === p.v.theme) ?? THEMES[0]);

  // ---------- gamepad ----------
  const NAMES = $derived(game ? { a: t("Прыжок", "Jump"), b: t("Выйти", "Leave"), x: t("Пауза", "Pause"), y: t("Качество", "Quality") } : { a: t("Открыть", "Open"), b: t("Назад", "Back"), x: t("В начало", "Top"), y: t("Крупнее", "Zoom") });
  function button(k: "a" | "b" | "x" | "y") {
    if (game) { if (k === "b") leave(); else if (k === "y") p.patch({ q: (p.v.q % 5) + 1 }); else arcade?.start(); return; }
    if (k === "a") { if (nav.cur instanceof HTMLInputElement && !/^(submit|button)$/.test(nav.cur.type)) nav.cur.focus({ preventScroll: true }); else if (!nav.click()) nav.go("ArrowDown"); }
    else if (k === "b") { if (sim.canBack) sim.back(); else m.say(t("Это первая страница вкладки", "This is the first page of the tab")); }
    else if (k === "x") nav.top();
    else { const z = [1, 1.25, 1.5]; p.patch({ text: z[(z.indexOf(p.v.text) + 1) % z.length] }); m.say(Math.round(p.v.text * 100) + "%"); }
  }
  // The stick scrolls as long as it is held.
  $effect(() => {
    if (tool !== "game" || game) return;
    let id = 0;
    const f = () => { const v = nav.vp; if (v && (Math.abs(stick.y) > 0.12 || Math.abs(stick.x) > 0.3)) { v.scrollTop += stick.y * 11; v.scrollLeft += stick.x * 8; } id = requestAnimationFrame(f); };
    id = requestAnimationFrame(f);
    return () => { cancelAnimationFrame(id); nav.set(null); };
  });
  function play() { m.clear(); side = false; over = null; game = theatre = true; tool = "game"; }
  function leave() { if (game) { game = false; tool = null; } theatre = false; }
  function setTool(x: "track" | "game") { side = false; m.findOpen = false; sim.find = null; tool = tool === x ? null : x; }

  // ---------- files: to the phone or from cloud to cloud ----------
  const PLACES: [File["to"], string][] = [["phone", "device-mobile"], ["dropbox", "stack"], ["drive", "hard-drives"]];
  const place = (x: File["to"]) => ({ phone: t("Телефон", "Phone"), dropbox: "Dropbox", drive: "Google Drive" })[x];
  let saving = $state<{ to: File["to"]; k: number } | null>(null);
  const size = $derived(new TextEncoder().encode(sim.page?.html ?? "").length);
  function saveTo(to: File["to"]) {
    if (saving || !m.web) return;
    const it: File = { file: (sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "page") + ".html", title: m.title(), url: sim.url, kb: Math.max(1, Math.round(size / 1024)), at: Date.now(), to };
    saving = { to, k: 0 };
    const id = setInterval(() => {
      if (!saving) { clearInterval(id); return; }
      saving.k += to === "phone" ? 0.12 : 0.34;
      if (saving.k < 1) return;
      clearInterval(id);
      saving = null; over = null;
      if (to === "phone") download(sim);
      p.patch({ files: [it, ...p.v.files].slice(0, 30) });
      m.say(to === "phone" ? t(`Скачано: ${it.file}`, `Downloaded ${it.file}`) : t(`Файл уже в ${place(to)}, телефон его не качал`, `Already in ${place(to)}, the phone did not download it`), t("Загрузки", "Downloads"), () => show("downloads"));
    }, 90);
  }
  async function picture() {
    over = null;
    const f = await cloud?.picture().catch(() => null);
    if (!f) { m.say(t("Не получилось сохранить картинку", "The picture could not be saved")); return; }
    const a = document.createElement("a"), name = sim.url.replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") + ".jpg";
    a.href = URL.createObjectURL(f); a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 20000);
    p.patch({ files: [{ file: name, title: m.title(), url: sim.url, kb: Math.round(f.size / 1024), at: Date.now(), to: "phone" as const }, ...p.v.files].slice(0, 30) });
    m.say(t(`Картинка страницы: ${kb(f.size)}`, `Picture of the page: ${kb(f.size)}`), t("Загрузки", "Downloads"), () => show("downloads"));
  }

  // ---------- address ----------
  const sugs = $derived.by(() => {
    const s = q.trim().toLowerCase(), all = !s || s === m.addr(), out: { url: string; title: string; icon: string }[] = [];
    const put = (l: { url: string; title: string }[], icon: string) => { for (const x of l) if (x.url !== "newtab" && !out.some((o) => o.url === x.url) && (all || (x.url + " " + x.title).toLowerCase().includes(s))) out.push({ url: x.url, title: x.title, icon }); };
    if (engine === "wiki") put(BROWSERS.map((x) => ({ url: "wiki.ice/" + x.id, title: nameOf(x, sim.lang) })), "graduation-cap");
    else { if (engine === "web") put(sim.bookmarks, "heart"); put([...sim.visits].reverse(), "clock-counter-clockwise"); if (engine === "web") put(m.top(8), "globe-simple"); }
    return out.slice(0, 8);
  });
  const ENG = $derived<[typeof engine, string][]>([["web", t("Ледоруб", "Icepick")], ["wiki", t("Энциклопедия", "Encyclopedia")], ["history", t("История", "History")]]);
  function go() { const v = q.trim(); if (!v) return; input?.blur(); if (engine !== "web" && sugs.length) m.go(sugs[0].url); else m.go(v); }
  function heart() { const on = sim.isBookmarked(); sim.toggleBookmark(); m.say(on ? t("Убрано из избранного", "Removed from favourites") : t("В избранном", "Added to favourites"), t("Вернуть", "Undo"), () => sim.toggleBookmark()); }

  interface MI { icon: string; label: string; act: () => void; off?: boolean; on?: boolean; val?: string }
  const quick = $derived<MI[]>([
    { icon: "arrow-left", label: t("Назад", "Back"), off: !sim.canBack, act: () => sim.back() }, { icon: "arrow-right", label: t("Вперёд", "Forward"), off: !sim.canFwd, act: () => sim.fwd() },
    { icon: busy ? "x" : "arrow-clockwise", label: busy ? t("Стоп", "Stop") : t("Обновить", "Reload"), off: !m.page && !busy, act: () => (busy ? sim.stop() : sim.reload()) }, { icon: "heart", label: sim.isBookmarked() ? t("Убрать из избранного", "Remove favourite") : t("В избранное", "Add to favourites"), off: !m.page, on: sim.isBookmarked(), act: heart },
  ]);
  const menu = $derived<MI[]>([
    { icon: "house", label: t("Стартовая страница", "Start page"), off: m.ntp, act: () => m.go("newtab") },
    { icon: "mouse", label: t("Тачпад", "Trackpad"), off: !m.page, on: tool === "track", act: () => setTool("track") }, { icon: "game-controller", label: t("Геймпад", "Gamepad"), off: !m.page, on: tool === "game", act: () => setTool("game") },
    { icon: "television", label: t("Театр", "Theater mode"), off: !m.page, act: () => { side = false; m.findOpen = false; sim.find = null; theatre = true; } }, { icon: "arrows-out", label: t("Полный экран", "Full screen"), on: full, act: () => { side = false; full = !full; } },
    { icon: "cloud-arrow-down", label: t("Облако и трафик", "Cloud and traffic"), val: kb(p.v.sent), act: () => show("cloud") }, { icon: "floppy-disk", label: t("Скачать в облако", "Cloud download"), off: !m.web, act: () => show("save") },
    { icon: "share-network", label: t("Поделиться", "Share"), off: !m.page, act: () => show("share") }, { icon: "magnifying-glass", label: t("Найти на странице", "Find in page"), off: !m.page, act: () => { side = full = false; tool = null; m.find(); } },
    { icon: "desktop", label: t("Версия для ПК", "Desktop site"), off: !m.page, on: m.desktop, act: () => { side = false; m.toggleDesktop(); } },
    { icon: "clock-counter-clockwise", label: t("История", "History"), act: () => show("history") }, { icon: "download-simple", label: t("Загрузки", "Downloads"), act: () => show("downloads") },
    { icon: "palette", label: t("Цвет панели", "Colour themes"), act: () => show("themes") }, { icon: "gear", label: t("Настройки", "Settings"), act: () => show("settings") },
    { icon: "sign-out", label: t("Выход", "Exit"), act: () => { side = false; m.clear(); phone.goHome(); } },
  ]);
  const SIZES: [number, string, string][] = [[0.85, "Мелкий", "Small"], [1, "Обычный", "Normal"], [1.25, "Крупный", "Large"], [1.5, "Огромный", "Huge"]];
</script>

{#snippet top(title: string)}<div class="h-top"><button onclick={() => (over = null)}><Icon name="caret-left" size="20px" />{title}</button></div>{/snippet}
{#snippet levels()}<span class="lv" role="radiogroup" aria-label={t("Качество картинки", "Picture quality")}>{#each [1, 2, 3, 4, 5] as n (n)}<button role="radio" aria-checked={p.v.q === n} class:on={p.v.q >= n} onclick={() => p.patch({ q: n })} aria-label="{t('Качество', 'Quality')} {n}: {QN[n - 1]}"><i style:height="{7 + n * 4}px"></i></button>{/each}</span>{/snippet}

<div class="an holo pf" class:theatre bind:this={root} style:--t={th[3]} style:--h-acc={th[4]} style:--h-bar={th[3]}>
  {#if bars}
    {#if m.bar || m.ntp}<div class="strip"><div class="tabs" role="tablist" bind:this={strip}>{#each sim.tabs as x, i (x.id)}<div class="tab" class:on={i === sim.ti}><button role="tab" aria-selected={i === sim.ti} onclick={() => { if (i === sim.ti) show("tabs"); else { m.clear(); sim.switchTab(i); } }}>{x.busy ? t("Загрузка...", "Loading...") : m.title(x)}</button><button class="cx" onclick={() => m.shut(i)} aria-label="{t('Закрыть вкладку', 'Close tab')}: {m.title(x)}"><Icon name="x" size="13px" /></button></div>{/each}</div><button class="plus" onclick={() => m.newTab()} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" size="20px" /></button></div>{/if}
    {#if m.findOpen}<Find {m} />
    {:else}
      <form class="abar" onsubmit={(e) => { e.preventDefault(); go(); }}>
        {#if m.edit !== null}<input bind:this={input} bind:value={q} autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="go" placeholder={t("Поиск или адрес", "Search or enter address")} aria-label={t("Поиск или адрес", "Search or enter address")} /><button disabled={!q.trim()} aria-label={t("Перейти", "Go")}><Icon name="arrow-right" size="23px" /></button>
        {:else}<span class="box"><button type="button" class="url" onclick={() => m.focus(m.ntp ? "" : m.addr())}><span class:em={m.ntp}>{m.ntp ? t("Поиск или адрес", "Search or enter address") : m.addr()}</span></button>{#if m.page}<button type="button" class="cl" onclick={() => show("cloud")} aria-label="{t('Облако', 'Cloud')}: {kb(now.pic)}"><Icon name="cloud" size="17px" />{kb(now.pic)}</button>{/if}</span>
          <button type="button" onclick={() => show("tabs")} aria-label="{t('Вкладки', 'Tabs')}: {sim.tabs.length}"><span class="cnt">{sim.tabs.length}</span></button>{/if}
        <button type="button" onclick={() => { m.edit = null; side = !side; }} aria-expanded={side} aria-label={t("Меню", "Menu")}><Icon name="list" size="25px" /></button>
      </form>
    {/if}
  {/if}

  <div class="body">
    {#if busy}<div class="pb"><i style:width="{Math.round(sim.tab.progress * 100)}%"></i></div>{/if}
    {#if game}<div class="stage"><Game bind:this={arcade} pad={stick} q={p.v.q} {t} best={p.v.best} onbest={(best) => p.patch({ best })} sound={(s) => sim.sound(s)} /></div>
    {:else if m.ntp && sim.page}<Start {m} sky={p.v.sky} photo={p.v.photo} set={(x) => p.patch(x)} {play} />
    {:else}<Cloud bind:this={cloud} {m} {nav} q={p.v.q} seams={p.v.seams} onsent={(s) => void sent(s)} />
      {#if tool === "track"}<Trackpad bind:this={pad} {m} {nav} close={() => (tool = null)} />{/if}{/if}
    {#if full && !theatre}<button class="tongue" onclick={() => (full = false)} aria-label={t("Выйти из полного экрана", "Leave full screen")}><Icon name="caret-down" size="18px" /></button>{/if}
    {#if m.edit !== null}<div class="sugg"><div class="eng" role="tablist">{#each ENG as x (x[0])}<button role="tab" aria-selected={engine === x[0]} class:on={engine === x[0]} onclick={() => { engine = x[0]; input?.focus(); }}>{x[1]}</button>{/each}</div>
      {#if engine === "web" && q.trim() && q !== m.addr()}<button class="h-row" onclick={() => m.go("search.ice/?q=" + encodeURIComponent(q.trim()))}><Icon name="magnifying-glass" size="22px" /><span class="tx"><b>{q}</b><small>{t("Искать в Ледорубе", "Search Icepick")}</small></span></button>{/if}
      {#each sugs as s (s.url)}<button class="h-row" onclick={() => m.go(s.url)}><Icon name={s.icon} size="22px" /><span class="tx"><b>{s.title}</b><small>{host(s.url)}</small></span></button>{:else}<p class="h-none">{t("Ничего не нашлось", "Nothing found")}</p>{/each}</div>{/if}
  </div>
  {#if tool === "game"}<Gamepad pad={stick} {t} names={NAMES} oncross={(k) => { if (!game) nav.go(k); else if (k === "ArrowUp") { stick.a = true; setTimeout(() => (stick.a = false), 120); } }} onbutton={button} close={game ? undefined : () => (tool = null)} />{/if}
  {#if theatre}<div class="tbar"><span class="ql"><small>{QN[p.v.q - 1]}</small>{@render levels()}</span>{#if !game}<button class:on={tool === "track"} aria-pressed={tool === "track"} onclick={() => setTool("track")} aria-label={t("Тачпад", "Trackpad")}><Icon name="mouse" size="23px" /></button><button class:on={tool === "game"} aria-pressed={tool === "game"} onclick={() => setTool("game")} aria-label={t("Геймпад", "Gamepad")}><Icon name="game-controller" size="24px" /></button>{/if}<button onclick={leave} aria-label={t("Выйти из театра", "Leave the theater")}><Icon name="arrows-in" size="22px" /></button></div>{/if}

  {#if bars && !side && m.edit === null && !tool}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="edge l" onpointerdown={(e) => edgeSwipe(e, root, "l", 200, () => {}, () => show("tabs"))}></div>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="edge r" onpointerdown={(e) => edgeSwipe(e, root, "r", 262, (d) => (pull = d), () => (side = true))}></div>
  {/if}
  {#if side || pull}
    {#if side}<button class="h-scrim lite" onclick={() => (side = false)} aria-label={t("Закрыть меню", "Close the menu")}></button>{/if}
    <aside class:drag={!side} style:transform={side ? null : `translateX(${262 - pull}px)`} aria-label={t("Меню", "Menu")}>
      <div class="qk">{#each quick as x (x.icon === "x" ? "arrow-clockwise" : x.icon)}<button disabled={x.off} class:on={x.on} onclick={x.act} aria-label={x.label}><Icon name={x.icon} size="24px" /></button>{/each}</div>
      <div class="ml" role="menu">{#each menu as x (x.icon)}<button role="menuitem" disabled={x.off} class:on={x.on} onclick={x.act}><Icon name={x.icon} size="22px" /><span>{x.label}</span>{#if x.val}<small>{x.val}</small>{/if}{#if x.on}<Icon name="check" size="17px" />{/if}</button>{/each}</div>
    </aside>
  {/if}

  {#if over === "tabs"}
    <div class="h-view"><div class="h-top"><button onclick={() => (over = null)}><Icon name="caret-left" size="20px" />{t("Вкладки", "Tabs")}</button><span class="sp"></span><button class="h-ab tx" disabled={sim.tabs.length < 2} onclick={() => { over = null; m.closeAll(); }}>{t("Закрыть все", "Close all")}</button><button class="h-ab" onclick={() => { over = null; m.newTab(); }} aria-label={t("Новая вкладка", "New tab")}><Icon name="plus" /></button></div>
      <div class="h-list">{#each sim.tabs as x, i (x.id)}<div class="h-row tl" class:cur={i === sim.ti}><button class="h-go" onclick={() => { over = null; sim.switchTab(i); }}><span class="th"><Thumb {sim} tab={x} scale={0.24} /></span><span class="tx"><b>{m.title(x)}</b><small>{m.tabUrl(x) === "newtab" ? t("Стартовая страница", "Start page") : host(m.tabUrl(x))}</small></span></button><button class="h-x" onclick={() => m.shut(i)} aria-label="{t('Закрыть', 'Close')}: {m.title(x)}"><Icon name="x" /></button></div>{/each}
        {#if sim.closed.length}<button class="h-row" onclick={() => { over = null; sim.reopenClosed(); }}><Icon name="arrow-counter-clockwise" size="22px" /><span class="tx"><b>{t("Вернуть закрытую вкладку", "Reopen the closed tab")}</b></span></button>{/if}</div></div>
  {:else if over === "history"}
    <div class="h-view">{@render top(t("История", "History"))}<div class="h-list">{#each [...sim.visits].reverse() as v (v.url)}<div class="h-row"><button class="h-go" onclick={() => { over = null; m.go(v.url); }}><span class="h-fv" style:background={m.fav(v.url)?.color ?? "#777"}>{m.fav(v.url)?.letter ?? "W"}</span><span class="tx"><b>{v.title}</b><small>{host(v.url)}, {ago(sim, v.at)}</small></span></button><button class="h-x" onclick={() => (sim.visits = sim.visits.filter((x) => x.url !== v.url))} aria-label="{t('Удалить', 'Delete')}: {v.title}"><Icon name="x" /></button></div>{:else}<p class="h-none">{t("История пуста.", "No history.")}</p>{/each}{#if sim.visits.length}<div class="pd"><button class="h-btn" onclick={() => (sim.visits = [])}>{t("Очистить историю", "Clear history")}</button></div>{/if}</div></div>
  {:else if over === "downloads"}
    <div class="h-view">{@render top(t("Загрузки", "Downloads"))}<div class="h-list">{#each p.v.files as f (f.at)}<div class="h-row"><button class="h-go" onclick={() => { over = null; m.go(f.url); }}><Icon name={PLACES.find((x) => x[0] === f.to)![1]} size="25px" /><span class="tx"><b>{f.file}</b><small>{place(f.to)}, {f.kb} {t("КБ", "KB")}, {ago(sim, f.at)}</small></span></button><button class="h-x" onclick={() => p.patch({ files: p.v.files.filter((x) => x.at !== f.at) })} aria-label="{t('Удалить', 'Delete')}: {f.file}"><Icon name="x" /></button></div>{:else}<p class="h-none">{t("Здесь появятся файлы, скачанные в телефон и в облако.", "Files saved to the phone and to the cloud will be listed here.")}</p>{/each}</div></div>
  {:else if over === "settings"}
    <div class="h-view">{@render top(t("Настройки", "Settings"))}<div class="h-list">
      <p class="h-sec">{t("Картинка с сервера", "Picture from the server")}</p>
      <div class="h-row"><span class="tx"><b>{t("Качество", "Quality")}</b><small>{QN[p.v.q - 1]}</small></span>{@render levels()}</div>
      <button class="h-row" role="checkbox" aria-checked={p.v.seams} onclick={() => p.patch({ seams: !p.v.seams })}><span class="tx"><b>{t("Показывать полосы", "Show the strips")}</b><small class="wrap">{t("Границы картинок и вес каждой", "Edges of the pictures and the weight of each")}</small></span><span class="h-chk"></span></button>
      <p class="h-sec">{t("Страницы", "Pages")}</p>
      <div class="h-row"><span class="tx"><b>{t("Размер текста", "Text size")}</b></span><span class="sz">{#each SIZES as z (z[0])}<button class:on={p.v.text === z[0]} onclick={() => p.patch({ text: z[0] })} aria-label={t(z[1], z[2])} style:font-size="{12 + z[0] * 6}px">A</button>{/each}</span></div>
      <button class="h-row" role="checkbox" aria-checked={sim.caps.img === 1} onclick={() => m.setCap("img", sim.caps.img !== 1)}><span class="tx"><b>{t("Загружать картинки", "Load images")}</b></span><span class="h-chk"></span></button>
      <button class="h-row" role="checkbox" aria-checked={sim.caps.js === 1} onclick={() => m.setCap("js", sim.caps.js !== 1)}><span class="tx"><b>JavaScript</b><small>{t("Выполняется на сервере", "Runs on the server")}</small></span><span class="h-chk"></span></button>
      <p class="h-sec">Puffin</p>
      <button class="h-row" onclick={() => show("themes")}><span class="tx"><b>{t("Цвет панели", "Colour theme")}</b></span><span class="h-val">{t(th[1], th[2])}</span></button>
      <button class="h-row" onclick={() => sim.info()}><span class="tx"><b>{t("О браузере", "About")}</b><small>{b.sim.ver}</small></span></button>
    </div></div>
  {:else if over === "cloud"}
    <button class="h-scrim" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="h-dlg" role="dialog" aria-label={t("Облако и трафик", "Cloud and traffic")}><h2>{t("Облако и трафик", "Cloud and traffic")}</h2><div class="bd">
      {#if m.page}<p>{t("Страница открыта на сервере. Телефон получает её картинками JPEG и ничего не вычисляет сам.", "The page is open on a server. The phone gets it as JPEG pictures and computes nothing itself.")}</p>
        <dl><dt>{t("Картинки этой страницы", "Pictures of this page")}</dt><dd>{now.n} ({kb(now.pic)})</dd><dt>{t("Сама страница", "The page itself")}</dt><dd>{kb(now.code)}</dd></dl>
        <div class="cmp" aria-hidden="true"><i style:width="{Math.max(2, (now.pic / Math.max(now.pic, now.code, 1)) * 100)}%"></i><i class="g" style:width="{Math.max(2, (now.code / Math.max(now.pic, now.code, 1)) * 100)}%"></i></div>
        <p class="sm">{now.pic > now.code ? t("Картинка тяжелее кода: за скорость платят трафиком.", "The picture weighs more than the code: speed is paid for with data.") : t("Картинка легче кода: сервер сэкономил трафик.", "The picture weighs less than the code: the server saved data.")}</p>{/if}
      <dl><dt>{t("Всего страниц", "Pages so far")}</dt><dd>{p.v.pages}</dd><dt>{t("Получено картинок", "Pictures received")}</dt><dd>{kb(p.v.sent)}</dd><dt>{t("Вес самих страниц", "Weight of the pages")}</dt><dd>{kb(p.v.plain)}</dd></dl>
      <div class="ln"><span>{t("Качество", "Quality")}: {QN[p.v.q - 1]}</span>{@render levels()}</div>
      <button class="h-row" role="checkbox" aria-checked={p.v.seams} onclick={() => p.patch({ seams: !p.v.seams })}><span class="tx"><b>{t("Показывать полосы", "Show the strips")}</b></span><span class="h-chk"></span></button></div>
      <div class="bt"><button disabled={!p.v.sent} onclick={() => p.patch({ sent: 0, plain: 0, pages: 0 })}>{t("Обнулить", "Reset")}</button><button onclick={() => (over = null)}>OK</button></div></div>
  {:else if over === "save"}
    <button class="h-scrim" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="h-dlg" role="dialog" aria-label={t("Скачать", "Download")}><h2>{t("Скачать", "Download")}</h2><div class="bd"><p>{m.title()}, {kb(size)}</p><p class="sm">{t("Из облака в облако файл идёт мимо телефона. В бесплатной версии до 20 МБ.", "From cloud to cloud the file bypasses the phone. The free version takes up to 20 MB.")}</p></div>
      <div class="h-list">{#each PLACES as x (x[0])}<button class="h-row" disabled={!!saving} onclick={() => saveTo(x[0])}><Icon name={x[1]} size="24px" /><span class="tx"><b>{place(x[0])}</b></span>{#if saving?.to === x[0]}<span class="h-val">{Math.min(100, Math.round(saving.k * 100))}%</span>{/if}</button>{/each}</div></div>
  {:else if over === "share"}
    <button class="h-scrim" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="h-dlg" role="dialog" aria-label={t("Поделиться", "Share")}><h2>{t("Поделиться", "Share")}</h2><div class="h-list"><button class="h-row" onclick={() => { over = null; m.copy(m.link()); }}><Icon name="copy" size="24px" /><b>{t("Копировать ссылку", "Copy link")}</b></button><button class="h-row" onclick={() => void picture()}><Icon name="image" size="24px" /><b>{t("Картинка страницы целиком", "Picture of the whole page")}</b></button><button class="h-row" disabled={!m.web} onclick={() => { over = null; m.pin(); }}><Icon name="device-mobile" size="24px" /><b>{t("На главный экран", "Add to home screen")}</b></button></div></div>
  {:else if over === "themes"}
    <button class="h-scrim lite" onclick={() => (over = null)} aria-label={t("Закрыть", "Close")}></button>
    <div class="h-dlg" role="dialog" aria-label={t("Цвет панели", "Colour themes")}><h2>{t("Цвет панели", "Colour themes")}</h2><div class="pal">{#each THEMES as x (x[0])}<button class:on={p.v.theme === x[0]} onclick={() => p.patch({ theme: x[0] })}><i style:background="linear-gradient({x[3]} 60%, {x[4]} 60%)"></i>{t(x[1], x[2])}</button>{/each}</div><div class="bt"><button onclick={() => (over = null)}>OK</button></div></div>
  {/if}
  <Holo {m} link={(href, text) => [{ label: t("В избранное", "Add to favourites"), act: () => { if (!sim.isBookmarked(href)) sim.toggleBookmark(href, text || href); m.say(t("В избранном", "Added to favourites")); } }]} />
</div>

<style>
  .pf { padding: var(--sb, 0) 0 var(--nb, 0); background: #000; --a-bar: #ededed; --a-bg: #fff; --a-ink: #222; --a-mut: #777; } .pf :global(.vp input:not([type=submit])) { color: #222; }
  .strip { flex: none; display: flex; height: 38px; padding-top: 4px; background: color-mix(in srgb, var(--t) 72%, #000); } .tabs { flex: 1; min-width: 0; display: flex; overflow-x: auto; } .tab { flex: 0 1 150px; min-width: 104px; display: flex; align-items: center; margin-left: 2px; background: rgba(255, 255, 255, .12); color: #fff; opacity: .8; clip-path: polygon(9px 0, calc(100% - 9px) 0, 100% 100%, 0 100%); } .tab.on { background: var(--t); opacity: 1; } .tab > button:first-child { flex: 1; min-width: 0; height: 34px; padding: 0 0 0 16px; border: 0; background: transparent; text-align: left; font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .cx { flex: none; width: 34px; height: 34px; padding: 0 6px 0 0; border: 0; background: transparent; display: grid; place-items: center; } .plus { flex: none; width: 48px; border: 0; padding: 0; background: transparent; color: #fff; display: grid; place-items: center; } .plus:active, .cx:active { background: rgba(255, 255, 255, .25); }
  .abar { flex: none; display: flex; align-items: center; height: 50px; padding-left: 8px; background: var(--t); color: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .45); position: relative; z-index: 3; } .abar > button { flex: none; width: 46px; height: 50px; padding: 0; border: 0; background: transparent; display: grid; place-items: center; } .abar > button:active { background: rgba(255, 255, 255, .22); } .abar > button:disabled { opacity: .4; } .abar :global(.cnt) { --cnt-r: 2px; }
  .box, .abar input { flex: 1; min-width: 0; height: 36px; border: 0; border-radius: 2px; background: #fff; color: #222; } .box { display: flex; } .abar input { padding: 0 10px; font-size: 16px; outline: 2px solid var(--h-acc); } .url { flex: 1; min-width: 0; padding: 0 10px; border: 0; background: transparent; text-align: left; font-size: 15px; } .url span { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .url .em { color: #888; } .cl { flex: none; display: flex; align-items: center; gap: 4px; padding: 0 9px; border: 0; border-left: 1px solid #dcdfe3; background: transparent; color: var(--h-acc); font-size: 12px; font-variant-numeric: tabular-nums; }
  .body { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: #f4f4f4; } .theatre .body { background: #000; } .stage { flex: 1; display: grid; align-items: center; background: #000; } .pb { position: absolute; left: 0; right: 0; top: 0; z-index: 6; height: 3px; background: rgba(0, 0, 0, .2); } .pb i { display: block; height: 100%; background: var(--h-acc); }
  .sugg { position: absolute; inset: 0; z-index: 14; overflow-y: auto; background: #fff; color: #222; } .eng { display: flex; gap: 7px; padding: 8px 10px; background: #e9ecef; overflow-x: auto; } .eng button { flex: none; min-height: 34px; padding: 0 13px; border: 1px solid #c3c9cf; border-radius: 17px; background: #fff; font-size: 14px; } .eng .on { background: var(--h-acc); border-color: transparent; color: #fff; }
  .tongue { position: absolute; left: 50%; top: 0; z-index: 7; width: 64px; height: 30px; margin-left: -32px; border: 0; border-radius: 0 0 8px 8px; background: rgba(40, 40, 40, .7); color: #fff; display: grid; place-items: center; } .tongue::after { content: ""; position: absolute; inset: 0 -8px -14px; }
  .tbar { flex: none; display: flex; align-items: center; justify-content: flex-end; height: 56px; padding: 0 6px 0 12px; background: #14171b; color: #fff; } .tbar > button { width: 50px; height: 52px; border: 0; background: transparent; display: grid; place-items: center; border-radius: 3px; } .tbar .on { color: var(--h-acc); } .tbar > button:active { background: rgba(255, 255, 255, .2); } .ql { flex: 1; display: flex; align-items: center; gap: 8px; } .ql small { width: 92px; font-size: 12.5px; opacity: .8; }
  .lv { display: flex; } .lv button { width: 26px; height: 44px; padding: 0 0 11px; border: 0; background: transparent; display: grid; align-items: end; justify-items: center; } .lv i { width: 13px; background: #9aa3ad; opacity: .55; } .lv .on i { background: var(--h-acc); opacity: 1; }
  .edge { position: absolute; top: calc(var(--sb, 0px) + 92px); bottom: calc(var(--nb, 0px) + 60px); z-index: 8; width: 14px; touch-action: none; } .edge.l { left: 0; } .edge.r { right: 0; }
  .lite.lite { background: rgba(0, 0, 0, .4); z-index: 20; } aside { position: absolute; right: 0; top: var(--sb, 0); bottom: var(--nb, 0); z-index: 21; width: 262px; display: flex; flex-direction: column; background: color-mix(in srgb, var(--t) 82%, #000); color: #fff; box-shadow: -3px 0 14px rgba(0, 0, 0, .5); animation: in .2s cubic-bezier(.2, .8, .2, 1); } aside.drag { animation: none; } @keyframes in { from { transform: translateX(100%); } }
  .qk { flex: none; display: flex; height: 52px; background: var(--t); } .qk button { flex: 1; border: 0; background: transparent; display: grid; place-items: center; } .qk button:disabled, .ml button:disabled { opacity: .38; } .qk button:active:not(:disabled), .ml button:active:not(:disabled) { background: var(--h-acc); } .qk .on { color: #ff6b6b; } .ml { flex: 1; min-height: 0; overflow-y: auto; } .ml button { display: flex; align-items: center; gap: 13px; width: 100%; min-height: 46px; padding: 0 14px; border: 0; border-bottom: 1px solid rgba(255, 255, 255, .1); background: transparent; text-align: left; font-size: 15.5px; } .ml span { flex: 1; } .ml small { opacity: .75; font-size: 12.5px; }
  .tl.tl { min-height: 92px; } .cur { box-shadow: inset 4px 0 0 var(--h-acc); } .th { flex: none; width: 88px; height: 74px; overflow: hidden; border: 1px solid #bbb; background: #fff; } .pd { padding: 14px 12px 20px; }
  .sz { display: flex; } .sz button { min-width: 40px; height: 42px; padding: 0; border: 0; border-bottom: 3px solid transparent; background: transparent; } .sz .on { border-color: var(--h-acc); color: var(--h-acc); font-weight: 700; }
  dl { display: grid; grid-template-columns: 1fr auto; gap: 4px 12px; margin: 0 0 8px; font-size: 15px; } dt { color: #666; } dd { margin: 0; font-weight: 500; font-variant-numeric: tabular-nums; } .cmp { display: grid; gap: 3px; margin: 2px 0 8px; } .cmp i { height: 8px; background: var(--h-acc); } .cmp .g { background: #a5adb6; } .sm { font-size: 13.5px; color: #666; } .ln { display: flex; align-items: center; justify-content: space-between; border-top: 1px solid #d5d5d5; } .bd .h-row { padding: 0; border-bottom: 0; border-top: 1px solid #d5d5d5; min-height: 48px; } .bd { white-space: normal !important; }
  .pal { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; padding: 14px; } .pal button { padding: 0 0 6px; border: 2px solid transparent; border-radius: 3px; background: #e4e6e9; font-size: 13.5px; } .pal i { display: block; height: 52px; margin-bottom: 6px; } .pal .on { border-color: var(--h-acc); }
</style>
