<!--
  Mac OS X in its Aqua years (10.4, 2005-2007), drawn here without Apple artwork: the pinstriped
  menu bar with the Apple menu (About This Mac, Software Update, System Preferences, Dock, Recent
  Items, Force Quit, Sleep, Restart, Shut Down, Log Out), the browser's own menus handed over by the
  skin (skins/aqua/aqua.svelte.ts), Spotlight, volume and a clock that can go analog, the Dock with
  the Mac browsers of the time, the Macintosh HD and a brushed-metal Finder window. On a phone only a
  bar with the Apple menu, the program's menus and the clock stays.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf, field } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import MenuBar from "../parts/MenuBar.svelte";
  import { SEP, type Menu, type MenuItem } from "../parts/menus";
  import { aqua } from "../skins/aqua/aqua.svelte";
  import AquaPanel from "../skins/aqua/parts/AquaPanel.svelte";
  import "../skins/aqua/aqua.css";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, compact, w, children }: Props = $props();
  aqua.reset();
  const t = (ru: string, en: string) => sim.t(ru, en);
  const name = $derived(nameOf(b, prefs.lang));
  const user = $derived(t("Морж", "Walrus"));

  // ---------- the machine's settings, shared by every browser on this desktop ----------
  interface Mac { wall: number; hide: boolean; mag: boolean; size: number; analog: boolean }
  const read = (): Mac => { const d = { wall: 0, hide: false, mag: false, size: 48, analog: false }; try { return { ...d, ...JSON.parse(localStorage.getItem("desk.aqua") || "{}") }; } catch { return d; } };
  let mac = $state<Mac>(read());
  function setMac(p: Partial<Mac>) { mac = { ...mac, ...p }; try { localStorage.setItem("desk.aqua", JSON.stringify(mac)); } catch { /* private mode */ } }

  // ---------- clock ----------
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 15000); return () => clearInterval(id); });
  const simNow = $derived.by(() => { const d = new Date(now); d.setFullYear(b.sim.year); return d; });
  const loc = $derived(prefs.lang === "ru" ? "ru-RU" : "en-US");
  const clockText = $derived(simNow.toLocaleDateString(loc, { weekday: "short" }).replace(".", "") + " " + simNow.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }));

  // ---------- what is open ----------
  type Fly = "spot" | "vol" | "clock" | null;
  type Pane = "about" | "update" | "prefs" | "force" | "shut" | "restart" | "finder" | null;
  let fly = $state<Fly>(null);
  let pane = $state<Pane>(null);
  let prefTab = $state<"look" | "desk" | "dock" | "sound">("look");
  let folder = $state<"apps" | "docs" | "hd" | "trash">("apps");
  let finderRect = $state({ x: 220, y: 90, w: 620, h: 380 });
  let paneRect = $state({ x: 380, y: 120, w: 520, h: 420 });
  let smallRect = $state({ x: 470, y: 150, w: 340, h: 300 });
  let asleep = $state(false);
  let loggedOut = $state(false);
  let restarting = $state(false);
  let updating = $state(false);
  let q = $state("");
  let hdSel = $state(false);
  let booting = $state(!prefs.reducedMotion);
  $effect(() => { if (!booting) return; const i = setTimeout(() => (booting = false), 1300); return () => clearTimeout(i); });
  function open(p: Pane) { fly = null; pane = p; if (p === "update") { updating = true; setTimeout(() => (updating = false), 1600); } }
  function restart() {
    pane = null; restarting = true;
    setTimeout(() => { restarting = false; aqua.reset(); sim.tabs = []; sim.ti = 0; sim.boot(); }, 1800);
  }

  const apps = $derived(BROWSERS.filter((x) => x.sim.desk === "aqua").sort((a, c) => a.born - c.born));
  const recent = $derived([...sim.visits].reverse().slice(0, 8));
  const label = (s: string) => (s.length > 44 ? s.slice(0, 43) + "…" : s);
  function launch(x: Browser) { fly = null; pane = null; if (x.id === b.id) aqua.show(); else location.hash = "#/run/" + x.id; }
  function openPage(u: string) { fly = null; aqua.show(); sim.go(u); }
  /** Finder items open on a double click with a mouse, on a single tap with a finger. */
  const touch = (e: Event) => (e as PointerEvent).pointerType !== "mouse";

  const appleMenu = $derived<Menu>({
    label: "Apple", items: [
      { label: t("Об этом Mac", "About This Mac"), act: () => open("about") },
      { label: t("Обновление ПО...", "Software Update..."), act: () => open("update") },
      SEP,
      { label: t("Системные настройки...", "System Preferences..."), act: () => open("prefs") },
      { label: "Dock", items: [
        { label: mac.mag ? t("Выключить увеличение", "Turn Magnification Off") : t("Включить увеличение", "Turn Magnification On"), act: () => setMac({ mag: !mac.mag }) },
        { label: mac.hide ? t("Не скрывать Dock", "Turn Hiding Off") : t("Скрывать Dock", "Turn Hiding On"), act: () => setMac({ hide: !mac.hide }) },
        SEP, { label: t("Настройки Dock...", "Dock Preferences..."), act: () => { prefTab = "dock"; open("prefs"); } },
      ] },
      SEP,
      { label: t("Недавние объекты", "Recent Items"), disabled: !recent.length, items: recent.length ? recent.map((v): MenuItem => ({ label: label(v.title || v.url), act: () => openPage(v.url) })) : undefined },
      SEP,
      { label: t("Завершить принудительно...", "Force Quit..."), key: "⌥⌘⎋", act: () => open("force") },
      SEP,
      { label: t("Режим сна", "Sleep"), act: () => (asleep = true) },
      { label: t("Перезагрузить...", "Restart..."), act: () => open("restart") },
      { label: t("Выключить...", "Shut Down..."), act: () => open("shut") },
      SEP,
      { label: t(`Завершить сеанс «${user}»...`, `Log Out ${user}...`), key: "⇧⌘Q", act: () => (loggedOut = true) },
    ],
  });
  const appMenu = $derived<Menu>({ label: name, items: aqua.app });
  const menus = $derived<Menu[]>([appleMenu, appMenu, ...aqua.menus]);

  // ---------- Spotlight ----------
  const hits = $derived.by(() => {
    const s = q.trim().toLowerCase();
    if (!s) return { apps: [] as Browser[], pages: [] as typeof recent };
    return {
      apps: BROWSERS.filter((x) => x.sim.desk === "aqua" && (nameOf(x, "ru") + nameOf(x, "en")).toLowerCase().includes(s)),
      pages: [...sim.visits].reverse().filter((v) => (v.title + v.url).toLowerCase().includes(s)).slice(0, 5),
    };
  });
  function spotGo() { const s = q.trim(); if (!s) return; if (hits.apps[0]) launch(hits.apps[0]); else if (hits.pages[0]) openPage(hits.pages[0].url); else openPage("search.ice/?q=" + encodeURIComponent(s)); q = ""; }

  $effect(() => {
    if (!fly) return;
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest?.("[data-aqfly]")) fly = null; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
  function onkeydowncapture(e: KeyboardEvent) {
    if (asleep) { asleep = false; e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === "Escape" && (fly || pane)) { fly = null; pane = null; e.preventDefault(); e.stopPropagation(); return; }
    if (e.key === "Escape" && loggedOut) { loggedOut = false; e.preventDefault(); e.stopPropagation(); }
  }

  // ---------- Dock ----------
  const dockH = $derived(mac.size + 14);
  let dockUp = $state(false);
  let px = $state<number | null>(null);
  let dockEl = $state<HTMLDivElement>();
  const dockGone = $derived(aqua.kiosk || (mac.hide && !dockUp));
  function zoomOf(i: number) {
    if (!mac.mag || px === null || !dockEl) return 1;
    const el = dockEl.querySelectorAll<HTMLElement>(".di")[i];
    if (!el) return 1;
    const c = el.offsetLeft + el.offsetWidth / 2;
    return 1 + 0.6 * Math.max(0, 1 - Math.abs(px - c) / (mac.size * 2.2));
  }
  const WALLS: [string, string][] = [["Синяя волна", "Blue Wave"], ["Графит", "Graphite"], ["Луг", "Meadow"]];

  // ---------- compact: the program's menus as one list ----------
  let sheet = $state<"apple" | "app" | null>(null);
  let opened = $state(-1);
  function runItem(it: MenuItem) { if (it.disabled || it.sep || it.items) return; sheet = null; it.act?.(); }
  const sheetMenus = $derived(sheet === "apple" ? [appleMenu] : [appMenu, ...aqua.menus]);
</script>

<svelte:window {onkeydowncapture} />

{#snippet appleGlyph()}<svg class="apl" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7.600c1.200-.900 2.600-1.300 4-1.100 2.800.400 4.600 2.800 4.600 6 0 4.300-3 9-5.900 9-1 0-1.700-.500-2.700-.500s-1.700.500-2.700.500c-2.900 0-5.900-4.700-5.900-9 0-3.200 1.800-5.600 4.600-6 1.400-.200 2.800.200 4 1.100ZM12.200 5.900c-.100-2.300 1.500-4.300 3.900-4.700.200 2.500-1.500 4.600-3.900 4.700Z" /></svg>{/snippet}
{#snippet clockFace(size: number)}<svg class="anl" width={size} height={size} viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="9" fill="#fff" stroke="#333" /><path d="M10 10L{10 + 5 * Math.sin((simNow.getHours() % 12 + simNow.getMinutes() / 60) * Math.PI / 6)} {10 - 5 * Math.cos((simNow.getHours() % 12 + simNow.getMinutes() / 60) * Math.PI / 6)}M10 10L{10 + 7 * Math.sin(simNow.getMinutes() * Math.PI / 30)} {10 - 7 * Math.cos(simNow.getMinutes() * Math.PI / 30)}" stroke="#000" stroke-width="1.4" stroke-linecap="round" /></svg>{/snippet}

{#if compact}
  <div class="aqc aq" class:graphite={aqua.graphite}>
    {#if !aqua.kiosk}
      <div class="cbar">
        <button class="cb ap" aria-label={t("Меню Apple", "Apple menu")} onclick={() => (sheet = "apple")}>{@render appleGlyph()}</button>
        <button class="cb an" onclick={() => { sheet = "app"; opened = -1; }}>{name} <small>▾</small></button>
        <span class="csp"></span>
        <button class="cb ck" onclick={() => setMac({ analog: !mac.analog })} aria-label={t("Часы", "Clock")}>{#if mac.analog}{@render clockFace(18)}{:else}{simNow.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" })}{/if}</button>
      </div>
    {/if}
    <div class="cwin" class:kiosk={aqua.kiosk} class:gone={aqua.min || aqua.hidden}>{@render children()}</div>
    {#if aqua.min || aqua.hidden}<button class="cback" onclick={() => aqua.show()}>{@html mark(b)}<span>{t("Вернуть окно", "Bring the window back")}: {name}</span></button>{/if}
    {#if sheet}
      <div class="csheet" role="dialog" aria-label={sheet === "apple" ? t("Меню Apple", "Apple menu") : name}>
        <div class="csh"><b>{sheet === "apple" ? "Mac OS X" : name}</b><button class="aq-btn" onclick={() => (sheet = null)}>{t("Готово", "Done")}</button></div>
        <div class="cls aq-sb">
          {#each sheetMenus as m, i (m.label + i)}
            <button class="cmh" aria-expanded={opened === i || sheet === "apple"} onclick={() => (opened = opened === i ? -1 : i)}>{i === 0 && sheet === "apple" ? t("Меню Apple", "Apple menu") : m.label}<small>{opened === i || sheet === "apple" ? "▾" : "▸"}</small></button>
            {#if opened === i || sheet === "apple"}
              {#each m.items as it, k (k)}
                {#if it.sep}<hr />{:else if it.items}<div class="csub"><span>{it.label}</span>{#each it.items as s, j (j)}{#if !s.sep}<button class="cit" disabled={s.disabled} onclick={() => runItem(s)}>{s.checked ? "✓ " : ""}{s.label}</button>{/if}{/each}</div>
                {:else}<button class="cit" disabled={it.disabled} onclick={() => runItem(it)}><span>{it.checked ? "✓ " : ""}{it.label}</span><small>{it.key ?? ""}</small></button>{/if}
              {/each}
            {/if}
          {/each}
        </div>
      </div>
    {/if}
  </div>
{:else}
  <div class="aqd aq" class:graphite={aqua.graphite} style:--dock="{dockGone ? 0 : dockH}px">
    <svg class="wall" viewBox="0 0 1280 800" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <defs>
        <radialGradient id="aqw0" cx=".5" cy=".35" r=".9"><stop offset="0" stop-color={["#4f9df0", "#8d939c", "#9ccf62"][mac.wall]} /><stop offset="1" stop-color={["#0d3a86", "#3b4048", "#2f6a1d"][mac.wall]} /></radialGradient>
        <linearGradient id="aqw1" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity="0" /><stop offset=".5" stop-color="#fff" stop-opacity=".55" /><stop offset="1" stop-color="#fff" stop-opacity="0" /></linearGradient>
        <filter id="aqwb"><feGaussianBlur stdDeviation="14" /></filter>
      </defs>
      <rect width="1280" height="800" fill="url(#aqw0)" />
      <g filter="url(#aqwb)" fill="none" stroke="url(#aqw1)">
        <path d="M-80 520C180 380 420 300 700 360S1150 520 1380 300" stroke-width="70" opacity=".55" />
        <path d="M-80 600C240 470 520 430 760 470S1180 600 1380 440" stroke-width="34" opacity=".7" />
        <path d="M-80 300C260 200 560 230 820 160S1200 60 1380 120" stroke-width="22" opacity=".45" />
      </g>
      <path d="M-80 560C240 440 520 400 760 440S1180 570 1380 410" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="2" />
    </svg>

    {#if !aqua.kiosk}
      <button class="hd" class:sel={hdSel} onclick={() => (hdSel = true)} ondblclick={() => { folder = "hd"; open("finder"); }} onkeydown={(e) => { if (e.key === "Enter") { folder = "hd"; open("finder"); } }}>
        <span class="hdi"><i></i></span><span class="hdn">Macintosh HD</span>
      </button>
    {/if}

    <div class="area" class:kiosk={aqua.kiosk}>
      <div class="win" class:restored={!aqua.zoomed && !aqua.kiosk} class:gone={aqua.min || aqua.hidden}>{@render children()}</div>
    </div>

    {#if !aqua.kiosk}
      <div class="mbar">
        <div class="menus aq-menu"><MenuBar menus={w < 900 ? menus.slice(0, 5) : menus} /></div>
        <div class="stat">
          <button class="si" data-aqfly class:on={fly === "vol"} aria-label={t("Громкость", "Volume")} onclick={() => (fly = fly === "vol" ? null : "vol")}><Icon name={prefs.sound ? "speaker-high" : "speaker-slash"} size="16px" /></button>
          <button class="si clk" data-aqfly class:on={fly === "clock"} onclick={() => (fly = fly === "clock" ? null : "clock")}>{#if mac.analog}{@render clockFace(16)}{:else}{clockText}{/if}</button>
          <button class="si spot" data-aqfly class:on={fly === "spot"} aria-label="Spotlight" onclick={() => { q = ""; fly = fly === "spot" ? null : "spot"; }}><i><Icon name="magnifying-glass" size="12px" /></i></button>
        </div>
      </div>
      {#if fly === "vol"}
        <div class="drop vol" data-aqfly role="menu"><Icon name="speaker-high" size="14px" /><button class="aq-check" role="menuitemcheckbox" aria-checked={prefs.sound} onclick={() => { prefs.setSound(!prefs.sound); if (prefs.sound) sim.sound("chime"); }}><i></i>{t("Звуки эпохи", "Period sounds")}</button></div>
      {/if}
      {#if fly === "clock"}
        <div class="drop clockm" data-aqfly role="menu">
          <span class="dt">{simNow.toLocaleDateString(loc, { weekday: "long", year: "numeric", month: "long", day: "numeric" })}</span><hr />
          <button role="menuitem" onclick={() => { setMac({ analog: !mac.analog }); fly = null; }}>{mac.analog ? t("Показывать цифры", "View as Digital") : t("Показывать стрелки", "View as Analog")}</button>
        </div>
      {/if}
      {#if fly === "spot"}
        <div class="drop spotm" data-aqfly role="dialog" aria-label="Spotlight">
          <label class="sl"><b>Spotlight</b><!-- svelte-ignore a11y_autofocus --><input class="aq-field" bind:value={q} autofocus spellcheck="false" autocomplete="off" onkeydown={(e) => { if (e.key === "Enter") spotGo(); }} /></label>
          {#if q.trim()}
            {#if hits.apps.length}<h4>{t("Программы", "Applications")}</h4>{#each hits.apps as x (x.id)}<button onclick={() => launch(x)}><span class="sm">{@html mark(x)}</span>{nameOf(x, prefs.lang)}</button>{/each}{/if}
            {#if hits.pages.length}<h4>{t("Веб-страницы", "Web Pages")}</h4>{#each hits.pages as v (v.url)}<button onclick={() => openPage(v.url)}><Icon name="globe" size="14px" />{label(v.title || v.url)}</button>{/each}{/if}
            <h4>{t("Интернет", "Web")}</h4><button onclick={spotGo}><Icon name="magnifying-glass" size="14px" />{t("Искать", "Search for")} «{q.trim()}»</button>
          {:else}<p class="mut">{t("Программы, страницы, всё на этом Mac.", "Applications, pages, everything on this Mac.")}</p>{/if}
        </div>
      {/if}

      {#if mac.hide}<div class="dockzone" role="presentation" onpointerenter={() => (dockUp = true)}></div>{/if}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="dockw" class:gone={dockGone} onpointerleave={() => { dockUp = false; px = null; }}>
        <div class="dock" role="toolbar" tabindex="-1" aria-label="Dock" bind:this={dockEl} style:--ds="{mac.size}px" onpointermove={(e) => { if (mac.mag && dockEl) px = e.clientX - dockEl.getBoundingClientRect().left; }}>
          <button class="di" style:--z={zoomOf(0)} onclick={() => { folder = "apps"; open("finder"); }} aria-label="Finder"><span class="ic finder"><Icon name="folder" size="64%" /></span><span class="tip">Finder</span><b class="run"></b></button>
          {#each apps as x, i (x.id)}
            <button class="di" style:--z={zoomOf(i + 1)} onclick={() => launch(x)} aria-label={nameOf(x, prefs.lang)}><span class="ic">{@html mark(x)}</span><span class="tip">{nameOf(x, prefs.lang)}</span>{#if x.id === b.id}<b class="run"></b>{/if}</button>
          {/each}
          <button class="di" style:--z={zoomOf(apps.length + 1)} onclick={() => open("prefs")} aria-label={t("Системные настройки", "System Preferences")}><span class="ic prefs"><Icon name="gear" size="70%" /></span><span class="tip">{t("Системные настройки", "System Preferences")}</span>{#if pane === "prefs"}<b class="run"></b>{/if}</button>
          <span class="dsep"></span>
          {#if aqua.min}<button class="di" onclick={() => aqua.show()} aria-label={t("Развернуть окно", "Restore window")}><span class="ic mini"><span>{@html mark(b)}</span></span><span class="tip">{sim.tab?.title || name}</span></button>{/if}
          <button class="di" style:--z={zoomOf(apps.length + 2)} onclick={() => { folder = "trash"; open("finder"); }} aria-label={t("Корзина", "Trash")}><span class="ic trash"><i></i></span><span class="tip">{t("Корзина", "Trash")}</span></button>
        </div>
      </div>
    {/if}

    {#if pane === "finder"}
      <AquaPanel title={{ apps: t("Программы", "Applications"), docs: t("Документы", "Documents"), hd: "Macintosh HD", trash: t("Корзина", "Trash") }[folder]} rect={finderRect} metal z={500} onclose={() => (pane = null)}>
        <div class="fnd">
          <div class="fside">
            {#each [["hd", "Macintosh HD"], ["apps", t("Программы", "Applications")], ["docs", t("Документы", "Documents")], ["trash", t("Корзина", "Trash")]] as [k, l] (k)}<button class:on={folder === k} aria-current={folder === k} onclick={() => (folder = k as typeof folder)}>{l}</button>{/each}
          </div>
          <div class="fgrid aq-sb">
            {#if folder === "apps"}
              {#each BROWSERS.filter((x) => x.sim.desk === "aqua" || x.sim.desk === "macos" && x.born <= b.sim.year) as x (x.id)}<button class="fi" ondblclick={() => launch(x)} onclick={(e) => { if (touch(e)) launch(x); }} title={field(x, "by", prefs.lang)}><span class="ic">{@html mark(x)}</span><span>{nameOf(x, prefs.lang)}</span></button>{/each}
            {:else if folder === "docs"}
              {#each sim.bookmarks as m (m.url)}<button class="fi" ondblclick={() => openPage(m.url)} onclick={(e) => { if (touch(e)) openPage(m.url); }}><span class="ic doc"><Icon name="globe" size="60%" /></span><span>{m.title}.webloc</span></button>{/each}
            {:else if folder === "hd"}
              {#each [["apps", t("Программы", "Applications")], ["docs", t("Документы", "Documents")]] as [k, l] (k)}<button class="fi" ondblclick={() => (folder = k as typeof folder)} onclick={(e) => { if (touch(e)) folder = k as typeof folder; }}><span class="ic fold"><i></i></span><span>{l}</span></button>{/each}
            {:else}<p class="mut">{t("Корзина пуста.", "The Trash is empty.")}</p>{/if}
          </div>
        </div>
        <div class="fstat">{folder === "apps" ? apps.length : folder === "docs" ? sim.bookmarks.length : folder === "hd" ? 2 : 0} {t("объектов", "items")}, {t("свободно 12,4 ГБ", "12.4 GB available")}</div>
      </AquaPanel>
    {/if}

    {#if pane === "about" || pane === "update" || pane === "force" || pane === "prefs"}
      <AquaPanel title={pane === "about" ? t("Об этом Mac", "About This Mac") : pane === "update" ? t("Обновление ПО", "Software Update") : pane === "force" ? t("Принудительное завершение", "Force Quit Applications") : t("Системные настройки", "System Preferences")}
        rect={pane === "prefs" ? paneRect : smallRect} z={520} onclose={() => (pane = null)}>
        {#if pane === "about"}
          <div class="about"><div class="bigx">X</div><b>Mac OS X</b><span>{t("Версия 10.4", "Version 10.4")}</span>
            <button class="aq-btn" onclick={() => open("update")}>{t("Обновление ПО...", "Software Update...")}</button>
            <dl><dt>{t("Процессор", "Processor")}</dt><dd>1.25 GHz PowerPC G4</dd><dt>{t("Память", "Memory")}</dt><dd>512 MB DDR SDRAM</dd><dt>{t("Загрузочный диск", "Startup Disk")}</dt><dd>Macintosh HD</dd></dl></div>
        {:else if pane === "update"}
          <div class="about">{#if updating}<span class="spin"></span><span>{t("Поиск нового ПО...", "Checking for new software...")}</span>{:else}<b>{t("Ваше ПО обновлено.", "Your software is up to date.")}</b><span class="mut">{t("Новых обновлений для этого компьютера нет.", "There are no new software updates for your computer.")}</span><button class="aq-btn def" onclick={() => (pane = null)}>{t("Завершить", "Quit")}</button>{/if}</div>
        {:else if pane === "force"}
          <div class="force">
            <p class="mut">{t("Если программа не отвечает, выберите её и нажмите «Завершить».", "If an application doesn't respond for a while, select its name and click Force Quit.")}</p>
            <div class="aq-list"><div class="row sel"><span class="sm">{@html mark(b)}</span>{name}</div><div class="row"><span class="ic finder mini2"><Icon name="folder" size="64%" /></span>Finder</div></div>
            <div class="fb"><button class="aq-btn" onclick={() => { pane = null; restart(); }}>{t("Перезапустить Finder", "Relaunch Finder")}</button><button class="aq-btn def" onclick={() => sim.exit()}>{t("Завершить", "Force Quit")}</button></div>
          </div>
        {:else}
          <div class="prefs">
            <div class="ptabs">
              {#each [["look", t("Оформление", "Appearance"), "palette"], ["desk", t("Рабочий стол", "Desktop"), "image"], ["dock", "Dock", "squares-four"], ["sound", t("Звук", "Sound"), "speaker-high"]] as [k, l, ic] (k)}
                <button class:on={prefTab === k} aria-current={prefTab === k} onclick={() => (prefTab = k as typeof prefTab)}><Icon name={ic as "gear"} size="26px" /><span>{l}</span></button>
              {/each}
            </div>
            <div class="pbody">
              {#if prefTab === "look"}
                <span>{t("Оформление:", "Appearance:")}</span>
                <button class="aq-check radio" role="radio" aria-checked={!aqua.graphite} onclick={() => aqua.setGraphite(false)}><i></i>{t("Синий", "Blue")}</button>
                <button class="aq-check radio" role="radio" aria-checked={aqua.graphite} onclick={() => aqua.setGraphite(true)}><i></i>{t("Графит", "Graphite")}</button>
                <p class="mut">{t("Цвет кнопок, меню и окон.", "For the overall look of buttons, menus and windows.")}</p>
              {:else if prefTab === "desk"}
                <div class="walls">{#each WALLS as [ru, en], i (i)}<button class:on={mac.wall === i} aria-current={mac.wall === i} onclick={() => setMac({ wall: i })}><i class="w{i}"></i><span>{t(ru, en)}</span></button>{/each}</div>
              {:else if prefTab === "dock"}
                <label class="rng">{t("Размер", "Dock Size")}<input type="range" min="32" max="64" step="4" value={mac.size} oninput={(e) => setMac({ size: +e.currentTarget.value })} /></label>
                <button class="aq-check" role="checkbox" aria-checked={mac.mag} onclick={() => setMac({ mag: !mac.mag })}><i></i>{t("Увеличение", "Magnification")}</button>
                <button class="aq-check" role="checkbox" aria-checked={mac.hide} onclick={() => setMac({ hide: !mac.hide })}><i></i>{t("Автоматически скрывать и показывать Dock", "Automatically hide and show the Dock")}</button>
              {:else}
                <button class="aq-check" role="checkbox" aria-checked={prefs.sound} onclick={() => { prefs.setSound(!prefs.sound); if (prefs.sound) sim.sound("chime"); }}><i></i>{t("Звуки эпохи", "Play period sounds")}</button>
                <p class="mut">{t("Звуки щелчков, загрузки и ошибок.", "Clicks, page loads and alerts.")}</p>
              {/if}
            </div>
          </div>
        {/if}
      </AquaPanel>
    {/if}

    {#if pane === "shut" || pane === "restart"}
      <div class="shade"><div class="ask aq-pin" role="alertdialog" aria-label={pane === "shut" ? t("Выключение", "Shut Down") : t("Перезагрузка", "Restart")}>
        <div class="askx">!</div>
        <div><b>{pane === "shut" ? t("Вы действительно хотите выключить компьютер?", "Are you sure you want to shut down your computer now?") : t("Вы действительно хотите перезагрузить компьютер?", "Are you sure you want to restart the computer now?")}</b>
          <div class="fb">{#if pane === "shut"}<button class="aq-btn" onclick={() => open("restart")}>{t("Перезагрузить", "Restart")}</button><button class="aq-btn" onclick={() => { pane = null; asleep = true; }}>{t("Сон", "Sleep")}</button>{/if}<span class="sp"></span><button class="aq-btn" onclick={() => (pane = null)}>{t("Отменить", "Cancel")}</button><button class="aq-btn def" onclick={() => (pane === "shut" ? sim.exit() : restart())}>{pane === "shut" ? t("Выключить", "Shut Down") : t("Перезагрузить", "Restart")}</button></div></div>
      </div></div>
    {/if}
  </div>
{/if}

{#if loggedOut}
  <div class="login aq" role="dialog" aria-label={t("Вход", "Login")}>
    <b class="lx">Mac OS X</b>
    <button class="lu" onclick={() => (loggedOut = false)}><span class="seal"></span><span>{user}</span></button>
    <div class="lb"><button onclick={() => { loggedOut = false; asleep = true; }}><Icon name="moon" size="18px" />{t("Сон", "Sleep")}</button><button onclick={() => { loggedOut = false; restart(); }}><Icon name="arrow-clockwise" size="18px" />{t("Перезагрузить", "Restart")}</button><button onclick={() => sim.exit()}><Icon name="power" size="18px" />{t("Выключить", "Shut Down")}</button></div>
  </div>
{/if}
{#if asleep}<button class="sleep" onclick={() => (asleep = false)} aria-label={t("Разбудить", "Wake up")}></button>{/if}
{#if restarting || booting}<button class="boot" onclick={() => (booting = false)} aria-label={t("Пропустить загрузку", "Skip startup")}><span class="spin big"></span></button>{/if}

<style>
  .aqd { position: absolute; inset: 0; overflow: hidden; background: #0d3a86; user-select: none; }
  .wall { position: absolute; inset: 0; width: 100%; height: 100%; }
  .area { position: absolute; left: 0; right: 0; top: 22px; bottom: var(--dock); }
  .area.kiosk { top: 0; bottom: 0; z-index: 900; }
  .win { position: absolute; inset: 2px 0 4px; }
  .win.restored { left: 9%; right: 13%; top: 34px; bottom: 26px; }
  .win.gone { visibility: hidden; }
  .mbar { position: absolute; left: 0; right: 0; top: 0; height: 22px; z-index: 600; display: flex; align-items: stretch; background: linear-gradient(rgba(255, 255, 255, .97), rgba(236, 236, 236, .97)); box-shadow: 0 1px 0 rgba(0, 0, 0, .35), 0 1px 4px rgba(0, 0, 0, .25); }
  .menus { flex: 1; min-width: 0; display: flex; }
  .menus :global(.mb) { font-weight: 400; }
  .menus :global(.mb-l) { height: 22px; }
  .menus :global(.mb-slot:first-child > .mb-l) { font-size: 0; width: 34px; display: grid; place-items: center; }
  .menus :global(.mb-slot:first-child > .mb-l)::before { content: ""; width: 15px; height: 16px; background: currentColor; -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 7.6c1.2-.9 2.6-1.3 4-1.1 2.8.4 4.6 2.8 4.6 6 0 4.3-3 9-5.9 9-1 0-1.7-.5-2.7-.5s-1.7.5-2.7.5c-2.9 0-5.9-4.7-5.9-9 0-3.2 1.8-5.6 4.6-6 1.4-.2 2.8.2 4 1.1ZM12.2 5.9c-.1-2.3 1.5-4.3 3.9-4.7.2 2.5-1.5 4.6-3.9 4.7Z'/%3E%3C/svg%3E") center / contain no-repeat; mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 7.6c1.2-.9 2.6-1.3 4-1.1 2.8.4 4.6 2.8 4.6 6 0 4.3-3 9-5.9 9-1 0-1.7-.5-2.7-.5s-1.7.5-2.7.5c-2.9 0-5.9-4.7-5.9-9 0-3.2 1.8-5.6 4.6-6 1.4-.2 2.8.2 4 1.1ZM12.2 5.9c-.1-2.3 1.5-4.3 3.9-4.7.2 2.5-1.5 4.6-3.9 4.7Z'/%3E%3C/svg%3E") center / contain no-repeat; }
  .menus :global(.mb-slot:nth-child(2) > .mb-l) { font-weight: 700; }
  .menus :global(.mb-slot:first-child > .mb-l.on)::before, .menus :global(.mb-slot:first-child > .mb-l:hover)::before { background: #fff; }
  .stat { display: flex; align-items: stretch; flex: none; }
  .si { display: grid; place-items: center; min-width: 26px; padding: 0 7px; border: 0; background: none; color: #000; font: 14px/1 var(--aq-font); cursor: default; }
  .si.on, .si:hover { background: var(--aq-sel); color: #fff; }
  .spot i { width: 17px; height: 17px; border-radius: 50%; display: grid; place-items: center; color: #fff; background: radial-gradient(circle at 50% 30%, #9cc8ff, #2a64d6 70%); box-shadow: inset 0 0 0 1px rgba(0, 0, 60, .4); }
  .drop { position: absolute; top: 22px; right: 0; z-index: 650; min-width: 220px; padding: 6px 0; background: rgba(255, 255, 255, .96); box-shadow: 0 5px 16px rgba(0, 0, 0, .38), 0 0 0 1px rgba(0, 0, 0, .14); border-radius: 0 0 5px 5px; display: flex; flex-direction: column; }
  .drop button { border: 0; background: none; text-align: left; padding: 3px 14px; font: 14px/1.3 var(--aq-font); color: #000; display: flex; align-items: center; gap: 7px; cursor: default; }
  .drop button:hover { background: var(--aq-sel); color: #fff; }
  .drop hr { border: 0; border-top: 1px solid #ddd; margin: 4px 0; width: 100%; }
  .drop .dt { padding: 3px 14px; color: #888; font-size: 14px; }
  .vol { right: 140px; flex-direction: row; align-items: center; gap: 6px; padding: 6px 14px; }
  .vol button { padding: 0; } .vol button:hover { background: none; color: #000; }
  .clockm { right: 40px; }
  .spotm { width: 330px; padding: 8px 0 6px; }
  .sl { display: flex; align-items: center; gap: 8px; padding: 0 10px 6px; border-bottom: 1px solid #ddd; } .sl b { font-size: 13px; } .sl input { flex: 1; border-radius: 10px; }
  .spotm h4 { margin: 6px 0 2px; padding: 0 14px; font: 700 11px/1.3 var(--aq-font); color: #666; text-align: right; border-top: 1px solid #eee; }
  .spotm .mut { padding: 6px 14px; margin: 0; }
  .sm { width: 16px; height: 16px; flex: none; display: inline-grid; }
  .sm :global(.mk), .ic :global(.mk) { width: 100%; height: 100%; display: grid; place-items: center; background: var(--mk-bg); color: var(--mk-fg); font: 700 calc(var(--ds, 16px) * .34)/1 Georgia, serif; border-radius: 22%; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .25), inset 0 6px 8px rgba(255, 255, 255, .35); }
  .sm :global(.mk) { font-size: 8px; }
  .ic :global(.mk-c) { border-radius: 50%; }
  .hd { position: absolute; top: 34px; right: 14px; width: 88px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px; border: 0; background: none; color: #fff; font: 12px/1.2 var(--aq-font); text-shadow: 0 1px 2px rgba(0, 0, 0, .8); cursor: default; border-radius: 4px; }
  .hd.sel .hdi { background-color: rgba(0, 0, 0, .25); } .hd.sel .hdn { background: var(--aq-sel-flat); border-radius: 8px; padding: 0 6px; text-shadow: none; }
  .hdi { width: 54px; height: 42px; border-radius: 4px; display: grid; place-items: end center; padding-bottom: 7px; background: linear-gradient(#f2f2f2, #b9b9b9 45%, #8d8d8d 50%, #c4c4c4); box-shadow: 0 2px 4px rgba(0, 0, 0, .5), inset 0 0 0 1px rgba(0, 0, 0, .3); }
  .hdi i { width: 6px; height: 3px; border-radius: 1px; background: #5df15d; box-shadow: 0 0 4px #5df15d; }
  .dockzone { position: absolute; left: 0; right: 0; bottom: 0; height: 6px; z-index: 590; }
  .dockw { position: absolute; left: 0; right: 0; bottom: 0; z-index: 580; display: flex; justify-content: center; pointer-events: none; transition: transform .2s; }
  .dockw.gone { transform: translateY(110%); }
  .dock { pointer-events: auto; display: flex; align-items: flex-end; gap: 4px; padding: 4px 10px 3px; border-radius: 6px 6px 0 0; background: rgba(255, 255, 255, .32); border: 1px solid rgba(255, 255, 255, .55); border-bottom: 0; box-shadow: 0 0 12px rgba(0, 0, 0, .25), inset 0 1px rgba(255, 255, 255, .5); backdrop-filter: blur(2px); }
  .di { position: relative; width: calc(var(--ds) * var(--z, 1)); height: calc(var(--ds) * var(--z, 1) + 6px); padding: 0 0 6px; border: 0; background: none; cursor: default; transition: width .08s, height .08s; display: grid; place-items: end center; }
  .ic { width: 100%; aspect-ratio: 1; display: grid; place-items: center; --ds: inherit; border-radius: 22%; filter: drop-shadow(0 2px 2px rgba(0, 0, 0, .45)); }
  .di .tip { position: absolute; bottom: calc(100% + 6px); left: 50%; transform: translateX(-50%); white-space: nowrap; padding: 2px 10px; border-radius: 10px; background: rgba(0, 0, 0, .7); color: #fff; font: 13px/1.3 var(--aq-font); opacity: 0; pointer-events: none; }
  .di:hover .tip { opacity: 1; }
  .run { position: absolute; bottom: 0; left: 50%; transform: translateX(-50%); border: 4px solid transparent; border-bottom: 5px solid #000; border-top: 0; }
  /* A plain folder, not Apple's two-tone face. */
  .finder { position: relative; display: grid; place-items: center; background: linear-gradient(#9ccfff, #2f74d0); color: #fff; box-shadow: inset 0 0 0 1px rgba(0, 0, 60, .4); overflow: hidden; }
  .prefs { background: linear-gradient(#d9d9d9, #8f8f8f); color: #333; }
  .dsep { width: 1px; align-self: stretch; margin: 4px 4px 8px; background: rgba(0, 0, 0, .35); box-shadow: 1px 0 rgba(255, 255, 255, .5); }
  .trash { position: relative; background: none; filter: none; }
  .trash i { position: absolute; left: 22%; right: 22%; top: 18%; bottom: 6%; border-radius: 3px 3px 12% 12%; background: repeating-linear-gradient(90deg, rgba(255, 255, 255, .9) 0 2px, transparent 2px 6px), repeating-linear-gradient(rgba(255, 255, 255, .9) 0 2px, transparent 2px 6px), rgba(160, 170, 185, .55); box-shadow: inset 0 0 0 2px #e8ecf2, 0 2px 3px rgba(0, 0, 0, .4); }
  .mini { background: #fff; padding: 12%; box-shadow: inset 0 0 0 1px #888; }
  .mini > span { display: grid; width: 100%; height: 100%; }
  .fnd { flex: 1; min-height: 0; display: flex; }
  .fside { width: 150px; flex: none; padding: 8px 6px; display: flex; flex-direction: column; gap: 1px; background: rgba(232, 238, 247, .9); border-right: 1px solid #9a9a9a; border-top: 1px solid #9a9a9a; }
  .fside button { border: 0; background: none; text-align: left; padding: 3px 8px; font: 12px/1.3 var(--aq-font); cursor: default; border-radius: 3px; }
  .fside button.on { background: var(--aq-sel); color: #fff; }
  .fgrid { flex: 1; min-width: 0; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 10px; padding: 14px; background: #fff; overflow: auto; border-top: 1px solid #9a9a9a; }
  .fi { width: 92px; display: flex; flex-direction: column; align-items: center; gap: 4px; border: 0; background: none; font: 12px/1.2 var(--aq-font); cursor: default; padding: 4px; border-radius: 4px; text-align: center; --ds: 48px; }
  .fi .ic { width: 48px; } .fi:focus { background: #d5e1f6; outline: 0; }
  .doc { background: #fff; color: #2a64d6; box-shadow: inset 0 0 0 1px #aaa; border-radius: 3px; width: 40px !important; }
  .fold { background: linear-gradient(#a9cff7, #6aa7ea); border-radius: 4px; }
  .fstat { flex: none; padding: 3px; text-align: center; font-size: 11px; color: #333; }
  .about { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 8px; padding: 14px; text-align: center; }
  .bigx { width: 74px; height: 74px; border-radius: 50%; display: grid; place-items: center; font: 700 44px/1 Georgia, serif; color: #1b3f86; background: radial-gradient(circle at 50% 30%, #e6f1ff, #8fb6ea 70%, #4d77b8); box-shadow: 0 3px 8px rgba(0, 0, 0, .4); }
  .about dl { display: grid; grid-template-columns: auto auto; gap: 2px 8px; margin: 6px 0 0; font-size: 11px; } .about dt { text-align: right; font-weight: 700; } .about dd { margin: 0; text-align: left; }
  .spin { width: 22px; height: 22px; border-radius: 50%; border: 3px solid rgba(0, 0, 0, .15); border-top-color: #555; animation: spin 1s linear infinite; }
  .spin.big { width: 34px; height: 34px; border-color: rgba(0, 0, 0, .12); border-top-color: #444; }
  @keyframes spin { to { transform: rotate(1turn); } }
  .force { flex: 1; display: flex; flex-direction: column; gap: 8px; padding: 12px; } .force p { margin: 0; } .force .aq-list { flex: 1; }
  .mini2 { width: 16px; height: 16px; display: inline-block; border-radius: 3px; }
  .fb { display: flex; justify-content: flex-end; gap: 8px; margin-top: 10px; flex-wrap: wrap; } .fb .sp { flex: 1; }
  .prefs { flex: 1; display: flex; flex-direction: column; min-height: 0; }
  .ptabs { display: flex; gap: 4px; padding: 6px 10px; border-bottom: 1px solid #a5a5a5; }
  .ptabs button { width: 86px; display: flex; flex-direction: column; align-items: center; gap: 3px; padding: 4px; border: 0; border-radius: 4px; background: none; font: 11px/1.2 var(--aq-font); cursor: default; color: #222; }
  .ptabs button.on { background: rgba(0, 0, 0, .12); box-shadow: inset 0 1px 3px rgba(0, 0, 0, .25); }
  .pbody { flex: 1; padding: 16px 20px; display: flex; flex-direction: column; align-items: flex-start; gap: 8px; background: #ececec; }
  .walls { display: flex; gap: 12px; flex-wrap: wrap; }
  .walls button { display: flex; flex-direction: column; align-items: center; gap: 4px; border: 0; background: none; font: 11px/1.2 var(--aq-font); cursor: default; padding: 4px; border-radius: 4px; }
  .walls button.on { background: var(--aq-sel-flat); color: #fff; }
  .walls i { width: 110px; height: 70px; border-radius: 3px; box-shadow: 0 1px 3px rgba(0, 0, 0, .5); }
  .w0 { background: radial-gradient(circle at 50% 35%, #4f9df0, #0d3a86); } .w1 { background: radial-gradient(circle at 50% 35%, #8d939c, #3b4048); } .w2 { background: radial-gradient(circle at 50% 35%, #9ccf62, #2f6a1d); }
  .rng { display: flex; align-items: center; gap: 10px; }
  .shade { position: absolute; inset: 0; z-index: 700; display: grid; place-items: start center; background: rgba(0, 0, 0, .15); }
  .ask { margin-top: 22px; width: 440px; display: flex; gap: 14px; padding: 16px 18px; border-radius: 0 0 6px 6px; box-shadow: 0 8px 24px rgba(0, 0, 0, .5); }
  .askx { width: 52px; height: 52px; flex: none; display: grid; place-items: center; border-radius: 10px; font: 700 34px/1 Georgia, serif; color: #6b4b00; background: linear-gradient(#ffe98a, #f2b622); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .3); }
  .login { position: absolute; inset: 0; z-index: 9000; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 26px; color: #fff; background: radial-gradient(circle at 50% 40%, #6aa6ef, #12407f); }
  .lx { font: 300 38px/1 var(--aq-font); text-shadow: 0 2px 6px rgba(0, 0, 0, .5); }
  .lu { display: flex; align-items: center; gap: 14px; min-width: 260px; padding: 12px 18px; border: 1px solid rgba(255, 255, 255, .6); border-radius: 8px; background: rgba(255, 255, 255, .92); color: #000; font: 16px/1 var(--aq-font); cursor: pointer; }
  .seal { width: 48px; height: 48px; border-radius: 6px; background: radial-gradient(circle at 50% 60%, #c99a72 22%, #8a5a3c 23% 55%, #8fd0ee 56%); box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .3); }
  .lb { position: absolute; bottom: 30px; display: flex; gap: 40px; } .lb button { display: flex; flex-direction: column; align-items: center; gap: 6px; border: 0; background: none; color: #fff; font: 12px/1 var(--aq-font); cursor: pointer; }
  .sleep { position: absolute; inset: 0; z-index: 9500; border: 0; background: #000; cursor: none; }
  .boot { position: absolute; inset: 0; z-index: 9600; border: 0; display: grid; place-items: center; background: #c6c6c6; cursor: default; }
  /* compact */
  .aqc { position: absolute; inset: 0; display: flex; flex-direction: column; background: #0d3a86; }
  .cbar { height: 44px; flex: none; display: flex; align-items: stretch; background: linear-gradient(#fff, #e6e6e6); border-bottom: 1px solid #8a8a8a; z-index: 2; }
  .cb { min-width: 44px; padding: 0 10px; border: 0; background: none; font: 15px/1 var(--aq-font); color: #000; display: grid; place-items: center; grid-auto-flow: column; gap: 4px; }
  .cb.an { font-weight: 700; } .cb small { font-size: 11px; font-weight: 400; } .csp { flex: 1; }
  .apl { width: 18px; height: 20px; fill: #000; }
  .cwin { flex: 1; min-height: 0; position: relative; }
  .cwin.kiosk { position: absolute; inset: 0; z-index: 5; }
  .cwin.gone { visibility: hidden; }
  .cback { position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); display: flex; align-items: center; gap: 10px; min-height: 48px; padding: 0 18px; border: 1px solid rgba(255, 255, 255, .6); border-radius: 24px; background: rgba(255, 255, 255, .9); font: 15px/1.2 var(--aq-font); }
  .cback :global(.mk) { width: 28px; height: 28px; display: grid; place-items: center; background: var(--mk-bg); color: var(--mk-fg); border-radius: 6px; font: 700 12px/1 Georgia, serif; }
  .csheet { position: absolute; inset: 0; z-index: 50; display: flex; flex-direction: column; background: #f2f2f2; }
  .csh { height: 52px; flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 12px; background: linear-gradient(#fff, #e3e3e3); border-bottom: 1px solid #999; font-size: 16px; }
  .cls { flex: 1; overflow: auto; padding: 6px 0 20px; }
  .cmh { width: 100%; min-height: 44px; display: flex; align-items: center; justify-content: space-between; padding: 0 16px; border: 0; border-bottom: 1px solid #ddd; background: #e9e9e9; font: 700 15px/1.2 var(--aq-font); color: #000; text-align: left; }
  .cit { width: 100%; min-height: 44px; display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 0 16px 0 28px; border: 0; border-bottom: 1px solid #eee; background: #fff; font: 15px/1.2 var(--aq-font); color: #000; text-align: left; }
  .cit:disabled { color: #aaa; } .cit small { color: #888; }
  .csub { display: flex; flex-direction: column; } .csub > span { padding: 8px 28px 4px; font-size: 12px; color: #777; } .csub .cit { padding-left: 40px; }
  .cls hr { border: 0; border-top: 1px solid #ccc; margin: 0; }
  .anl { display: block; }
</style>
