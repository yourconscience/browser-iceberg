<!--
  Helium (imput, 2026) on macOS: ungoogled Chromium in one slim row, with four layouts (classic,
  compact, vertical, frameless), uBlock Origin built in, !bangs resolved in the browser, split view,
  no Google anywhere, and a first-run card where every network service starts switched off.
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { Cr, FONT_MAC, type CrItem, type Fork, type Sugg } from "./kit.svelte";
  import { BASE_PAGES, UNGOOGLED_FLAGS } from "./forks";
  import { trackersFor } from "../webkit/wk.svelte";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrVTabs from "./CrVTabs.svelte";
  import CrPane from "./CrPane.svelte";
  import CrFav from "./CrFav.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  const cfg: Fork = { scheme: "helium", product: "Helium", short: "Helium", google: false, translate: false, pages: [...BASE_PAGES, "flags", "version"], flags: UNGOOGLED_FLAGS.filter((f) => !/grab|avatar/.test(f.id)), lastTabCloses: true };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  const t = (ru: string, en: string) => cr.t(ru, en);

  type Layout = "classic" | "compact" | "vertical" | "frameless";
  const layout = $derived<Layout>(cr.set.x.layout ?? "compact");
  const LAYOUTS = $derived<[Layout, string, string][]>([
    ["classic", t("Классическая", "Classic"), t("Вкладки над панелью", "Tabs above the toolbar")], ["compact", t("Компактная", "Compact"), t("Всё в одну строку", "Everything in one row")],
    ["vertical", t("Вертикальная", "Vertical"), t("Вкладки слева", "Tabs on the left")], ["frameless", t("Без рамки", "Frameless"), t("Только страница", "Just the page")],
  ]);
  let cb = $state(false);
  let split = $state<string | null>(null);
  let sw = $state(50);
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const host = $derived(sim.url.split(/[/?]/)[0]);

  // ---------- uBlock Origin ----------
  const off = $derived<string[]>(cr.set.x.uboOff ?? []);
  const uboOn = $derived(!off.includes(host));
  const hits = $derived(pageOk && uboOn ? trackersFor(sim.url) : []);
  const total = $derived<number>(cr.set.x.uboTotal ?? 0);
  let counted = "";
  $effect(() => {
    const k = sim.tab?.busy ? "" : sim.url + "#" + sim.visits.length;
    if (!k || k === counted) return;
    counted = k;
    if (hits.length) cr.saveX("uboTotal", total + hits.length);
  });
  const toggleUbo = () => { cr.saveX("uboOff", uboOn ? [...off, host] : off.filter((h) => h !== host)); sim.reload(); };

  // ---------- !bangs ----------
  const find = (q: string) => BROWSERS.find((x) => [x.id, nameOf(x, "ru"), nameOf(x, "en")].some((n) => n.toLowerCase() === q.toLowerCase()));
  const BANGS: { k: string; n: [string, string]; go: (q: string) => string }[] = [
    { k: "w", n: ["Энциклопедия", "Encyclopedia"], go: (q) => { const x = find(q); return x ? "wiki.ice/" + x.id : q ? "search.ice/?q=" + encodeURIComponent(q) : "wiki.ice/"; } },
    { k: "i", n: ["Ледоруб", "Icepick"], go: (q) => (q ? "search.ice/?q=" + encodeURIComponent(q) : "search.ice/") },
    { k: "n", n: ["Ледовые ведомости", "The Ice Gazette"], go: () => "news.ice/" },
    { k: "t", n: ["Древо браузеров", "Family tree"], go: () => "wiki.ice/tree" },
    { k: "test", n: ["Тест рендеринга", "Rendering test"], go: () => "test.ice/" },
    { k: "p", n: ["Страничка Пингвина", "Penguin's page"], go: () => "penguin.ice/" },
  ];
  const parse = (s: string) => { const m = s.trim().match(/^!(\w*)\s*(.*)$/) ?? s.trim().match(/^(?<rest>.*)\s!(\w+)$/); return m ? (m.groups?.rest !== undefined ? { k: m[2], q: m[1] } : { k: m[1], q: m[2] }) : null; };
  function rewrite(s: string) {
    const p = parse(s), x = p && BANGS.find((y) => y.k === p.k.toLowerCase());
    if (!x || !p) return false;
    cr.close();
    sim.go(x.go(p.q));
    cr.flash(t(`!${x.k}: ${x.n[0]}, без страницы поиска`, `!${x.k}: ${x.n[1]}, no search page in between`));
    return true;
  }
  const extra = (s: string): Sugg[] => { const p = s.trim().startsWith("!") ? parse(s) : null; return p ? BANGS.filter((x) => x.k.startsWith(p.k.toLowerCase())).map((x) => ({ kind: "bang", text: `!${x.k} ${p.q}`.trim(), sub: cr.tt(x.n), go: `!${x.k} ${p.q}`.trim() })) : []; };

  // ---------- services: all off until the user says yes ----------
  const SERVICES: { id: string; n: [string, string]; d: [string, string] }[] = [
    { id: "updates", n: ["Обновления браузера", "Browser updates"], d: ["Проверять новые версии Helium", "Check for new versions of Helium"] },
    { id: "filters", n: ["Списки фильтров", "Filter lists"], d: ["Обновлять правила uBlock Origin", "Keep uBlock Origin's rules fresh"] },
    { id: "bangs", n: ["Список !bang", "!bang list"], d: ["Загрузить полный набор сокращений", "Fetch the full set of shortcuts"] },
    { id: "ext", n: ["Прокси расширений", "Extension proxy"], d: ["Ходить в магазин расширений так, чтобы Google вас не видел", "Reach the extension store without Google seeing you"] },
  ];
  const svc = $derived<Record<string, boolean>>(cr.set.x.svc ?? {});
  const asked = $derived(cr.set.x.asked === true);
  const onCount = $derived(Object.values(svc).filter(Boolean).length);
  const setSvc = (id: string) => cr.saveX("svc", { ...svc, [id]: !svc[id] });

  function setLayout(l: Layout) { cr.saveX("layout", l); cr.close(); if (l === "frameless") cr.flash(t("Подведите указатель к верхнему краю, чтобы увидеть панель", "Move the pointer to the top edge to see the toolbar")); }
  function toggleSplit() { split = split ? null : [...sim.visits].reverse().find((v) => v.url !== sim.url)?.url ?? (sim.url === "wiki.ice/helium" ? "home.ice/" : "wiki.ice/helium"); }
  const menu = (): CrItem[] => cr.appMenu({
    extra: [
      { sep: true },
      { label: t("Раскладка", "Layout"), icon: "layout", items: LAYOUTS.map(([id, n]) => ({ label: n, checked: layout === id, act: () => setLayout(id) })) },
      { label: split ? t("Закрыть разделённый экран", "Close split view") : t("Разделить экран", "Split view"), icon: "square-half", key: "Ctrl+Shift+S", act: toggleSplit },
    ],
    help: [
      { label: t("О браузере Helium", "About Helium"), act: () => cr.open("help") }, { label: "helium://version", act: () => cr.open("version") },
      { label: t("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/helium") }, { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
    ],
  });
  const keys = (e: KeyboardEvent) => { if ((e.metaKey || e.ctrlKey) && e.shiftKey && e.key.toLowerCase() === "s") { toggleSplit(); return true; } return false; };
  let q = $state("");
  let box = $state<HTMLInputElement>();
</script>

{#snippet services()}
  {#each SERVICES as s (s.id)}<label class="sv"><span><b>{cr.tt(s.n)}</b><small>{cr.tt(s.d)}</small></span><input type="checkbox" checked={!!svc[s.id]} onchange={() => setSvc(s.id)} /></label>{/each}
{/snippet}

{#snippet ntp()}
  <div class="hn">
    <form onsubmit={(e) => { e.preventDefault(); const s = q; q = ""; if (s.trim() && !rewrite(s)) cr.navigate(s); }}>
      <Icon name="magnifying-glass" size="20px" /><input bind:this={box} bind:value={q} placeholder={t("Поиск, адрес или !bang", "Search, address or !bang")} aria-label={t("Поиск", "Search")} spellcheck="false" autocomplete="off" />
    </form>
    <div class="bangs">{#each BANGS.slice(0, 5) as x (x.k)}<button onclick={() => { q = `!${x.k} `; box?.focus(); }} title={cr.tt(x.n)}><b>!{x.k}</b>{cr.tt(x.n)}</button>{/each}</div>
    <p class="net">{onCount ? t(`Включено сервисов Helium: ${onCount}`, `Helium services on: ${onCount}`) : t("Сетевых запросов с момента запуска: 0", "Network requests since launch: 0")}</p>
    {#if !asked}
      <div class="first" role="dialog" aria-label={t("Сервисы Helium", "Helium services")}>
        <span class="lg">{@html mark(b)}</span>
        <h2>{t("Спросим один раз", "We'll ask once")}</h2>
        <p>{t("Helium не обращается в сеть без разрешения. Включите только то, что нужно, остальное останется выключенным.", "Helium does not touch the network without permission. Turn on what you need; the rest stays off.")}</p>
        {@render services()}
        <div class="fb"><button onclick={() => { cr.saveX("svc", {}); cr.saveX("asked", true); }}>{t("Ничего не включать", "Keep everything off")}</button><button class="pri" onclick={() => cr.saveX("asked", true)}>{t("Продолжить", "Continue")}</button></div>
      </div>
    {/if}
  </div>
{/snippet}

{#snippet settings(query: string)}
  {#if !query || "helium раскладка layout сервисы services ublock".includes(query.toLowerCase())}
    <section id="crs-helium">
      <h2 class="h2">{t("Раскладка окна", "Window layout")}</h2>
      <div class="lays">{#each LAYOUTS as [id, n, d] (id)}<button class:on={layout === id} onclick={() => setLayout(id)} aria-pressed={layout === id}><span class="pv {id}"><i></i><i></i><i></i></span><b>{n}</b><small>{d}</small></button>{/each}</div>
      <h2 class="h2">{t("Сервисы Helium", "Helium services")}</h2>
      <div class="hc">{@render services()}</div>
    </section>
  {/if}
{/snippet}

<div class="he l-{layout}" class:dark={cr.dark} class:cb style:--cr-font={FONT_MAC}>
  {#if compact}
    <CrPhone {cr} {ntp} {keys} omniExtra={extra} omniRewrite={rewrite} settingsExtra={settings} settingsNav={[{ id: "helium", icon: "layout", label: "Helium" }]} os="macOS" placeholder={t("Поиск, адрес или !bang", "Search, address or !bang")}>
      {#snippet barExtra()}<button class="pub" onclick={toggleUbo} disabled={!pageOk} aria-label="uBlock Origin" class:offu={!uboOn}><Icon name={uboOn ? "shield-check" : "shield-slash"} size="22px" />{#if hits.length}<b>{hits.length}</b>{/if}</button>{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="mac" shape={layout === "classic" ? "chrome" : "pill"} {menu} {ntp} {keys} oneRow={layout !== "classic"} noTabs={layout === "vertical"} avatar={false} barOnNtp={false} sideCustomize={false} omniExtra={extra} omniRewrite={rewrite}
      settingsExtra={settings} settingsNav={[{ id: "helium", icon: "layout", label: "Helium" }]} os="macOS" aboutNote={t("На основе ungoogled-chromium", "Built on ungoogled-chromium")} placeholder={t("Поиск, адрес или !bang", "Search, address or !bang")}
      ctxExtra={(l) => (l ? [{ label: t("Открыть рядом", "Open in split view"), icon: "square-half", act: () => (split = l) }] : [])}>
      {#snippet toolLead()}
        {#if layout === "vertical"}<button class="tbx" class:on={!cb} onclick={() => (cb = !cb)} aria-label={t("Боковая панель вкладок", "Tab sidebar")} title={t("Боковая панель вкладок", "Tab sidebar")}><Icon name="sidebar-simple" size="17px" /></button>{/if}
      {/snippet}
      {#snippet toolTail()}
        <div class="pw">
          <button class="ubo" class:offu={!uboOn} data-popkeep onclick={() => cr.toggle("ubo")} aria-label="uBlock Origin" title="uBlock Origin"><Icon name={uboOn ? "shield-check" : "shield-slash"} size="17px" />{#if hits.length}<b>{hits.length}</b>{/if}</button>
          {#if cr.pop === "ubo"}
            <div class="upop" data-popkeep role="dialog" aria-label="uBlock Origin">
              <header><b>uBlock Origin</b></header>
              <button class="pwr" class:offu={!uboOn} disabled={!pageOk} onclick={toggleUbo} aria-pressed={uboOn} aria-label={uboOn ? t("Выключить на этом сайте", "Disable on this site") : t("Включить на этом сайте", "Enable on this site")}><Icon name="power" size="54px" /></button>
              <p class="hst">{pageOk ? host : "helium"}</p>
              <dl><dt>{t("Заблокировано на странице", "Blocked on this page")}</dt><dd>{hits.length}</dd><dt>{t("Заблокировано с установки", "Blocked since install")}</dt><dd>{total}</dd></dl>
              {#if hits.length}<ul>{#each hits as [d, n] (d)}<li><span>{d}</span><small>{n}</small></li>{/each}</ul>{/if}
            </div>
          {/if}
        </div>
        <button class="tbx" class:on={!!split} onclick={toggleSplit} aria-label={t("Разделить экран", "Split view")} aria-pressed={!!split} title={t("Разделить экран", "Split view")}><Icon name="square-half" size="17px" /></button>
      {/snippet}
      {#snippet left()}{#if layout === "vertical" && !cb}<CrVTabs {cr} newTop />{/if}{/snippet}
      {#snippet right()}{#if split}{#key split}<CrPane {cr} url={split} width={sw} onwidth={(v) => (sw = v)} onclose={() => (split = null)} onswap={(u) => sim.go(u)} />{/key}{/if}{/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .he { position: relative; width: 100%; height: 100%;
    --cr-frame: #e9e9ec; --cr-frame-ink: #2a2a2e; --cr-tool: #f7f7f8; --cr-ink: #1d1d20; --cr-icon: #55555c; --cr-muted: #7a7a82; --cr-omni: #e9e9ec; --cr-omni-hover: #e2e2e6; --cr-omni-focus: #fff; --cr-accent: #2f6fe0; --cr-on-accent: #fff; --cr-sep: #c6c6cc; --cr-sep-soft: #dedee2; --cr-hover: rgba(0, 0, 0, .06); --cr-hover-strong: rgba(0, 0, 0, .11);
    --cr-tab-hover: rgba(0, 0, 0, .05); --cr-tab-on: #e3e3e7; --cr-menu-bg: #fbfbfc; --cr-menu-ink: #1d1d20; --cr-menu-hi: rgba(0, 0, 0, .06); --cr-menu-sep: #e6e6ea; --cr-menu-muted: #86868e; --cr-menu-radius: 12px; --cr-menu-row: 30px; --cr-menu-shadow: 0 14px 40px rgba(0, 0, 0, .25), 0 0 0 .5px rgba(0, 0, 0, .16); --cr-chip: rgba(0, 0, 0, .06);
    --ip-bg: #f7f7f8; --ip-card: #fff; --ip-ink: #1d1d20; --ip-muted: #7a7a82; --ip-line: #e6e6ea; --ip-field: #e9e9ec; --ip-accent: #2f6fe0; --ip-nav-hi: #dfe9fb; --ip-nav-ink: #143a80; --ip-shadow: 0 0 0 1px #e6e6ea;
    --strip-h: 38px; --tab-h: 32px; --tool-h: 38px; --omni-h: 28px; --omni-r: 8px; --omni-r-open: 8px 8px 0 0; --omni-font: 13px/1 var(--cr-font); --pill-r: 8px; --pill-gap: 2px; --pill-shadow: none; --tab-w: 180px; --vt-w: 220px; --vt-bg: var(--cr-tool); --vt-on: #e3e3e7; --vt-shadow: none; --vt-h: 32px; }
  .he.dark { --cr-frame: #161618; --cr-frame-ink: #e6e6e9; --cr-tool: #242427; --cr-ink: #e6e6e9; --cr-icon: #b4b4bb; --cr-muted: #8f8f98; --cr-omni: #1b1b1d; --cr-omni-hover: #202023; --cr-omni-focus: #161618; --cr-accent: #8ab4f8; --cr-on-accent: #0e2348; --cr-sep: #45454b; --cr-sep-soft: #35353a; --cr-hover: rgba(255, 255, 255, .08); --cr-hover-strong: rgba(255, 255, 255, .15);
    --cr-tab-hover: rgba(255, 255, 255, .06); --cr-tab-on: #3a3a3f; --cr-menu-bg: #2a2a2e; --cr-menu-ink: #e6e6e9; --cr-menu-hi: rgba(255, 255, 255, .08); --cr-menu-sep: #3c3c42; --cr-menu-muted: #8f8f98; --cr-menu-shadow: 0 14px 40px rgba(0, 0, 0, .6), 0 0 0 .5px rgba(255, 255, 255, .16); --cr-chip: rgba(255, 255, 255, .08); --cr-status-bg: #242427; --cr-status-ink: #e6e6e9;
    --ip-bg: #1b1b1d; --ip-card: #242427; --ip-ink: #e6e6e9; --ip-muted: #8f8f98; --ip-line: #35353a; --ip-field: #2c2c30; --ip-accent: #8ab4f8; --ip-on-accent: #0e2348; --ip-nav-hi: #2b3a55; --ip-nav-ink: #d3e3fd; --ip-shadow: 0 0 0 1px #35353a; --ip-hover: rgba(255, 255, 255, .05); --ip-tg-off: transparent; --ip-tg-ring: #86868e; --vt-on: #3a3a3f; --cr-page-bg: #1b1b1d; --cr-note-bg: #e6e6e9; --cr-note-ink: #1b1b1d; }
  .l-compact :global(.shape-pill .list) { padding-left: 2px; } .he :global(.tb) { width: 30px; height: 30px; border-radius: 8px; } .he :global(.lights) { padding: 0 8px 0 13px; } .he :global(.oi) { width: 24px; height: 24px; border-radius: 6px; }
  .l-vertical :global(.one > .omni) { --omni-w: 2000px; --omni-w-focus: 2000px; } .l-vertical :global(.vt) { border-right: 1px solid var(--cr-sep-soft); }
  .l-vertical :global(.one), .l-compact :global(.one) { border-bottom: 1px solid var(--cr-sep-soft); }
  .l-classic { --strip-h: 36px; --tab-h: 30px; --tool-h: 38px; }
  /* frameless: the row waits above the edge and slides in */
  .l-frameless :global(.crw:not(.full) > .one) { position: absolute; z-index: 70; left: 0; right: 0; top: 0; transform: translateY(calc(-100% + 6px)); transition: transform .2s cubic-bezier(.2, .8, .3, 1); box-shadow: 0 8px 24px rgba(0, 0, 0, .25); }
  .l-frameless :global(.crw > .one:hover), .l-frameless :global(.crw > .one:focus-within), .l-frameless :global(.crw > .one:has([data-popkeep] .crm, .upop, .pop)) { transform: none; }
  .l-frameless :global(.crw:not(.full) > .one)::after { content: ""; position: absolute; left: 50%; bottom: 1px; width: 60px; height: 4px; margin-left: -30px; border-radius: 2px; background: var(--cr-sep); } .l-frameless :global(.crw > .one:hover)::after { opacity: 0; }
  .pw { position: relative; display: flex; }
  .tbx, .ubo { display: flex; align-items: center; justify-content: center; gap: 4px; min-width: 30px; height: 30px; padding: 0 6px; border: 0; border-radius: 8px; background: transparent; color: var(--cr-icon); cursor: default; flex: none; } .tbx:hover, .ubo:hover { background: var(--cr-hover); } .tbx.on { color: var(--cr-accent); }
  .ubo { color: #b3261e; } .dark .ubo { color: #ff8a80; } .ubo.offu { color: var(--cr-muted); } .ubo b { font: 600 11px/1 var(--cr-font); }
  .upop { position: absolute; z-index: 66; right: 0; top: calc(100% + 6px); width: 270px; padding-bottom: 12px; border-radius: 12px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: var(--cr-menu-shadow); font: 13px/1.35 var(--cr-font); text-align: center; overflow: hidden; }
  .upop header { padding: 10px; border-bottom: 1px solid var(--cr-menu-sep); } .pwr { margin: 16px auto 6px; padding: 8px; border: 0; background: transparent; color: #2f6fe0; display: block; cursor: default; } .dark .pwr { color: #8ab4f8; } .pwr.offu { color: var(--cr-sep); } .pwr:disabled { opacity: .5; }
  .hst { margin: 0 0 10px; font-weight: 600; } .upop dl { display: grid; grid-template-columns: 1fr auto; gap: 6px 10px; margin: 0; padding: 10px 16px; border-top: 1px solid var(--cr-menu-sep); text-align: left; } .upop dd { margin: 0; font-weight: 600; } .upop ul { margin: 0; padding: 4px 16px; list-style: none; border-top: 1px solid var(--cr-menu-sep); max-height: 150px; overflow: auto; } .upop li { display: flex; justify-content: space-between; gap: 8px; padding: 4px 0; } .upop small { color: var(--cr-muted); }
  .hn { position: absolute; inset: 0; overflow: auto; display: flex; flex-direction: column; align-items: center; padding: 26vh 20px 40px; box-sizing: border-box; background: var(--ip-bg); color: var(--cr-ink); font: 14px/1.4 var(--cr-font); }
  .hn form { width: min(560px, 100%); height: 50px; display: flex; align-items: center; gap: 12px; padding: 0 18px; box-sizing: border-box; border-radius: 14px; background: var(--ip-card); color: var(--cr-muted); box-shadow: 0 0 0 1px var(--cr-sep-soft), 0 6px 20px rgba(0, 0, 0, .06); flex: none; } .hn form:focus-within { box-shadow: 0 0 0 2px var(--cr-accent); }
  .hn input:not([type]) { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--cr-ink); font: inherit; font-size: 16px; }
  .bangs { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; margin-top: 16px; } .bangs button { display: flex; gap: 7px; min-height: 30px; align-items: center; padding: 0 12px; border: 0; border-radius: 8px; background: transparent; color: var(--cr-muted); font: 13px/1 var(--cr-font); cursor: default; } .bangs button:hover { background: var(--cr-hover); color: var(--cr-ink); } .bangs b { color: var(--cr-accent); font-weight: 600; }
  @media (pointer: coarse) { .bangs button { min-height: 40px; } .fb button { min-height: 42px; } }
  .net { margin: auto 0 0; padding-top: 30px; color: var(--cr-muted); font-size: 12px; }
  .first { position: absolute; z-index: 5; left: 50%; top: 50%; transform: translate(-50%, -50%); width: min(440px, calc(100% - 28px)); max-height: calc(100% - 24px); overflow: auto; padding: 24px 24px 18px; box-sizing: border-box; border-radius: 18px; background: var(--cr-menu-bg); box-shadow: 0 30px 90px rgba(0, 0, 0, .4), 0 0 0 1px var(--cr-sep-soft); }
  .lg :global(.mk) { --s: 44px; box-shadow: none; } .first h2 { margin: 12px 0 4px; font: 600 20px/1.2 var(--cr-font); } .first p { margin: 0 0 12px; color: var(--cr-muted); }
  .sv { display: flex; align-items: center; gap: 14px; min-height: 50px; padding: 7px 0; border-top: 1px solid var(--ip-line); } .sv span { flex: 1; display: grid; gap: 1px; } .sv b { font-weight: 500; } .sv small { color: var(--cr-muted); font-size: 12px; }
  .sv input { appearance: none; -webkit-appearance: none; flex: none; width: 36px; height: 22px; margin: 0; border-radius: 11px; background: var(--cr-sep); position: relative; transition: background .15s; } .sv input::after { content: ""; position: absolute; left: 2px; top: 2px; width: 18px; height: 18px; border-radius: 50%; background: #fff; transition: left .15s; } .sv input:checked { background: var(--cr-accent); } .sv input:checked::after { left: 16px; }
  .fb { display: flex; justify-content: flex-end; gap: 8px; margin-top: 14px; flex-wrap: wrap; } .fb button { min-height: 34px; padding: 0 16px; border: 0; border-radius: 9px; background: var(--cr-hover); color: inherit; font: 500 13px/1 var(--cr-font); cursor: default; } .fb .pri { background: var(--cr-accent); color: var(--cr-on-accent); }
  section { margin: 0 0 22px; } .h2 { margin: 14px 0 10px; font: 400 16px/1.3 var(--cr-font); } .hc { padding: 0 20px; border-radius: 12px; background: var(--ip-card); box-shadow: var(--ip-shadow); } .hc .sv:first-child { border-top: 0; }
  .lays { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 12px; } .lays button { display: grid; gap: 3px; padding: 10px; border: 0; border-radius: 12px; background: var(--ip-card); color: inherit; font: inherit; text-align: left; box-shadow: var(--ip-shadow); cursor: default; } .lays .on { box-shadow: 0 0 0 2px var(--cr-accent); } .lays b { font-weight: 500; } .lays small { color: var(--ip-muted); }
  .pv { position: relative; display: block; height: 64px; margin-bottom: 6px; border-radius: 7px; overflow: hidden; background: var(--ip-field); } .pv i { position: absolute; border-radius: 2px; background: var(--cr-sep); } .pv.classic i:nth-child(1) { left: 6px; top: 5px; width: 36px; height: 7px; } .pv.classic i:nth-child(2) { left: 46px; top: 5px; width: 26px; height: 7px; opacity: .5; } .pv.classic i:nth-child(3) { left: 6px; right: 6px; top: 16px; height: 6px; }
  .pv.compact i:nth-child(1) { left: 6px; top: 6px; width: 34px; height: 7px; background: var(--cr-accent); } .pv.compact i:nth-child(2) { left: 44px; top: 6px; width: 26px; height: 7px; } .pv.compact i:nth-child(3) { left: 74px; top: 6px; width: 22px; height: 7px; opacity: .5; } .pv.vertical i:nth-child(1) { left: 6px; top: 6px; width: 26px; height: 7px; } .pv.vertical i:nth-child(2) { left: 6px; top: 17px; width: 26px; height: 7px; opacity: .6; } .pv.vertical i:nth-child(3) { left: 38px; right: 6px; top: 6px; bottom: 6px; opacity: .4; } .pv.frameless i:nth-child(1) { left: 50%; width: 26px; margin-left: -13px; top: 3px; height: 3px; } .pv.frameless i:nth-child(n + 2) { display: none; }
  .pub { position: relative; width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; display: grid; place-items: center; background: transparent; color: #b3261e; flex: none; } .dark .pub { color: #ff8a80; } .pub.offu, .pub:disabled { color: var(--cr-muted); } .pub b { position: absolute; right: 4px; bottom: 5px; min-width: 14px; padding: 2px 3px; border-radius: 7px; background: #5f6368; color: #fff; font: 700 9px/1 var(--cr-font); box-sizing: border-box; }
</style>
