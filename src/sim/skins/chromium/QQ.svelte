<!--
  Tencent's QQ Browser on Windows 11: two engines in one window with the core switch in the address
  bar, the workbench (vertical tabs grouped by site), the Yuanbao assistant beside the page, the file
  toolbox and a start page with search, a site grid and a feed. Chinese names are decoration only.
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import { Cr, FONT_WIN, SITES, favOf, siteName, type CrItem, type Fork } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import { Cores, IE_VERSIONS } from "./core.svelte";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrVTabs from "./CrVTabs.svelte";
  import CrAsk from "./CrAsk.svelte";
  import CrFeed from "./CrFeed.svelte";
  import CrConvert from "./CrConvert.svelte";
  import CrCoreBar from "./CrCoreBar.svelte";
  import CrCoreRules from "./CrCoreRules.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  const cfg: Fork = { scheme: "qqbrowser", product: "QQ Browser", short: "QQ Browser", translate: true, pages: [...BASE_PAGES, "tools"], own: { tools: { n: ["Инструменты для файлов", "File toolbox"], icon: "wrench" } }, lastTabCloses: false };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  const core = new Cores(cr);
  $effect(() => { core.apply(); });
  const t = (ru: string, en: string) => cr.t(ru, en);

  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const ie = $derived(core.now === "ie");
  const bench = $derived(cr.set.x.bench === true);
  let ai = $state(false);
  let queue = $state<{ id: number; q: string; op?: "summary" } | null>(null);
  const ask = (q: string, op?: "summary") => { ai = true; if (q.trim()) queue = { id: Date.now(), q, op }; };
  let q = $state("");
  let mode = $state<"ai" | "web">("web");

  const grid = $derived([...SITES.map((s) => ({ url: s.url, title: siteName(s.url, cr.ru) })), ...["wechat", "qqbrowser", "chrome", "ie", "firefox", "edge", "safari", "opera", "yandex", "coccoc", "se360", "netscape", "ucbrowser"].map((id) => BROWSERS.find((x) => x.id === id)).filter((x): x is Browser => !!x).map((x) => ({ url: "wiki.ice/" + x.id, title: nameOf(x, cr.ru ? "ru" : "en").replace(/\s*\(.*\)/, ""), b: x }))].slice(0, 18) as { url: string; title: string; b?: Browser }[]);

  const menu = (): CrItem[] => cr.appMenu({
    extra: [
      { sep: true },
      { label: t("Рабочая панель с вкладками", "Tab workbench"), icon: "sidebar-simple", checked: bench, act: () => cr.saveX("bench", !bench) },
      { label: t("Помощник Yuanbao", "Yuanbao assistant"), icon: "sparkle", checked: ai, act: () => (ai = !ai) },
      { label: t("Инструменты для файлов", "File toolbox"), icon: "wrench", act: () => cr.open("tools") },
      { label: ie ? t("Ядро: режим совместимости", "Engine: compatibility mode") : t("Ядро: быстрый режим", "Engine: speed mode"), icon: "lightning", disabled: !pageOk, items: pageOk ? coreItems() : undefined },
    ],
  });
  const coreItems = (): CrItem[] => [
    { label: t("Быстрый режим (Blink)", "Speed mode (Blink)"), checked: !ie, act: () => core.use("blink") },
    { label: t("Режим совместимости (IE)", "Compatibility mode (IE)"), checked: ie, act: () => core.use("ie") },
    { sep: true }, { kind: "head", label: t("Версия IE", "IE version") },
    ...IE_VERSIONS.map((v) => ({ label: "IE " + v, checked: core.ie === v, act: () => { if (!ie) core.use("ie"); core.setIe(v); } })),
  ];
</script>

{#snippet glyph()}<i class="yb"><svg viewBox="0 0 24 24"><path d="M12 3.500 14.200 9.800 20.500 12l-6.300 2.200L12 20.500l-2.200-6.300L3.500 12l6.300-2.200Z" /></svg></i>{/snippet}
{#snippet assistant()}
  <CrAsk {cr} name="Yuanbao" {glyph} class="ybp" {queue} onclose={() => (ai = false)} greeting={t("Yuanbao читает открытую страницу: перескажет, выпишет факты и ссылки, найдёт статью в энциклопедии.", "Yuanbao reads the open page: it retells it, lists facts and links, and looks things up in the encyclopedia.")}
    placeholder={t("Спросите о странице", "Ask about the page")} chips={[{ label: t("Пересказ", "Summary"), icon: "list-bullets", op: "summary" }, { label: t("План", "Outline"), icon: "list-numbers", op: "outline" }, { label: t("Факты", "Facts"), icon: "list-checks", op: "facts" }, { label: t("Ссылки", "Links"), icon: "link", op: "links" }]} />
{/snippet}

{#snippet ntp()}
  <div class="qn">
    <div class="hero"><span class="lg">{@html mark(b)}</span>
      <div class="sb">
        <div class="md" role="tablist">{#each [["web", t("Поиск в сети", "Web search")], ["ai", "Yuanbao"]] as [id, l] (id)}<button role="tab" aria-selected={mode === id} class:on={mode === id} onclick={() => (mode = id as "ai" | "web")}>{l}</button>{/each}</div>
        <form onsubmit={(e) => { e.preventDefault(); const s = q.trim(); if (!s) return; q = ""; if (mode === "ai") ask(s); else cr.navigate(s); }}><input bind:value={q} placeholder={mode === "ai" ? t("Спросите Yuanbao", "Ask Yuanbao") : t("Введите запрос или адрес", "Search or enter an address")} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" /><button aria-label={t("Искать", "Search")}><Icon name={mode === "ai" ? "arrow-up" : "magnifying-glass"} size="20px" /></button></form>
      </div>
    </div>
    <div class="grid">{#each grid as s (s.url)}{@const f = favOf(s.url, cr.ru)}<button onclick={() => sim.go(s.url)} title={s.title}>{#if s.b}{@html mark(s.b)}{:else}<i style:background={f?.bg ?? "#1e6fff"}>{f?.ch ?? s.title[0]}</i>{/if}<span>{s.title}</span></button>{/each}</div>
    <div class="quick">
      <button onclick={() => cr.open("tools")}><i style:background="#1a9e57"><Icon name="wrench" size="20px" /></i><span><b>{t("Инструменты для файлов", "File toolbox")}</b><small>PDF, Word, Excel, Markdown</small></span></button>
      {#if !compact}<button onclick={() => cr.saveX("bench", !bench)} aria-pressed={bench}><i style:background="#7c4dff"><Icon name="sidebar-simple" size="20px" /></i><span><b>{t("Рабочая панель", "Workbench")}</b><small>{bench ? t("Вкладки сгруппированы слева", "Tabs are grouped on the left") : t("Собрать вкладки слева по сайтам", "Group tabs by site on the left")}</small></span></button>{/if}
      <button onclick={() => sim.go("penguin.ice/")}><i style:background="#f08c00"><Icon name="lightning" size="20px" /></i><span><b>{t("Два движка", "Two engines")}</b><small>{t("Открыть старый сайт в ядре IE", "Open an old site in the IE core")}</small></span></button>
    </div>
    <div class="fd"><CrFeed {cr} variant="cards" title={t("Для чтения", "Worth reading")} step={6} /></div>
  </div>
{/snippet}

{#snippet view()}<div class="vw">{#if ie}<CrCoreBar {cr} {core} />{/if}<div class="pg"><Viewport {sim} ua={ie ? "ie" : "modern"} /></div></div>{/snippet}
{#snippet skinPage(id: string)}{#if id === "tools"}<CrConvert {cr} />{/if}{/snippet}
{#snippet settings(query: string)}<CrCoreRules {cr} {core} {query} />{/snippet}

<div class="qq" class:dark={cr.dark} class:bench={bench && !compact} style:--cr-font={FONT_WIN}>
  {#if compact}
    <CrPhone {cr} bottom {ntp} {view} {skinPage} skinPages={["tools"]} settingsExtra={settings} settingsNav={[{ id: "cores", icon: "lightning", label: t("Движки", "Engines") }]} placeholder={t("Поиск или адрес", "Search or address")}>
      {#snippet barExtra()}{#if pageOk}<button class="mc" class:ie onclick={() => core.use(ie ? "blink" : "ie")} aria-label={t("Переключить движок", "Switch engine")}>{#if ie}<b>e</b>{:else}<Icon name="lightning" size="20px" />{/if}</button>{/if}<button class="mc" onclick={() => (ai = !ai)} aria-label="Yuanbao">{@render glyph()}</button>{/snippet}
      {#snippet over()}{#if ai}<div class="full">{@render assistant()}</div>{/if}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="win11" shape="pill" {menu} menuIcon="list" noTabs={bench} {ntp} {view} {skinPage} skinPages={["tools"]} barOnNtp={false} sideCustomize={false} settingsExtra={settings} settingsNav={[{ id: "cores", icon: "lightning", label: t("Движки", "Engines") }]} os="Windows 11"
      placeholder={t("Введите запрос или адрес", "Search or enter an address")} aboutNote={t("Ядра: Blink и Trident", "Cores: Blink and Trident")} ctxExtra={() => (pageOk ? [{ label: ie ? t("Открыть в быстром режиме", "Open in speed mode") : t("Открыть в режиме совместимости", "Open in compatibility mode"), icon: "lightning", act: () => core.use(ie ? "blink" : "ie") }, ...(ie ? [{ label: t("Версия IE", "IE version"), icon: "browser", items: IE_VERSIONS.map((v) => ({ label: "IE " + v, checked: core.ie === v, act: () => core.setIe(v) })) }] : [])] : [])}>
      {#snippet topBar()}<span class="ttl">{cr.tabTitle(sim.tab)}</span>{/snippet}
      {#snippet tabsLead()}<button class="wb" onclick={() => cr.saveX("bench", true)} aria-label={t("Рабочая панель", "Workbench")} title={t("Рабочая панель: вкладки слева", "Workbench: tabs on the left")}><Icon name="sidebar-simple" size="18px" /></button>{/snippet}
      {#snippet omniTail()}{#if pageOk}<button class="cs" class:ie onclick={() => core.use(ie ? "blink" : "ie")} title={ie ? t(`Режим совместимости, IE ${core.ie}. Нажмите для быстрого режима`, `Compatibility mode, IE ${core.ie}. Click for speed mode`) : t("Быстрый режим. Нажмите для режима совместимости", "Speed mode. Click for compatibility mode")} aria-label={t("Переключить движок", "Switch engine")}>{#if ie}<b>e</b>{t("Совместимость", "Compatible")}{:else}<Icon name="lightning" size="16px" />{/if}</button>{/if}{/snippet}
      {#snippet toolTail()}<button class="ybb" class:on={ai} onclick={() => (ai = !ai)} aria-pressed={ai}>{@render glyph()}Yuanbao</button><button class="tbx" onclick={() => cr.open("tools")} aria-label={t("Инструменты для файлов", "File toolbox")} title={t("Инструменты для файлов", "File toolbox")}><Icon name="wrench" size="18px" /></button>{/snippet}
      {#snippet left()}{#if bench}<CrVTabs {cr} byHost newTop>{#snippet head()}<div class="wh"><b>{t("Рабочая панель", "Workbench")}</b><span>工作台</span><button onclick={() => cr.saveX("bench", false)} aria-label={t("Вернуть вкладки наверх", "Move tabs back to the top")} title={t("Вернуть вкладки наверх", "Move tabs back to the top")}><Icon name="caret-double-left" size="15px" /></button></div>{/snippet}</CrVTabs>{/if}{/snippet}
      {#snippet right()}{#if ai}{@render assistant()}{/if}{/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .qq { position: relative; width: 100%; height: 100%;
    --cr-frame: linear-gradient(90deg, #dce8ff, #e6edff 45%, #ece9ff); --cr-frame-ink: #1f2329; --cr-tool: #fff; --cr-ink: #1f2329; --cr-icon: #4e5969; --cr-muted: #86909c; --cr-omni: #f2f5fa; --cr-omni-hover: #e9eef7; --cr-omni-focus: #fff; --cr-accent: #1e6fff; --cr-on-accent: #fff; --cr-sep: #c3cbd9; --cr-sep-soft: #e5e9f2; --cr-hover: rgba(30, 60, 130, .07); --cr-hover-strong: rgba(30, 60, 130, .14); --cr-tab-hover: rgba(255, 255, 255, .6); --cr-tab-on: #fff; --cr-frame-hover: rgba(30, 60, 130, .1);
    --cr-menu-bg: #fff; --cr-menu-ink: #1f2329; --cr-menu-hi: #f0f5ff; --cr-menu-sep: #eef1f6; --cr-menu-muted: #86909c; --cr-menu-radius: 12px; --cr-menu-shadow: 0 10px 36px rgba(20, 50, 120, .22), 0 0 0 1px rgba(20, 50, 120, .06); --cr-chip: rgba(30, 60, 130, .07);
    --ip-bg: #f5f7fb; --ip-card: #fff; --ip-ink: #1f2329; --ip-muted: #86909c; --ip-line: #eef1f6; --ip-field: #e9eef7; --ip-accent: #1e6fff; --ip-nav-hi: #e1ecff; --ip-nav-ink: #0c4ac0; --ip-shadow: 0 1px 4px rgba(20, 50, 120, .09); --strip-h: 42px; --tab-h: 32px; --tool-h: 46px; --omni-h: 34px; --omni-r: 10px; --omni-r-open: 10px 10px 0 0; --pill-r: 9px; --tab-w: 210px; --vt-bg: var(--cr-tool); --vt-on: #e6efff; --vt-shadow: none; --feed-on: #1e6fff; }
  .qq.dark { --cr-frame: linear-gradient(90deg, #171c28, #1a1d2c 45%, #1f1c2e); --cr-frame-ink: #e5e8ef; --cr-tool: #23262f; --cr-ink: #e9ecf2; --cr-icon: #bcc3d0; --cr-muted: #8f97a6; --cr-omni: #2f333e; --cr-omni-hover: #363b48; --cr-omni-focus: #1a1d25; --cr-accent: #5b97ff; --cr-sep: #454b5a; --cr-sep-soft: #363b48; --cr-hover: rgba(255, 255, 255, .08); --cr-hover-strong: rgba(255, 255, 255, .15); --cr-tab-hover: rgba(255, 255, 255, .07); --cr-tab-on: #343946; --cr-frame-hover: rgba(255, 255, 255, .1); --cr-cap-hover: rgba(255, 255, 255, .1);
    --cr-menu-bg: #2b2f3a; --cr-menu-ink: #e9ecf2; --cr-menu-hi: rgba(91, 151, 255, .16); --cr-menu-sep: #3b4150; --cr-menu-muted: #8f97a6; --cr-menu-shadow: 0 10px 36px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, .06); --cr-status-bg: #2b2f3a; --cr-status-ink: #e9ecf2; --cr-chip: rgba(255, 255, 255, .08); --ip-bg: #1a1d25; --ip-card: #262a34; --ip-ink: #e9ecf2; --ip-muted: #8f97a6; --ip-line: #363b48; --ip-field: #2f333e; --ip-accent: #5b97ff; --ip-nav-hi: #26406f; --ip-nav-ink: #d7e5ff; --ip-hover: rgba(255, 255, 255, .06); --ip-tg-off: transparent; --ip-tg-ring: #8f97a6; --vt-on: #2c3d60; --cr-page-bg: #1a1d25; --cr-note-bg: #e9ecf2; --cr-note-ink: #1f2329; }
  .qq :global(.yb) { width: var(--g, 20px); height: var(--g, 20px); border-radius: 32%; display: grid; place-items: center; background: linear-gradient(140deg, #35d6a6, #1e8fff 60%, #6a5bff); flex: none; } .qq :global(.yb svg) { width: 70%; fill: #fff; }
  .qq :global(.mid > .vt) { border-right: 1px solid var(--cr-sep-soft); }
  .wb, .tbx { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 9px; display: grid; place-items: center; background: transparent; color: var(--cr-icon); align-self: center; cursor: default; flex: none; } .wb { margin: 0 2px 0 8px; } .wb:hover { background: var(--cr-frame-hover); } .tbx:hover { background: var(--cr-hover); }
  .ttl { padding: 0 16px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cs { display: flex; align-items: center; gap: 6px; height: 26px; min-width: 28px; padding: 0 6px; border: 0; border-radius: 8px; background: transparent; color: #1e8fff; font: 12px/1 var(--cr-font); cursor: default; } .cs:hover { background: var(--cr-hover); } .cs.ie { background: #e8f3ff; color: #0a64c2; } .dark .cs.ie { background: #1f3a5f; color: #a8cfff; } .cs b, .mc b { font: italic 800 18px/1 Georgia, serif; }
  .ybb { display: flex; align-items: center; gap: 7px; height: 32px; margin: 0 2px; padding: 0 12px 0 7px; border: 0; border-radius: 10px; background: var(--cr-omni); color: var(--cr-ink); font: 500 13px/1 var(--cr-font); cursor: default; } .ybb:hover, .ybb.on { background: color-mix(in srgb, var(--cr-accent) 18%, var(--cr-tool)); }
  .wh { display: flex; align-items: center; gap: 8px; padding: 4px 4px 6px 10px; color: var(--cr-ink); } .wh span { flex: 1; color: var(--cr-muted); font-size: 12px; } .wh button { width: 28px; height: 28px; padding: 0; border: 0; border-radius: 8px; display: grid; place-items: center; background: transparent; color: var(--cr-icon); cursor: default; } .wh button:hover { background: var(--cr-hover); }
  .vw { position: absolute; inset: 0; display: flex; flex-direction: column; } .pg { position: relative; flex: 1; min-height: 0; }
  .qn { position: absolute; inset: 0; overflow: auto; background: radial-gradient(1000px 420px at 22% -60px, #d7e7ff, transparent 70%), radial-gradient(900px 420px at 82% -80px, #e6ddff, transparent 70%), var(--ip-bg); color: var(--cr-ink); font: 14px/1.35 var(--cr-font); container-type: inline-size; } .dark .qn { background: radial-gradient(1000px 420px at 22% -60px, #1f3763, transparent 70%), radial-gradient(900px 420px at 82% -80px, #37285f, transparent 70%), var(--ip-bg); }
  .hero { display: flex; align-items: flex-end; justify-content: center; gap: 20px; padding: 62px 24px 30px; } .lg :global(.mk) { --s: 64px; box-shadow: 0 8px 24px rgba(30, 111, 255, .3); }
  .sb { width: min(660px, 100%); } .md { display: flex; gap: 4px; padding: 0 8px 8px; } .md button { min-height: 28px; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: var(--cr-muted); font: inherit; cursor: default; } .md button:hover { background: var(--cr-hover); } .md .on { color: var(--cr-accent); font-weight: 600; background: color-mix(in srgb, var(--cr-accent) 12%, transparent); }
  .sb form { display: flex; align-items: center; height: 54px; padding: 0 6px 0 20px; border-radius: 16px; background: var(--ip-card); box-shadow: 0 0 0 1.5px var(--cr-accent), 0 10px 30px rgba(30, 80, 200, .14); } .sb input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; font-size: 16px; } .sb form button { width: 58px; height: 42px; border: 0; border-radius: 12px; background: var(--cr-accent); color: #fff; display: grid; place-items: center; cursor: default; } .sb form button:hover { filter: brightness(1.08); }
  .grid { width: min(960px, calc(100% - 32px)); margin: 0 auto; padding: 14px; box-sizing: border-box; border-radius: 20px; background: color-mix(in srgb, var(--ip-card) 86%, transparent); box-shadow: var(--ip-shadow); display: grid; grid-template-columns: repeat(9, 1fr); gap: 4px; }
  .grid button { display: grid; justify-items: center; gap: 8px; padding: 12px 4px 10px; border: 0; border-radius: 14px; background: transparent; color: inherit; font: 12px/1.2 var(--cr-font); cursor: pointer; min-width: 0; } .grid button:hover { background: var(--cr-hover); } .grid i, .grid :global(.mk) { --s: 40px; width: 40px; height: 40px; border-radius: 12px; display: grid; place-items: center; color: #fff; font-style: normal; font-weight: 700; font-size: 17px; box-shadow: none; } .grid span { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .quick { width: min(960px, calc(100% - 32px)); margin: 16px auto 26px; display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px; } .quick button { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 10px 16px; border: 0; border-radius: 16px; background: var(--ip-card); color: inherit; font: inherit; text-align: left; box-shadow: var(--ip-shadow); cursor: default; } .quick button:hover { box-shadow: 0 0 0 1.5px var(--cr-accent); } .quick i { width: 38px; height: 38px; border-radius: 11px; display: grid; place-items: center; color: #fff; flex: none; } .quick span { display: grid; } .quick b { font-weight: 600; } .quick small { color: var(--cr-muted); }
  .fd { --feed-w: 960px; --feed-card: var(--ip-card); --feed-r: 16px; padding: 0 16px 48px; }
  .mc { width: 42px; height: 44px; padding: 0; border: 0; border-radius: 12px; display: grid; place-items: center; background: transparent; color: #1e8fff; --g: 26px; flex: none; } .full { position: absolute; inset: 0; z-index: 26; display: flex; --ask-w: 100%; }
  @container (max-width: 760px) { .hero { padding: 26px 16px 18px; } .lg { display: none; } .grid { grid-template-columns: repeat(auto-fill, minmax(76px, 1fr)); } .quick { grid-template-columns: 1fr; } .md button { min-height: 40px; } }
</style>
