<!--
  macOS: a menu bar that drives the running browser (its own shortcuts first, the engine as a
  fallback), the system menu with About, Settings, Force Quit, Sleep, Restart and Shut Down,
  Spotlight, Control Center, a calendar in the simulated year, a wallpaper drawn in SVG and a Dock
  with the macOS browsers of the iceberg. A skin may send "simwindow" events from its title bar:
  minimize, maximize, restore, fullscreen, unfullscreen, snap-left, snap-right. Skins that keep
  their own window state (position: fixed full screen) work too: nothing here traps them.
-->
<script lang="ts">
  import "../skins/chromium/cr.css";
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf, field } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import MenuBar from "../parts/MenuBar.svelte";
  import { SEP, savePage, printPage, findDialog, copySelection, type Menu, type MenuItem } from "../parts/menus";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, compact, w, children }: Props = $props();

  const t = (ru: string, en: string) => (prefs.lang === "ru" ? ru : en);
  const dark = $derived(prefs.dark);
  const name = $derived(nameOf(b, prefs.lang));

  type Fly = "spot" | "cc" | "nc" | "apps" | "about" | "mac" | "settings" | "force" | "shut" | "dockmenu" | null;
  let ws = $state<"max" | "restored" | "left" | "right">("max");
  let min = $state(false);
  let full = $state(false);
  let fly = $state<Fly>(null);
  let locked = $state(false);
  let restarting = $state(false);
  let bright = $state(100);
  let wifi = $state(true);
  let bt = $state(true);
  let focusOn = $state(false);
  let q = $state("");
  let winEl = $state<HTMLDivElement>();
  let left = $state(60);

  // The Dock and the wallpaper are the machine's, not the browser's: one setting for every Mac here.
  interface Mac { hide: boolean; mag: boolean; wall: number }
  const load = (): Mac => { try { return { hide: false, mag: false, wall: 0, ...JSON.parse(localStorage.getItem("desk.macos") || "{}") }; } catch { return { hide: false, mag: false, wall: 0 }; } };
  let mac = $state<Mac>(load());
  function setMac(p: Partial<Mac>) { mac = { ...mac, ...p }; try { localStorage.setItem("desk.macos", JSON.stringify(mac)); } catch { /* private mode */ } }

  $effect(() => {
    const el = winEl;
    if (!el) return;
    const on = (e: Event) => {
      const d = (e as CustomEvent<string>).detail;
      if (d === "minimize") min = true;
      else if (d === "maximize") ws = ws === "max" ? "restored" : "max";
      else if (d === "restore") ws = "restored";
      else if (d === "fullscreen") full = true;
      else if (d === "unfullscreen") full = false;
      else if (d === "snap-left" || d === "snap-l23") ws = "left";
      else if (d === "snap-right" || d === "snap-r13") ws = "right";
    };
    el.addEventListener("simwindow", on);
    return () => el.removeEventListener("simwindow", on);
  });

  // ---------- clock ----------
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 10000); return () => clearInterval(id); });
  const simNow = $derived.by(() => { const d = new Date(now); d.setFullYear(b.sim.year); if (b.id === "atlas") d.setMonth(6, 20); if (b.id === "mighty") d.setMonth(9, 20); return d; }); // Atlas closed on 9 August 2026, Mighty on 13 November 2022
  const loc = $derived(prefs.lang === "ru" ? "ru-RU" : "en-US");
  const hm = $derived(simNow.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }));
  const day = $derived(simNow.toLocaleDateString(loc, { weekday: "short", day: "numeric", month: "short" }).replace(/\./g, "").replace(/,/g, ""));
  let mon = $state<number | null>(null);
  const cm = $derived(mon ?? simNow.getMonth());
  const days = $derived.by(() => {
    const start = (new Date(b.sim.year, cm, 1).getDay() + (prefs.lang === "ru" ? 6 : 0)) % 7;
    return [...Array(start).fill(0), ...Array.from({ length: new Date(b.sim.year, cm + 1, 0).getDate() }, (_, i) => i + 1)];
  });
  const weekdays = $derived(prefs.lang === "ru" ? ["П", "В", "С", "Ч", "П", "С", "В"] : ["S", "M", "T", "W", "T", "F", "S"]);

  // ---------- apps ----------
  const apps = $derived(BROWSERS.filter((x) => x.sim.desk === "macos").sort((a, c) => c.bracket - a.bracket || nameOf(a, "en").localeCompare(nameOf(c, "en"))));
  const hit = (x: Browser) => (nameOf(x, "ru") + " " + nameOf(x, "en")).toLowerCase().includes(q.trim().toLowerCase());
  const appHits = $derived(q.trim() ? apps.filter(hit) : apps);
  const pageHits = $derived(q.trim() ? [...sim.visits].reverse().filter((v) => (v.title + v.url).toLowerCase().includes(q.trim().toLowerCase())).slice(0, 4) : []);
  const tiles = $derived(apps.length + 3);
  const tile = $derived(Math.max(28, Math.min(48, (w - 90) / tiles - 8)));
  function launch(x: Browser) {
    fly = null; q = "";
    if (x.id === b.id) { min = false; return; }
    location.hash = "#/run/" + x.id;
  }
  function openPage(u: string) { fly = null; q = ""; min = false; sim.go(u); }

  // Dock magnification follows the pointer.
  let px = $state<number | null>(null);
  let dockEl = $state<HTMLDivElement>();
  function scaleOf(i: number) {
    if (!mac.mag || px === null || !dockEl) return 1;
    const el = dockEl.querySelectorAll<HTMLElement>(".dt")[i];
    if (!el) return 1;
    const c = el.offsetLeft + el.offsetWidth / 2;
    return 1 + 0.55 * Math.max(0, 1 - Math.abs(px - c) / (tile * 2.4));
  }
  let dockUp = $state(false);
  const dockGone = $derived(mac.hide && !dockUp && fly !== "dockmenu" && !min);

  // ---------- menu bar ----------
  /** Press a shortcut in the browser; when the skin does not use it, do the engine's version. */
  function press(key: string, fallback: () => void, o: { shift?: boolean; alt?: boolean } = {}) {
    min = false;
    const e = new KeyboardEvent("keydown", { key, metaKey: true, shiftKey: !!o.shift, altKey: !!o.alt });
    let used = false;
    try { used = !!sim.onKey?.(e, false); } catch { used = false; }
    if (!used) fallback();
  }
  const other = $derived(prefs.lang === "ru" ? "en" : "ru");
  const recent = $derived([...sim.visits].reverse());
  const label = (u: string, title: string) => { const s = title || u; return s.length > 46 ? s.slice(0, 45) + "…" : s; };

  const menus = $derived<Menu[]>([
    {
      label: t("Меню системы", "System menu"), items: [
        { label: t("Об этом Mac", "About This Mac"), act: () => (fly = "mac") },
        SEP,
        { label: t("Системные настройки...", "System Settings..."), act: () => (fly = "settings") },
        { label: t("Приложения", "Apps"), act: () => { q = ""; fly = "apps"; } },
        {
          label: t("Недавние объекты", "Recent Items"), disabled: !recent.length,
          items: recent.length ? recent.slice(0, 10).map((v) => ({ label: label(v.url, v.title), act: () => openPage(v.url) })) : undefined,
        },
        SEP,
        { label: t("Завершить принудительно...", "Force Quit..."), key: "⌥⌘⎋", act: () => (fly = "force") },
        SEP,
        { label: t("Режим сна", "Sleep"), act: () => (locked = true) },
        { label: t("Перезагрузить", "Restart"), act: restart },
        { label: t("Выключить...", "Shut Down..."), act: shut },
        SEP,
        { label: t("Заблокировать экран", "Lock Screen"), key: "⌃⌘Q", act: () => (locked = true) },
      ],
    },
    {
      label: name, items: [
        { label: t(`О программе ${name}`, `About ${name}`), act: () => (fly = "about") },
        SEP,
        { label: t("Настройки...", "Settings..."), key: "⌘,", act: () => press(",", () => (fly = "settings")) },
        ...(((sim as any).macAppItems?.() ?? []) as MenuItem[]),
        SEP,
        { label: t(`Скрыть ${name}`, `Hide ${name}`), key: "⌘H", act: () => (min = true) },
        { label: t("Показать все", "Show All"), disabled: !min, act: () => (min = false) },
        SEP,
        { label: t(`Завершить ${name}`, `Quit ${name}`), key: "⌘Q", act: () => sim.exit() },
      ],
    },
    {
      label: t("Файл", "File"), items: [
        { label: t("Новая вкладка", "New Tab"), key: "⌘T", act: () => press("t", () => sim.newTab()) },
        { label: t("Открыть адрес...", "Open Location..."), key: "⌘L", act: () => press("l", () => sim.openLocation()) },
        { label: t("Вернуть закрытую вкладку", "Reopen Closed Tab"), key: "⇧⌘T", disabled: !sim.closed.length, act: () => press("t", () => sim.reopenClosed(), { shift: true }) },
        SEP,
        { label: t("Закрыть вкладку", "Close Tab"), key: "⌘W", act: () => press("w", () => sim.closeTab()) },
        { label: t("Сохранить как...", "Save As..."), key: "⌘S", act: () => press("s", () => savePage(sim)) },
        SEP,
        { label: t("Напечатать...", "Print..."), key: "⌘P", act: () => press("p", () => printPage(sim)) },
      ],
    },
    {
      label: t("Правка", "Edit"), items: [
        { label: t("Скопировать", "Copy"), key: "⌘C", act: copySelection },
        { label: t("Скопировать адрес страницы", "Copy Page Address"), disabled: !sim.url || sim.url === "newtab", act: () => { navigator.clipboard?.writeText("http://" + sim.url).catch(() => {}); say(t("Адрес скопирован", "Address copied")); } },
        { label: t("Выбрать все", "Select All"), key: "⌘A", act: () => sim.selectAll() },
        SEP,
        { label: t("Найти...", "Find..."), key: "⌘F", act: () => press("f", () => findDialog(sim)) },
        { label: t("Найти далее", "Find Next"), key: "⌘G", disabled: !sim.find?.count, act: () => sim.findStep(1) },
        { label: t("Найти ранее", "Find Previous"), key: "⇧⌘G", disabled: !sim.find?.count, act: () => sim.findStep(-1) },
      ],
    },
    {
      label: t("Вид", "View"), items: [
        { label: t("Перезагрузить страницу", "Reload This Page"), key: "⌘R", act: () => press("r", () => sim.reload()) },
        { label: t("Остановить", "Stop"), key: "⌘.", disabled: !sim.tab?.busy, act: () => sim.stop() },
        SEP,
        { label: t("Реальный размер", "Actual Size"), key: "⌘0", disabled: sim.zoom === 1, act: () => sim.setZoom(1) },
        { label: t("Увеличить", "Zoom In"), key: "⌘+", disabled: sim.zoom >= 3, act: () => sim.zoomIn() },
        { label: t("Уменьшить", "Zoom Out"), key: "⌘−", disabled: sim.zoom <= 0.3, act: () => sim.zoomOut() },
        SEP,
        { label: other === "en" ? t("Показать страницу по-английски", "") : t("", "Show Page in Russian"), checked: !!sim.pageLang, act: () => sim.translate(sim.pageLang ? null : other) },
        { label: t("Исходный код страницы", "Page Source"), key: "⌥⌘U", disabled: !sim.page || sim.url === "newtab", act: () => sim.newTab("view-source:" + sim.url) },
        SEP,
        { label: t("На весь экран", "Enter Full Screen"), key: "⌃⌘F", act: goFull },
      ],
    },
    {
      label: t("История", "History"), items: [
        { label: t("Назад", "Back"), key: "⌘[", disabled: !sim.canBack, act: () => sim.back() },
        { label: t("Вперёд", "Forward"), key: "⌘]", disabled: !sim.canFwd, act: () => sim.fwd() },
        { label: t("Домой", "Home"), key: "⇧⌘H", act: () => { min = false; sim.home(); } },
        SEP,
        ...(recent.length ? recent.slice(0, 12).map((v) => ({ label: label(v.url, v.title), act: () => openPage(v.url) })) : [{ label: t("История пуста", "No history yet"), disabled: true }]),
      ],
    },
    {
      label: t("Закладки", "Bookmarks"), items: [
        { label: sim.isBookmarked() ? t("Удалить закладку", "Remove Bookmark") : t("Добавить закладку", "Add Bookmark"), key: "⌘D", disabled: !sim.url || sim.url === "newtab", act: () => { const was = sim.isBookmarked(); sim.toggleBookmark(); say(was ? t("Закладка удалена", "Bookmark removed") : t("Закладка добавлена", "Bookmark added")); } },
        SEP,
        ...sim.bookmarks.map((x) => ({ label: label(x.url, x.title), act: () => openPage(x.url) })),
      ],
    },
    {
      label: t("Окно", "Window"), items: [
        { label: t("Убрать в Dock", "Minimize"), key: "⌘M", disabled: min, act: () => (min = true) },
        { label: ws === "max" ? t("Изменить масштаб", "Zoom") : t("Заполнить экран", "Fill"), act: () => { min = false; ws = ws === "max" ? "restored" : "max"; } },
        {
          label: t("Переместить и изменить размер", "Move & Resize"), items: [
            { label: t("Левая половина", "Left Half"), checked: ws === "left", act: () => { min = false; ws = "left"; } },
            { label: t("Правая половина", "Right Half"), checked: ws === "right", act: () => { min = false; ws = "right"; } },
            { label: t("По центру", "Center"), checked: ws === "restored", act: () => { min = false; ws = "restored"; } },
            { label: t("Заполнить", "Fill"), checked: ws === "max", act: () => { min = false; ws = "max"; } },
          ],
        },
        SEP,
        ...sim.tabs.slice(0, 12).map((x, i): MenuItem => ({ label: label(x.h[x.i] ?? "", x.title) || t("Новая вкладка", "New Tab"), checked: i === sim.ti, act: () => { min = false; sim.switchTab(i); } })),
      ],
    },
    {
      label: t("Справка", "Help"), items: [
        { label: t(`Справка ${name}`, `${name} Help`), act: () => openPage("wiki.ice/" + b.id) },
        { label: t("Древо браузеров", "Browser Family Tree"), act: () => openPage("wiki.ice/tree") },
        SEP,
        { label: t("Карточка на айсберге", "Card on the Iceberg"), act: () => sim.info() },
      ],
    },
  ]);
  // A skin may add menus before Help (sim.macMenus, Mighty's Debug menu) and items to its app menu (sim.macAppItems).
  const own = $derived<Menu[]>((sim as any).macMenus?.() ?? []);
  // Narrow windows keep the first menus; the rest would not fit beside the status items.
  const shownMenus = $derived(w < 900 ? [...menus.slice(0, 3), ...menus.slice(5, 7), ...own, menus[8]] : [...menus.slice(0, 8), ...own, menus[8]]);

  function goFull() { full = !full; if (full) { min = false; say(t("Чтобы выйти, подведите указатель к верхнему краю или нажмите Esc", "Move the pointer to the top edge or press Esc to exit")); } }

  let toast = $state("");
  let toastTimer: ReturnType<typeof setTimeout> | undefined;
  function say(s: string) { toast = s; clearTimeout(toastTimer); toastTimer = setTimeout(() => (toast = ""), 2000); }

  function restart() {
    fly = null;
    restarting = true;
    setTimeout(() => { restarting = false; sim.tabs = []; sim.ti = 0; sim.boot(); ws = "max"; min = false; full = false; }, 2000);
  }
  let shutTimer: ReturnType<typeof setInterval> | undefined;
  function shut() {
    fly = "shut";
    left = 60;
    clearInterval(shutTimer);
    shutTimer = setInterval(() => { if (fly !== "shut") { clearInterval(shutTimer); return; } if (--left <= 0) { clearInterval(shutTimer); sim.exit(); } }, 1000);
  }
  $effect(() => () => { clearInterval(shutTimer); clearTimeout(toastTimer); });

  function onkeydowncapture(e: KeyboardEvent) {
    if (compact) return;
    if (e.key === "Escape") {
      if (locked) { locked = false; e.stopPropagation(); e.preventDefault(); return; }
      if (fly) { fly = null; e.stopPropagation(); e.preventDefault(); return; }
      if (full) { full = false; e.stopPropagation(); e.preventDefault(); }
    }
    if (e.metaKey && e.code === "Space") { q = ""; fly = "spot"; e.preventDefault(); e.stopPropagation(); }
  }
  $effect(() => {
    if (!fly) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-macfly]")) fly = null; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
  const toggle = (f: Fly) => { q = ""; mon = null; fly = fly === f ? null : f; };

  const osName = $derived(b.sim.year >= 2025 ? "macOS Tahoe" : b.sim.year === 2024 ? "macOS Sequoia" : b.sim.year === 2023 ? "macOS Sonoma"
    // Earlier years by release date: Ventura 2022-10-24, Monterey 2021-10-25, Big Sur 2020-11-12, Catalina before.
    : simNow >= new Date(2022, 9, 24) ? "macOS Ventura" : simNow >= new Date(2021, 9, 25) ? "macOS Monterey" : simNow >= new Date(2020, 10, 12) ? "macOS Big Sur" : "macOS Catalina");
  const WALLS: { n: [string, string]; l: string[]; d: string[] }[] = [
    { n: ["Озеро", "Lake"], l: ["#dff0ff", "#a9d2ff", "#6fb1fb", "#3a86ee", "#1c5fd6", "#7fe0e6"], d: ["#070b1c", "#0e1b46", "#14307c", "#1547a8", "#0b2b6e", "#1c8fa8"] },
    { n: ["Закат", "Sunset"], l: ["#fff0dd", "#ffcf9e", "#ff9f78", "#f26a6f", "#b8458c", "#ffe08a"], d: ["#150a16", "#3a1430", "#6e1f45", "#a5374c", "#4a1a52", "#d98a3c"] },
    { n: ["Хвоя", "Pine"], l: ["#eaf6ea", "#bfe3c7", "#86c79d", "#3f9a78", "#1d6a5c", "#e7efa0"], d: ["#060f0d", "#0d2a24", "#12493d", "#1c6b54", "#0b322d", "#9aa83e"] },
  ];
  const wall = $derived((WALLS[mac.wall] ?? WALLS[0])[dark ? "d" : "l"]);
</script>

<svelte:window {onkeydowncapture} />

{#if compact}
  <div class="macc">{@render children()}</div>
{:else}
  <div class="mac" class:dark class:full style:--tile="{tile}px">
    <svg class="wall" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <linearGradient id="mw0" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color={wall[0]} /><stop offset="1" stop-color={wall[1]} /></linearGradient>
        <linearGradient id="mw1" x1="0" y1="0" x2="1" y2=".4"><stop offset="0" stop-color={wall[1]} /><stop offset="1" stop-color={wall[2]} /></linearGradient>
        <linearGradient id="mw2" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color={wall[5]} /><stop offset=".45" stop-color={wall[2]} /><stop offset="1" stop-color={wall[3]} /></linearGradient>
        <linearGradient id="mw3" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color={wall[3]} /><stop offset="1" stop-color={wall[4]} /></linearGradient>
        <linearGradient id="mw4" x1="1" y1="0" x2="0" y2=".6"><stop offset="0" stop-color={wall[4]} /><stop offset=".6" stop-color={wall[3]} /><stop offset="1" stop-color={wall[5]} /></linearGradient>
        <filter id="mwb" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="1.2" /></filter>
        <filter id="mws" x="-10%" y="-30%" width="120%" height="160%"><feGaussianBlur stdDeviation="26" /></filter>
      </defs>
      <rect width="1600" height="1000" fill="url(#mw0)" />
      <path d="M-40 470C230 250 470 300 760 440S1330 560 1660 250V1040H-40Z" fill={wall[4]} opacity=".25" filter="url(#mws)" />
      <path d="M-40 430C230 210 470 260 760 400S1330 520 1660 210V1040H-40Z" fill="url(#mw1)" filter="url(#mwb)" />
      <path d="M-40 620C180 470 420 700 720 600S1240 260 1660 500V1040H-40Z" fill={wall[4]} opacity=".3" filter="url(#mws)" />
      <path d="M-40 580C180 430 420 660 720 560S1240 220 1660 460V1040H-40Z" fill="url(#mw2)" filter="url(#mwb)" />
      <path d="M-40 720C260 860 520 590 860 730S1420 820 1660 610V1040H-40Z" fill={wall[4]} opacity=".35" filter="url(#mws)" />
      <path d="M-40 690C260 830 520 560 860 700S1420 790 1660 580V1040H-40Z" fill="url(#mw3)" filter="url(#mwb)" />
      <path d="M-40 900C320 720 640 960 980 850S1480 740 1660 850V1040H-40Z" fill="url(#mw4)" filter="url(#mwb)" />
    </svg>

    <div class="area" class:nodock={mac.hide}>
      <div class="win s-{ws}" class:min class:full bind:this={winEl}>{@render children()}</div>
    </div>

    <div class="mbar" class:peek={full}>
      <div class="menus"><MenuBar menus={shownMenus} /></div>
      <div class="stat">
        {#if focusOn}<span class="si st" title={t("Фокусирование", "Focus")}><Icon name="moon" size="15px" /></span>{/if}
        <span class="si st bat" title={t("Аккумулятор: 84%", "Battery: 84%")}><i></i></span>
        <button class="si" data-macfly onclick={() => toggle("cc")} aria-label={t("Пункт управления: Wi-Fi", "Control Center: Wi-Fi")} title="Wi-Fi"><Icon name={wifi ? "wifi-high" : "wifi-slash"} size="16px" /></button>
        <button class="si" data-macfly class:on={fly === "spot"} onclick={() => toggle("spot")} aria-label="Spotlight" title="Spotlight"><Icon name="magnifying-glass" size="15px" /></button>
        <button class="si" data-macfly class:on={fly === "cc"} onclick={() => toggle("cc")} aria-label={t("Пункт управления", "Control Center")} title={t("Пункт управления", "Control Center")}>
          <svg viewBox="0 0 18 14" class="ccg"><rect x=".7" y=".7" width="16.6" height="5.2" rx="2.6" /><circle cx="14.4" cy="3.3" r="1.5" class="f" /><rect x=".7" y="8.1" width="16.6" height="5.2" rx="2.6" class="f" /></svg>
        </button>
        <button class="clk" data-macfly class:on={fly === "nc"} onclick={() => toggle("nc")} aria-label={t("Часы и календарь", "Clock and calendar")}><span>{day}</span><span>{hm}</span></button>
      </div>
    </div>

    {#if mac.hide}<div class="dockzone" role="presentation" onpointerenter={() => (dockUp = true)}></div>{/if}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="dockwrap" class:gone={dockGone || full} onpointerleave={() => { dockUp = false; px = null; }}>
      <div class="dock" role="toolbar" tabindex="-1" aria-label="Dock" bind:this={dockEl} onpointermove={(e) => { if (mac.mag && dockEl) px = e.clientX - dockEl.getBoundingClientRect().left; }}
        oncontextmenu={(e) => { e.preventDefault(); fly = "dockmenu"; }}>
        <button class="dt" data-macfly style:--z={scaleOf(0)} onclick={() => toggle("apps")} aria-label={t("Приложения", "Apps")}>
          <span class="sq appsq">{#each Array(9) as _, i (i)}<i style:--h={i * 40}></i>{/each}</span><span class="tip">{t("Приложения", "Apps")}</span>
        </button>
        {#each apps as x, i (x.id)}
          <button class="dt" style:--z={scaleOf(i + 1)} onclick={() => launch(x)} aria-label={nameOf(x, prefs.lang)}>
            <span class="sq">{@html mark(x)}</span><span class="tip">{nameOf(x, prefs.lang)}</span>{#if x.id === b.id}<b class="run"></b>{/if}
          </button>
        {/each}
        <button class="dt" data-macfly style:--z={scaleOf(apps.length + 1)} onclick={() => toggle("settings")} aria-label={t("Системные настройки", "System Settings")}>
          <span class="sq setsq"><Icon name="gear" size="70%" /></span><span class="tip">{t("Системные настройки", "System Settings")}</span>
        </button>
        <button class="dsep" data-macfly onclick={() => toggle("dockmenu")} aria-label={t("Параметры Dock", "Dock options")} title={t("Параметры Dock", "Dock options")}><i></i></button>
        {#if min}
          <button class="dt" onclick={() => (min = false)} aria-label={t("Развернуть окно", "Restore window")}>
            <span class="mini"><i></i><span>{@html mark(b)}</span></span><span class="tip">{sim.tab?.title || name}</span>
          </button>
        {/if}
        <button class="dt" data-macfly style:--z={scaleOf(apps.length + 2)} onclick={() => { min = !min; }} aria-label={min ? t("Показать окно", "Show window") : t("Показать рабочий стол", "Show Desktop")}>
          <span class="sq desksq"><i></i></span><span class="tip">{min ? t("Показать окно", "Show window") : t("Рабочий стол", "Show Desktop")}</span>
        </button>
      </div>
    </div>

    {#if fly === "dockmenu"}
      <div class="glass dkm" data-macfly role="menu">
        <button role="menuitemcheckbox" aria-checked={mac.hide} onclick={() => { setMac({ hide: !mac.hide }); fly = null; }}>{mac.hide ? t("Не скрывать Dock", "Turn Hiding Off") : t("Скрывать Dock", "Turn Hiding On")}</button>
        <button role="menuitemcheckbox" aria-checked={mac.mag} onclick={() => { setMac({ mag: !mac.mag }); fly = null; }}>{mac.mag ? t("Выключить увеличение", "Turn Magnification Off") : t("Включить увеличение", "Turn Magnification On")}</button>
        <hr />
        <button role="menuitem" onclick={() => (fly = "settings")}>{t("Настройки Dock...", "Dock Settings...")}</button>
      </div>
    {/if}

    {#if fly === "spot" || fly === "apps"}
      <div class="glass spot" class:big={fly === "apps"} data-macfly role="dialog" aria-label={fly === "apps" ? t("Приложения", "Apps") : "Spotlight"}>
        <label class="sin"><Icon name="magnifying-glass" size="22px" />
          <!-- svelte-ignore a11y_autofocus -->
          <input bind:value={q} autofocus placeholder={fly === "apps" ? t("Поиск приложений", "Search apps") : t("Поиск Spotlight", "Spotlight Search")} spellcheck="false" autocomplete="off"
            onkeydown={(e) => { if (e.key === "Enter" && q.trim()) { if (appHits[0]) launch(appHits[0]); else openPage(pageHits[0]?.url ?? q); } }} /></label>
        {#if fly === "apps"}
          <div class="agrid">
            {#each appHits as x (x.id)}
              <button onclick={() => launch(x)}><span class="sq">{@html mark(x)}</span><span>{nameOf(x, prefs.lang)}</span></button>
            {:else}<p>{t("Ничего не найдено", "No Results")}</p>{/each}
          </div>
        {:else}
          <div class="slist">
            <h4>{q.trim() ? t("Приложения", "Applications") : t("Браузеры для Mac", "Mac browsers")}</h4>
            {#each appHits.slice(0, q.trim() ? 5 : 6) as x (x.id)}
              <button onclick={() => launch(x)}><span class="sq">{@html mark(x)}</span><span>{nameOf(x, prefs.lang)}</span><small>{field(x, "by", prefs.lang)}</small></button>
            {:else}<p>{t("Приложений не найдено", "No applications found")}</p>{/each}
            {#if pageHits.length}<h4>{t("Недавние страницы", "Recent pages")}</h4>{/if}
            {#each pageHits as v (v.url)}
              <button onclick={() => openPage(v.url)}><span class="pi"><Icon name="globe" size="18px" /></span><span>{v.title}</span><small>{v.url.split("/")[0]}</small></button>
            {/each}
            {#if q.trim()}<h4>{t("Интернет", "Web")}</h4><button onclick={() => openPage(q)}><span class="pi"><Icon name="magnifying-glass" size="18px" /></span><span>{q}</span><small>{t("Искать", "Search")}</small></button>{/if}
          </div>
        {/if}
      </div>
    {/if}

    {#if fly === "cc"}
      <div class="cc" data-macfly role="dialog" aria-label={t("Пункт управления", "Control Center")}>
        <div class="glass c2">
          <button class:on={wifi} onclick={() => (wifi = !wifi)} aria-pressed={wifi}><i><Icon name={wifi ? "wifi-high" : "wifi-slash"} size="16px" /></i><span><b>Wi-Fi</b><small>{wifi ? "Floe-5G" : t("Выкл.", "Off")}</small></span></button>
          <button class:on={bt} onclick={() => (bt = !bt)} aria-pressed={bt}><i><Icon name="share-network" size="16px" /></i><span><b>Bluetooth</b><small>{bt ? t("Вкл.", "On") : t("Выкл.", "Off")}</small></span></button>
        </div>
        <button class="glass c1" class:on={focusOn} onclick={() => (focusOn = !focusOn)} aria-pressed={focusOn}><i><Icon name="moon" size="16px" /></i><b>{t("Фокусирование", "Focus")}</b></button>
        <button class="glass c1" class:on={dark} onclick={() => prefs.setTheme(dark ? "light" : "dark")} aria-pressed={dark}><i><Icon name="circle-half" size="16px" /></i><b>{t("Тёмный режим", "Dark Mode")}</b></button>
        <label class="glass sld"><b>{t("Экран", "Display")}</b><span><Icon name="sun" size="16px" /><input type="range" min="30" max="100" bind:value={bright} aria-label={t("Яркость", "Brightness")} /></span></label>
        <button class="glass c1 wide" class:on={prefs.sound} onclick={() => prefs.setSound(!prefs.sound)} aria-pressed={prefs.sound}><i><Icon name={prefs.sound ? "speaker-high" : "speaker-slash"} size="16px" /></i><b>{t("Звук", "Sound")}</b></button>
      </div>
    {/if}

    {#if fly === "nc"}
      <div class="nc" data-macfly role="dialog" aria-label={t("Календарь", "Calendar")}>
        <div class="glass ncd"><b>{simNow.toLocaleDateString(loc, { weekday: "long" })}</b><span>{simNow.getDate()}</span><small>{t("Событий нет", "No events today")}</small></div>
        <div class="glass ncc">
          <div class="cmh"><b>{new Date(b.sim.year, cm, 1).toLocaleDateString(loc, { month: "long", year: "numeric" })}</b>
            <button onclick={() => (mon = (cm + 11) % 12)} aria-label={t("Предыдущий месяц", "Previous month")}><Icon name="caret-left" size="13px" /></button>
            <button onclick={() => (mon = (cm + 1) % 12)} aria-label={t("Следующий месяц", "Next month")}><Icon name="caret-right" size="13px" /></button></div>
          <div class="cg">{#each weekdays as d, i (i)}<small>{d}</small>{/each}{#each days as d, i (i)}<span class:today={d === simNow.getDate() && cm === simNow.getMonth()}>{d || ""}</span>{/each}</div>
        </div>
        <div class="glass ncn"><b>{t("Недавние страницы", "Recent pages")}</b>
          {#each recent.slice(0, 3) as v (v.url)}<button onclick={() => openPage(v.url)}>{v.title}<small>{v.url.split("/")[0]}</small></button>{:else}<small>{t("Нет новых уведомлений", "No new notifications")}</small>{/each}</div>
      </div>
    {/if}

    {#if fly === "about" || fly === "mac" || fly === "settings" || fly === "force" || fly === "shut"}
      <div class="pnl {fly}" data-macfly role="dialog" aria-label={fly === "about" ? t(`О программе ${name}`, `About ${name}`) : fly === "mac" ? t("Об этом Mac", "About This Mac") : fly === "settings" ? t("Системные настройки", "System Settings") : fly === "force" ? t("Принудительное завершение", "Force Quit Applications") : t("Выключение", "Shut Down")}>
        {#if fly !== "shut"}<button class="pxr" onclick={() => (fly = null)} aria-label={t("Закрыть панель", "Close panel")}><svg viewBox="0 0 12 12"><path d="M3.5 3.5l5 5M8.5 3.5l-5 5" /></svg></button>{/if}
        {#if fly === "about"}
          <span class="bigsq sq">{@html mark(b)}</span>
          <h2>{name}</h2>
          <p>{b.sim.ver}</p>
          <p class="dim">{t("Движок", "Engine")}: {field(b, "eng", prefs.lang)}</p>
          <p class="dim">{field(b, "by", prefs.lang)}</p>
          <button class="pb" onclick={() => { fly = null; sim.info(); }}>{t("Карточка на айсберге", "Card on the Iceberg")}</button>
        {:else if fly === "mac"}
          <svg class="laptop" viewBox="0 0 200 124" aria-hidden="true"><rect x="28" y="6" width="144" height="96" rx="8" fill="#1b1b1e" /><rect x="33" y="11" width="134" height="84" rx="3" fill="url(#mw2)" /><path d="M8 102h184l-6 10a6 6 0 0 1-5 3H19a6 6 0 0 1-5-3z" fill="#c9ccd1" /><path d="M82 102h36v2a4 4 0 0 1-4 4H86a4 4 0 0 1-4-4z" fill="#9ea2a8" /></svg>
          <h2>MacBook Pro</h2>
          <dl>
            <dt>{t("Система", "System")}</dt><dd>{osName}</dd>
            <dt>{t("Экран", "Display")}</dt><dd>{w} × {typeof innerHeight === "number" ? innerHeight : 900}</dd>
            <dt>{t("Браузеров на айсберге", "Browsers on the iceberg")}</dt><dd>{apps.length}</dd>
            <dt>{t("Год симуляции", "Simulated year")}</dt><dd>{b.sim.year}</dd>
          </dl>
          <button class="pb" onclick={() => (fly = "settings")}>{t("Подробнее...", "More Info...")}</button>
        {:else if fly === "settings"}
          <h2>{t("Системные настройки", "System Settings")}</h2>
          <h3>{t("Оформление", "Appearance")}</h3>
          <div class="looks">
            {#each [["light", t("Светлое", "Light")], ["dark", t("Тёмное", "Dark")], ["auto", t("Авто", "Auto")]] as [v, l] (v)}
              <button class:on={prefs.theme === v} onclick={() => prefs.setTheme(v as "light" | "dark" | "auto")} aria-pressed={prefs.theme === v}><i class="lk-{v}"></i>{l}</button>
            {/each}
          </div>
          <h3>{t("Обои", "Wallpaper")}</h3>
          <div class="looks">
            {#each WALLS as x, i (i)}
              <button class:on={mac.wall === i} onclick={() => setMac({ wall: i })} aria-pressed={mac.wall === i}><i style:background="linear-gradient(150deg,{x[dark ? 'd' : 'l'][1]},{x[dark ? 'd' : 'l'][5]} 40%,{x[dark ? 'd' : 'l'][3]} 70%,{x[dark ? 'd' : 'l'][4]})"></i>{t(...x.n)}</button>
            {/each}
          </div>
          <h3>{t("Рабочий стол и Dock", "Desktop & Dock")}</h3>
          <label class="srow"><span>{t("Автоматически скрывать и показывать Dock", "Automatically hide and show the Dock")}</span><input type="checkbox" checked={mac.hide} onchange={() => setMac({ hide: !mac.hide })} /></label>
          <label class="srow"><span>{t("Увеличение", "Magnification")}</span><input type="checkbox" checked={mac.mag} onchange={() => setMac({ mag: !mac.mag })} /></label>
          <label class="srow"><span>{t("Звуки", "Sound effects")}</span><input type="checkbox" checked={prefs.sound} onchange={() => prefs.setSound(!prefs.sound)} /></label>
        {:else if fly === "force"}
          <p>{t("Если приложение долго не отвечает, выберите его и нажмите «Завершить».", "If an app doesn't respond for a while, select its name and click Force Quit.")}</p>
          <div class="fl"><span class="sq">{@html mark(b)}</span>{name}</div>
          <div class="pf"><button class="pb pri" onclick={() => sim.exit()}>{t("Завершить", "Force Quit")}</button></div>
        {:else}
          <span class="pwi"><Icon name="power" size="34px" /></span>
          <h2>{t("Выключить компьютер?", "Are you sure you want to shut down your computer now?")}</h2>
          <p class="dim">{t(`Если ничего не делать, компьютер выключится через ${left} с.`, `If you do nothing, the computer will shut down automatically in ${left} seconds.`)}</p>
          <div class="pf"><button class="pb" onclick={() => (fly = null)}>{t("Отменить", "Cancel")}</button><button class="pb pri" onclick={() => sim.exit()}>{t("Выключить", "Shut Down")}</button></div>
        {/if}
      </div>
    {/if}

    {#if toast}<div class="glass toast" role="status">{toast}</div>{/if}
    <div class="dim0" style:opacity={1 - bright / 100} aria-hidden="true"></div>
    {#if locked}
      <button class="lock" onclick={() => (locked = false)} aria-label={t("Разблокировать", "Unlock")}>
        <span class="ld">{simNow.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}</span>
        <span class="lt">{hm}</span>
        <span class="lu"><i><Icon name="user" size="30px" /></i>{t("Нажмите, чтобы войти", "Click to log in")}</span>
      </button>
    {/if}
    {#if restarting}<div class="boot" role="status" aria-label={t("Перезагрузка", "Restarting")}><span class="ap"></span><i></i></div>{/if}
  </div>
{/if}

<style>
  .macc { position: absolute; inset: 0; background: #000; }
  .mac { --ink: #16171a; --glass: rgba(246, 247, 250, .72); --gl: rgba(255, 255, 255, .55); --line: rgba(0, 0, 0, .12); --hi: #0a6cff; --soft: rgba(0, 0, 0, .06); --pnl: rgba(246, 246, 248, .96);
    --apple: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 7.6c1.2-.9 2.6-1.3 4-1.1 2.8.4 4.6 2.8 4.6 6 0 4.3-3 9-5.9 9-1 0-1.7-.5-2.7-.5s-1.700.5-2.700.5c-2.900 0-5.900-4.700-5.900-9 0-3.200 1.800-5.600 4.600-6 1.400-.2 2.800.2 4 1.100ZM12.200 5.900c-.1-2.300 1.500-4.300 3.900-4.700.2 2.500-1.500 4.600-3.900 4.700Z'/%3E%3C/svg%3E");
    position: absolute; inset: 0; overflow: hidden; color: var(--ink); font: 13px/1.3 -apple-system, BlinkMacSystemFont, "SF Pro Text", "CR Inter", system-ui, sans-serif; user-select: none; -webkit-user-select: none; -webkit-font-smoothing: antialiased; }
  .mac.dark { --ink: #f4f4f7; --glass: rgba(34, 36, 44, .68); --gl: rgba(255, 255, 255, .14); --line: rgba(255, 255, 255, .14); --hi: #2f7dff; --soft: rgba(255, 255, 255, .09); --pnl: rgba(38, 39, 44, .97); }
  button, input { font: inherit; color: inherit; }
  .wall { position: absolute; inset: 0; width: 100%; height: 100%; }
  .glass { background: var(--glass); box-shadow: inset 0 0 0 .5px var(--gl), 0 0 0 .5px rgba(0, 0, 0, .16), 0 18px 50px -12px rgba(0, 0, 0, .45); backdrop-filter: blur(34px) saturate(1.8); }

  .area { position: absolute; left: 8px; right: 8px; top: 36px; bottom: calc(var(--tile) + 30px); }
  .area.nodock { bottom: 8px; }
  .win { position: absolute; inset: 0; border-radius: 12px; --win-r: 12px; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .3), 0 26px 60px -20px rgba(0, 0, 0, .6); transition: inset .28s cubic-bezier(.2, .9, .3, 1), opacity .25s, transform .38s cubic-bezier(.5, 0, .3, 1); transform-origin: 50% 100%; }
  .win.s-restored { inset: 4% 10% 5%; }
  .win.s-left { inset: 0 calc(50% + 4px) 0 0; } .win.s-right { inset: 0 0 0 calc(50% + 4px); }
  .win.min { transform: translateY(46%) scale(.06); opacity: 0; pointer-events: none; }
  .win.full { position: fixed; inset: 0; z-index: 800; border-radius: 0; --win-r: 0; }

  /* menu bar */
  .mbar { position: absolute; z-index: 60; left: 0; right: 0; top: 0; height: 28px; display: flex; align-items: center; justify-content: space-between; padding: 0 6px 0 8px; color: var(--ink);
    transition: transform .22s; }
  /* The blur sits on a pseudo-element: on the bar itself it would stop the menus from blurring the page. */
  .mbar::before { content: ""; position: absolute; inset: 0; z-index: -1; background: linear-gradient(rgba(255, 255, 255, .42), rgba(255, 255, 255, .3)); backdrop-filter: blur(24px) saturate(1.5); }
  .dark .mbar::before { background: rgba(10, 12, 20, .34); }
  .mbar.peek { z-index: 950; transform: translateY(-24px); opacity: 0; }
  .mbar.peek:hover, .mbar.peek:focus-within { transform: none; opacity: 1; }
  .menus { --mb-bg: transparent; --mb-ink: var(--ink); --mb-font: 13px/1.2 -apple-system, BlinkMacSystemFont, "SF Pro Text", "CR Inter", system-ui, sans-serif; --mb-pad: 0 10px; --mb-hi: var(--hi); --mb-hi-ink: #fff; --mb-dd-bg: var(--glass); --mb-dd-ink: var(--ink);
    --mb-dd-border: 0; --mb-dd-radius: 12px; --mb-dd-pad: 5px; --mb-it-pad: 0 12px 0 6px; --mb-it-radius: 7px; --mb-dis: color-mix(in srgb, var(--ink) 38%, transparent); --mb-dis-shadow: none; --mb-sep: 1px solid var(--line); --mb-sep2: 0;
    --mb-dd-shadow: inset 0 0 0 .5px var(--gl), 0 0 0 .5px rgba(0, 0, 0, .2), 0 18px 44px -10px rgba(0, 0, 0, .5); height: 24px; display: flex; }
  .menus :global(.mb-l) { border-radius: 6px; height: 24px; }
  .menus :global(.mb-l:hover:not(.on)) { background: transparent; color: inherit; }
  .menus :global(.mb-l.on) { background: color-mix(in srgb, var(--ink) 14%, transparent); color: inherit; }
  .menus :global(.mb-dd) { top: calc(100% + 4px); min-width: 230px; backdrop-filter: blur(40px) saturate(1.8); }
  .menus :global(.mb-sub) { top: -5px; background: var(--pnl); }
  .menus :global(.mb-sep) { margin: 5px 8px; }
  .menus :global(.mb-it) { min-height: 24px; }
  .menus :global(.mb-slot:first-child > .mb-l) { font-size: 0; width: 38px; display: grid; place-items: center; }
  .menus :global(.mb-slot:first-child > .mb-l)::before { content: ""; width: 16px; height: 16px; background: currentColor; -webkit-mask: var(--apple) center / contain no-repeat; mask: var(--apple) center / contain no-repeat; }
  .menus :global(.mb-slot:nth-child(2) > .mb-l) { font-weight: 700; }
  .stat { display: flex; align-items: center; gap: 2px; height: 24px; flex: none; }
  .si, .clk { height: 24px; min-width: 30px; padding: 0 7px; border: 0; border-radius: 6px; background: transparent; display: flex; align-items: center; justify-content: center; cursor: default; }
  .clk { gap: 8px; padding: 0 10px; white-space: nowrap; font-variant-numeric: tabular-nums; }
  .si.on, .clk.on { background: color-mix(in srgb, var(--ink) 14%, transparent); }
  .bat i { position: relative; width: 22px; height: 11px; border-radius: 3.5px; box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--ink) 55%, transparent); }
  .bat i::before { content: ""; position: absolute; inset: 2px 5px 2px 2px; border-radius: 1.5px; background: var(--ink); }
  .bat i::after { content: ""; position: absolute; right: -2.5px; top: 3.5px; width: 1.5px; height: 4px; border-radius: 0 1px 1px 0; background: color-mix(in srgb, var(--ink) 55%, transparent); }
  .ccg { width: 17px; height: 14px; fill: none; stroke: currentColor; stroke-width: 1.3; }
  .ccg .f { fill: currentColor; stroke: none; }

  /* Dock */
  .dockzone { position: absolute; z-index: 55; left: 0; right: 0; bottom: 0; height: 6px; }
  .dockwrap { position: absolute; z-index: 56; left: 0; right: 0; bottom: 0; padding: 8px 0 8px; display: flex; justify-content: center; pointer-events: none; transition: transform .25s cubic-bezier(.2, .8, .3, 1); }
  .dockwrap.gone { transform: translateY(115%); }
  .dock { pointer-events: auto; position: relative; display: flex; align-items: flex-end; gap: 6px; height: calc(var(--tile) + 14px); padding: 0 9px 7px; box-sizing: border-box; border-radius: calc(var(--tile) * .42 + 4px); background: var(--glass);
    box-shadow: inset 0 0 0 .5px var(--gl), 0 0 0 .5px rgba(0, 0, 0, .18), 0 12px 34px -10px rgba(0, 0, 0, .4); backdrop-filter: blur(26px) saturate(1.7); }
  .dt { --z: 1; position: relative; flex: none; width: calc(var(--tile) * var(--z)); height: calc(var(--tile) * var(--z)); padding: 0; border: 0; background: transparent; cursor: default; transition: width .09s, height .09s, transform .12s; }
  .dt:active { filter: brightness(.8); }
  .sq { --s: 100%; width: 100%; height: 100%; display: grid; border-radius: 24%; overflow: hidden; box-shadow: 0 1px 3px rgba(0, 0, 0, .25), inset 0 0 0 .5px rgba(255, 255, 255, .3); container-type: size; }
  .sq :global(.mk) { width: 100%; height: 100%; border-radius: 0; font-size: 42cqw; box-shadow: none; }
  .appsq { background: linear-gradient(#fdfdfe, #d9dde5); grid-template-columns: repeat(3, 1fr); gap: 9%; padding: 17%; box-sizing: border-box; }
  .appsq i { border-radius: 30%; background: hsl(var(--h) 78% 58%); }
  .setsq { background: linear-gradient(#e6e8ec, #a9adb6); color: #3d4048; place-items: center; }
  .desksq { background: linear-gradient(150deg, #8fd0ff, #2c6fe0); padding: 22% 16%; box-sizing: border-box; }
  .desksq i { border-radius: 3px; background: rgba(255, 255, 255, .9); box-shadow: inset 0 5px 0 rgba(0, 0, 0, .14); }
  .run { position: absolute; left: 50%; bottom: -5px; width: 4px; height: 4px; margin-left: -2px; border-radius: 50%; background: var(--ink); opacity: .8; }
  .tip { position: absolute; left: 50%; bottom: calc(100% + 14px); transform: translateX(-50%); padding: 4px 12px; border-radius: 8px; background: var(--pnl); color: var(--ink); white-space: nowrap; box-shadow: 0 4px 16px rgba(0, 0, 0, .3), 0 0 0 .5px rgba(0, 0, 0, .2); opacity: 0; pointer-events: none; }
  .dt:hover .tip, .dt:focus-visible .tip { opacity: 1; }
  .dsep { align-self: stretch; width: 13px; margin: 7px -2px 0; padding: 0; border: 0; background: transparent; display: grid; place-items: center; cursor: row-resize; }
  .dsep i { width: 1px; height: 78%; background: color-mix(in srgb, var(--ink) 28%, transparent); }
  .mini { width: 100%; height: 76%; margin-top: 24%; display: grid; grid-template-rows: 6px 1fr; border-radius: 4px; overflow: hidden; background: #fff; box-shadow: 0 2px 6px rgba(0, 0, 0, .4); animation: pop .3s cubic-bezier(.2, 1.4, .4, 1); }
  .mini i { background: #d5d8dd; }
  .mini span { display: grid; place-items: center; }
  .mini :global(.mk) { --s: 18px; }
  @keyframes pop { from { transform: scale(.3); opacity: 0; } }
  .dkm { position: absolute; z-index: 90; right: max(12px, calc(50% - 300px)); bottom: calc(var(--tile) + 30px); min-width: 220px; padding: 5px; border-radius: 12px; display: grid; }
  .dkm button { height: 26px; padding: 0 12px; border: 0; border-radius: 7px; background: transparent; text-align: left; cursor: default; }
  .dkm button:hover { background: var(--hi); color: #fff; }
  .dkm hr { width: 90%; border: 0; border-top: 1px solid var(--line); margin: 5px auto; }

  /* Spotlight and Apps */
  .spot { position: absolute; z-index: 90; left: 50%; top: 16%; width: min(620px, 92%); margin-left: calc(min(620px, 92%) / -2); border-radius: 24px; overflow: hidden; animation: drop .18s ease-out; }
  .spot.big { top: auto; bottom: calc(var(--tile) + 36px); width: min(560px, 92%); margin-left: calc(min(560px, 92%) / -2); }
  @keyframes drop { from { transform: scale(.97); opacity: 0; } }
  .sin { display: flex; align-items: center; gap: 12px; height: 56px; padding: 0 20px; border-bottom: 1px solid var(--line); }
  .sin input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; font-size: 20px; }
  .sin input::placeholder { color: color-mix(in srgb, var(--ink) 45%, transparent); }
  .slist { padding: 4px 8px 10px; display: grid; }
  .slist h4 { margin: 8px 12px 4px; font-size: 11px; font-weight: 600; opacity: .6; }
  .slist button { display: flex; align-items: center; gap: 12px; height: 38px; padding: 0 12px; border: 0; border-radius: 10px; background: transparent; text-align: left; cursor: default; font-size: 14px; }
  .slist button:hover { background: var(--hi); color: #fff; }
  .slist .sq { width: 26px; height: 26px; flex: none; }
  .slist button > span:nth-child(2) { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .slist small { opacity: .6; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 40%; }
  .slist p, .agrid p { margin: 6px 12px; opacity: .6; }
  .pi { width: 26px; height: 26px; flex: none; display: grid; place-items: center; }
  .agrid { display: grid; grid-template-columns: repeat(auto-fill, minmax(92px, 1fr)); gap: 6px; padding: 16px; max-height: 360px; overflow: auto; }
  .agrid button { display: grid; justify-items: center; gap: 8px; padding: 10px 4px; border: 0; border-radius: 14px; background: transparent; cursor: default; font-size: 12px; }
  .agrid button:hover { background: var(--soft); }
  .agrid .sq { width: 56px; height: 56px; }
  .agrid button > span:last-child { max-width: 88px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }

  /* Control Center, calendar */
  .cc { position: absolute; z-index: 90; top: 34px; right: 8px; width: 316px; display: grid; grid-template-columns: 1fr 1fr; gap: 10px; animation: drop .18s ease-out; }
  .cc .glass { border: 0; border-radius: 20px; cursor: default; }
  .c2 { grid-row: span 2; display: grid; gap: 4px; padding: 10px; }
  .c2 button { display: flex; align-items: center; gap: 10px; min-height: 46px; padding: 0 4px; border: 0; background: transparent; text-align: left; cursor: default; }
  .c2 span { display: grid; } .c2 small { opacity: .6; font-size: 11px; }
  .cc b { font-weight: 600; font-size: 12.5px; }
  .cc i { flex: none; width: 30px; height: 30px; border-radius: 50%; display: grid; place-items: center; background: color-mix(in srgb, var(--ink) 14%, transparent); }
  .cc .on i { background: var(--hi); color: #fff; }
  .c1 { display: flex; align-items: center; gap: 10px; min-height: 52px; padding: 0 12px; text-align: left; }
  .wide { grid-column: 1 / -1; }
  .sld { grid-column: 1 / -1; display: grid; gap: 8px; padding: 12px 14px; }
  .sld span { display: flex; align-items: center; gap: 10px; }
  .sld input { flex: 1; accent-color: var(--hi); }
  .nc { position: absolute; z-index: 90; top: 34px; right: 8px; width: 316px; display: grid; grid-template-columns: 130px 1fr; gap: 10px; animation: drop .18s ease-out; }
  .nc .glass { border-radius: 20px; padding: 14px; }
  .ncd { display: flex; flex-direction: column; }
  .ncd b { color: #ff453a; font-size: 12px; text-transform: capitalize; }
  .ncd span { font-size: 42px; line-height: 1.1; font-weight: 400; }
  .ncd small { margin-top: auto; opacity: .6; }
  .cmh { display: flex; align-items: center; margin-bottom: 4px; }
  .cmh b { flex: 1; font-size: 11px; text-transform: capitalize; color: #ff453a; }
  .cmh button { width: 20px; height: 20px; padding: 0; border: 0; border-radius: 6px; background: transparent; display: grid; place-items: center; cursor: default; }
  .cmh button:hover { background: var(--soft); }
  .cg { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; font-size: 10px; }
  .cg > * { height: 17px; display: grid; place-items: center; }
  .cg small { opacity: .5; font-size: 9px; }
  .cg .today { border-radius: 50%; width: 17px; margin: 0 auto; background: #ff453a; color: #fff; font-weight: 700; }
  .ncn { grid-column: 1 / -1; display: grid; gap: 4px; }
  .ncn > b { font-size: 12px; }
  .ncn button { display: flex; justify-content: space-between; gap: 10px; min-height: 28px; align-items: center; padding: 0 8px; margin: 0 -8px; border: 0; border-radius: 8px; background: transparent; text-align: left; cursor: default; }
  .ncn button:hover { background: var(--soft); }
  .ncn small { opacity: .6; }

  /* panels */
  .pnl { position: absolute; z-index: 92; left: 50%; top: 46%; transform: translate(-50%, -50%); width: 300px; padding: 34px 26px 24px; border-radius: 18px; background: var(--pnl); text-align: center; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .3), 0 34px 80px -16px rgba(0, 0, 0, .65); animation: drop2 .18s ease-out; }
  @keyframes drop2 { from { opacity: 0; transform: translate(-50%, -48%) scale(.97); } }
  .pnl h2 { margin: 12px 0 4px; font-size: 20px; line-height: 1.2; }
  .pnl p { margin: 3px 0; } .dim { opacity: .62; font-size: 12px; }
  .bigsq { width: 96px; height: 96px; margin: 0 auto; }
  .pxr { position: absolute; left: 12px; top: 12px; width: 13px; height: 13px; padding: 0; border: 0; border-radius: 50%; background: #ff5f57; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .2); display: grid; place-items: center; cursor: default; }
  .pxr svg { width: 9px; height: 9px; stroke: rgba(0, 0, 0, .6); stroke-width: 1.3; opacity: 0; }
  .pxr:hover svg { opacity: 1; }
  .pb { min-height: 28px; margin-top: 16px; padding: 0 16px; border: 0; border-radius: 8px; background: color-mix(in srgb, var(--ink) 10%, transparent); cursor: default; }
  .pb:hover { background: color-mix(in srgb, var(--ink) 16%, transparent); }
  .pb.pri { background: var(--hi); color: #fff; }
  .laptop { width: 190px; }
  .mac .pnl dl { display: grid; grid-template-columns: 1fr 1fr; gap: 5px 12px; margin: 14px 0 0; font-size: 12px; }
  .pnl dt { text-align: right; opacity: .7; } .pnl dd { margin: 0; text-align: left; }
  .pnl.settings { width: 460px; text-align: left; padding: 30px 28px 22px; }
  .pnl.settings h2 { margin: 0 0 4px; }
  .pnl h3 { margin: 16px 0 8px; font-size: 13px; }
  .looks { display: grid; grid-template-columns: repeat(3, 1fr); gap: 12px; }
  .looks button { display: grid; gap: 6px; justify-items: center; padding: 4px; border: 0; background: transparent; cursor: default; font-size: 12px; }
  .looks i { width: 100%; height: 62px; border-radius: 10px; box-shadow: 0 0 0 1px var(--line); }
  .looks .on i { box-shadow: 0 0 0 3px var(--hi); }
  .looks .on { font-weight: 600; }
  .lk-light { background: linear-gradient(90deg, transparent 20%, #fff 20%) 0 12px no-repeat, linear-gradient(#b9dbff, #6fb1fb); }
  .lk-dark { background: linear-gradient(90deg, transparent 20%, #2a2b31 20%) 0 12px no-repeat, linear-gradient(#14307c, #070b1c); }
  .lk-auto { background: linear-gradient(90deg, #6fb1fb 50%, #0e1b46 50%); }
  .srow { display: flex; align-items: center; justify-content: space-between; min-height: 38px; padding: 0 12px; background: var(--soft); border-bottom: 1px solid var(--line); }
  .srow:first-of-type { border-radius: 10px 10px 0 0; } .srow:last-of-type { border-radius: 0 0 10px 10px; border-bottom: 0; }
  .srow input { appearance: none; -webkit-appearance: none; width: 34px; height: 20px; margin: 0; border-radius: 10px; background: color-mix(in srgb, var(--ink) 22%, transparent); position: relative; transition: background .15s; }
  .srow input::after { content: ""; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, .3); transition: left .15s; }
  .srow input:checked { background: var(--hi); } .srow input:checked::after { left: 16px; }
  .pnl.force { width: 360px; text-align: left; }
  .fl { display: flex; align-items: center; gap: 10px; height: 34px; margin: 12px 0; padding: 0 10px; border-radius: 8px; background: var(--hi); color: #fff; }
  .fl .sq { width: 22px; height: 22px; }
  .pf { display: flex; justify-content: flex-end; gap: 8px; }
  .pf .pb { margin-top: 8px; }
  .pnl.shut { width: 340px; } .pnl.shut h2 { font-size: 15px; } .pnl.shut .pf { justify-content: center; margin-top: 8px; }
  .pwi { display: inline-grid; place-items: center; width: 64px; height: 64px; border-radius: 50%; background: var(--soft); }
  .toast { position: absolute; z-index: 960; left: 50%; bottom: calc(var(--tile) + 46px); transform: translateX(-50%); padding: 10px 20px; border-radius: 999px; white-space: nowrap; pointer-events: none; }
  .dim0 { position: absolute; inset: 0; z-index: 970; background: #000; pointer-events: none; }
  .lock { position: absolute; inset: 0; z-index: 980; display: flex; flex-direction: column; align-items: center; border: 0; padding: 11vh 0 9vh; background: rgba(10, 14, 30, .28); color: #fff; backdrop-filter: blur(22px) saturate(1.3); cursor: default; text-shadow: 0 1px 12px rgba(0, 0, 0, .35); }
  .ld { font-size: 22px; font-weight: 600; } .ld::first-letter { text-transform: uppercase; }
  .lt { font-size: 112px; line-height: 1.05; font-weight: 600; letter-spacing: -.02em; }
  .lu { margin-top: auto; display: grid; justify-items: center; gap: 12px; font-size: 13px; }
  .lu i { width: 60px; height: 60px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .28); }
  .boot { position: absolute; inset: 0; z-index: 990; background: #000; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 60px; }
  .boot .ap { width: 78px; height: 78px; background: #fff; -webkit-mask: var(--apple) center / contain no-repeat; mask: var(--apple) center / contain no-repeat; }
  .boot i { width: 210px; height: 6px; border-radius: 3px; overflow: hidden; background: linear-gradient(#fff, #fff) 0 0 / 0 100% no-repeat #333; animation: bar 1.9s ease-in-out forwards; }
  @keyframes bar { to { background-size: 100% 100%; } }
  @media (prefers-reduced-motion: reduce) { .win, .dockwrap, .dt { transition: none; } .spot, .cc, .nc, .pnl, .mini { animation: none; } }
</style>
