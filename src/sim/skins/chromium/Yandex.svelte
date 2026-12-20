<!--
  Yandex Browser on Windows 11: pill tabs with the menu beside the window buttons, the smart line
  with the page title, Protect, page translation, reader, short retelling, the services rail with
  notes, vertical tabs, the Tableau with its backgrounds and feed, and Alice, who answers from the
  open page and the .ice index. The interface is Russian unless switched in the settings.
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import { Cr, FONT_WIN, SITES, type Fork, type CrItem } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import { trackersFor } from "../webkit/wk.svelte";
  import DxReader from "../distinct/DxReader.svelte";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrAsk from "./CrAsk.svelte";
  import { baseSkill } from "./askskills";
  import CrVTabs from "./CrVTabs.svelte";
  import CrNotes from "./CrNotes.svelte";
  import CrSide from "./CrSide.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import YaTableau from "./YaTableau.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  const cfg: Fork = {
    scheme: "browser",
    get product() { return cr.t("Яндекс Браузер", "Yandex Browser"); },
    get short() { return cr.t("Яндекс", "Yandex Browser"); },
    ruUi: true, translate: true, pages: BASE_PAGES, lastTabCloses: false,
    shortcuts: SITES.map((x, i) => ({ title: ["Льдина", "Энциклопедия", "Ведомости", "Тест", "Пингвин", "Проект W3"][i], url: x.url })),
  };
  // svelte-ignore state_referenced_locally
  const cr: Cr = new Cr(sim, cfg);
  const t = (ru: string, en: string) => cr.t(ru, en);

  let alice = $state(false);
  let queue = $state<{ id: number; q: string; op?: "summary" } | null>(null);
  let reader = $state(false);
  let last = "";
  $effect(() => { if (sim.url !== last) { last = sim.url; reader = false; } });
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const vt = $derived(cr.set.x.vtabs === true);
  const rail = $derived(cr.set.x.rail !== false);
  const protect = $derived(cr.set.x.protect !== false);
  const track = $derived(pageOk && protect ? trackersFor(sim.url) : []);

  function ask(q: string, op?: "summary") {
    alice = true;
    if (q.trim()) queue = { id: Date.now(), q: q.trim(), op };
  }
  // Alice's own skills; everything else goes to the page and the index.
  const skill = (q: string) => baseSkill(cr, q);

  function menu(): CrItem[] {
    const base = cr.appMenu({
      extra: [
        { sep: true },
        { label: t("Спросить Алису", "Ask Alice"), icon: "sparkle", act: () => (alice = true) },
        { label: t("Режим чтения", "Reader mode"), icon: "book-open-text", checked: reader, disabled: !pageOk, act: () => (reader = !reader) },
        { label: t("Вертикальные вкладки", "Vertical tabs"), icon: "sidebar-simple", checked: vt, act: () => cr.saveX("vtabs", !vt) },
        { label: t("Панель сервисов", "Services panel"), icon: "squares-four", checked: rail, act: () => cr.saveX("rail", !rail) },
      ],
      help: [
        { label: t("О браузере", "About Yandex Browser"), act: () => cr.open("help") },
        { label: t("Статья в энциклопедии", "Encyclopedia article"), act: () => sim.go("wiki.ice/yandex") },
        { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() },
      ],
    });
    return base;
  }
  const keys = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === "y") { alice = !alice; return true; }
    return false;
  };
  const RAIL = $derived<[string, string, string, () => void, boolean][]>([
    ["bookmarks", "bookmark-simple", t("Закладки", "Bookmarks"), () => (cr.panel = cr.panel === "bookmarks" ? null : "bookmarks"), cr.panel === "bookmarks"],
    ["history", "clock-counter-clockwise", t("История", "History"), () => (cr.panel = cr.panel === "history" ? null : "history"), cr.panel === "history"],
    ["reading", "book-open", t("Список для чтения", "Reading list"), () => (cr.panel = cr.panel === "reading" ? null : "reading"), cr.panel === "reading"],
    ["notes", "note", t("Заметки", "Notes"), () => (cr.panel = cr.panel === "notes" ? null : "notes"), cr.panel === "notes"],
  ]);
</script>

{#snippet orb()}<i class="orb"></i>{/snippet}

{#snippet alicePane()}
  <CrAsk {cr} name={t("Алиса", "Alice")} class="alice" glyph={orb} {queue} {skill} onclose={() => (alice = false)}
    greeting={t("Привет! Я Алиса. Перескажу страницу, отвечу по энциклопедии, посчитаю и открою нужный сайт.", "Hi, I'm Alice. I can retell this page, answer from the encyclopedia, do sums and open sites.")}
    placeholder={t("Спросите Алису", "Ask Alice")}
    chips={[{ label: t("Перескажи страницу", "Retell this page"), icon: "list-bullets", op: "summary" }, { label: t("Погода", "Weather"), icon: "cloud" }, { label: t("Подбрось монетку", "Flip a coin"), icon: "coins" }, { label: t("Посоветуй браузер", "Recommend a browser"), icon: "shuffle", q: t("Посоветуй случайный браузер", "Recommend a random browser") }]} />
{/snippet}

{#snippet view()}{#if reader}<DxReader {sim} name={t("Режим чтения", "Reader mode")} onexit={() => (reader = false)} />{:else}<Viewport {sim} />{/if}{/snippet}

{#snippet protectSettings(q: string)}
  {#if !q || "protect защита трекеры trackers".includes(q.toLowerCase())}
    <section id="crs-protect">
      <h2 class="ph2">Protect</h2>
      <div class="pcard">
        <label><span><b>{t("Защита от слежки", "Tracking protection")}</b><small>{protect ? t("Счётчики и рекламные сети заблокированы", "Counters and ad networks are blocked") : t("Выключена: сайты видят ваш путь по сети", "Off: sites can follow you around the network")}</small></span><input type="checkbox" checked={protect} onchange={() => cr.saveX("protect", !protect)} /></label>
        <label><span><b>{t("Вертикальные вкладки", "Vertical tabs")}</b><small>{t("Список вкладок слева от страницы", "The tab list on the left of the page")}</small></span><input type="checkbox" checked={vt} onchange={() => cr.saveX("vtabs", !vt)} /></label>
        <label><span><b>{t("Панель сервисов", "Services panel")}</b><small>{t("Закладки, история и заметки у левого края", "Bookmarks, history and notes on the left edge")}</small></span><input type="checkbox" checked={rail} onchange={() => cr.saveX("rail", !rail)} /></label>
      </div>
    </section>
  {/if}
{/snippet}

<div class="yx" class:dark={cr.dark} class:vt={vt && !compact} style:--cr-font={`"CR Noto", ${FONT_WIN}`}>
  {#if compact}
    <CrPhone {cr} bottom {keys} {view} placeholder={t("Запрос или адрес", "Search or address")} settingsExtra={protectSettings} settingsNav={[{ id: "protect", icon: "shield-check", label: "Protect" }]}>
      {#snippet ntp()}<YaTableau {cr} onask={ask} phone />{/snippet}
      {#snippet barExtra()}<button class="pal" onclick={() => (alice = !alice)} aria-label={t("Алиса", "Alice")}><i class="orb"></i></button>{/snippet}
      {#snippet over()}{#if alice}<div class="full">{@render alicePane()}</div>{/if}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="win11" shape="pill" {menu} menuAt="top" menuIcon="list" menuLabel={t("Меню", "Menu")} omniTitle noTabs={vt} barOnNtp={false} avatar={true} {keys} {view} sideCustomize={false} translator={t("Яндекс Переводчик", "Yandex Translate")}
      placeholder={t("Введите запрос или адрес", "Enter a query or address")} settingsExtra={protectSettings} settingsNav={[{ id: "protect", icon: "shield-check", label: "Protect" }]} os="Windows 11"
      ctxExtra={() => [{ label: t("Спросить Алису о странице", "Ask Alice about this page"), icon: "sparkle", disabled: !pageOk, act: () => ask(t("Перескажи страницу", "Retell this page"), "summary") }]}>
      {#snippet ntp()}<YaTableau {cr} onask={ask} />{/snippet}
      {#snippet topBar()}<span class="vtt">{cr.tabTitle(sim.tab)}</span>{/snippet}
      {#snippet omniLead()}
        <div class="pw">
          <button class="prot" class:off={!protect} data-popkeep onclick={() => cr.toggle("protect")} aria-label="Protect" title="Protect"><Icon name={protect ? "shield-check" : "shield-slash"} size="18px" />{#if track.length}<b>{track.length}</b>{/if}</button>
          {#if cr.pop === "protect"}
            <div class="ppop" data-popkeep role="dialog" aria-label="Protect">
              <header><Icon name={protect ? "shield-check" : "shield-slash"} size="26px" /><span><b>{pageOk ? sim.url.split("/")[0] : cfg.product}</b><small>{protect ? t("Соединение защищено", "Connection is secure") : t("Защита от слежки выключена", "Tracking protection is off")}</small></span></header>
              <label class="sw"><span>{t("Защита от слежки", "Tracking protection")}</span><input type="checkbox" checked={protect} onchange={() => cr.saveX("protect", !protect)} /></label>
              {#if protect}
                <p>{track.length ? t(`Заблокировано на странице: ${track.length}`, `Blocked on this page: ${track.length}`) : t("На этой странице трекеров нет.", "No trackers on this page.")}</p>
                {#if track.length}<ul>{#each track as [d, n] (d)}<li><b>{n}</b><small>{d}</small></li>{/each}</ul>{/if}
              {/if}
              <button class="prow" onclick={() => cr.open("settings")}><Icon name="gear-six" size="18px" />{t("Настройки защиты", "Protection settings")}</button>
              <button class="prow" onclick={() => { cr.close(); cr.clearing = true; }}><Icon name="fingerprint" size="18px" />{t("Файлы cookie и данные сайтов", "Cookies and site data")}</button>
            </div>
          {/if}
        </div>
      {/snippet}
      {#snippet omniTail()}
        {#if pageOk}
          <button class="yi" class:on={reader} onclick={() => (reader = !reader)} aria-label={t("Режим чтения", "Reader mode")} title={t("Режим чтения", "Reader mode")}><Icon name="book-open-text" size="17px" /></button>
          <button class="yi" onclick={() => ask(t("Перескажи страницу", "Retell this page"), "summary")} aria-label={t("Краткий пересказ", "Short retelling")} title={t("Краткий пересказ", "Short retelling")}><Icon name="list-bullets" size="17px" /></button>
        {/if}
      {/snippet}
      {#snippet toolTail()}
        <button class="alb" class:on={alice} onclick={() => (alice = !alice)} aria-pressed={alice} title={t("Алиса (Ctrl+Shift+Y)", "Alice (Ctrl+Shift+Y)")}><i class="orb"></i>{t("Алиса", "Alice")}</button>
      {/snippet}
      {#snippet left()}
        {#if rail}
          <nav class="rail" aria-label={t("Панель сервисов", "Services panel")}>
            <button class="ra" onclick={() => { if (sim.url !== "newtab") cr.newTab(); }} disabled={sim.url === "newtab"} aria-label={t("Табло", "Tableau")} title={t("Табло", "Tableau")}><Icon name="squares-four" size="20px" /></button>
            {#each RAIL as [id, icon, label, act, on] (id)}<button class="ra" class:on onclick={act} aria-label={label} title={label}><Icon name={icon} size="20px" /></button>{/each}
            <button class="ra" onclick={() => cr.open("downloads")} aria-label={t("Загрузки", "Downloads")} title={t("Загрузки", "Downloads")}><Icon name="download-simple" size="20px" /></button>
            <span class="sp"></span>
            <button class="ra" class:on={vt} onclick={() => cr.saveX("vtabs", !vt)} aria-label={t("Вертикальные вкладки", "Vertical tabs")} title={t("Вертикальные вкладки", "Vertical tabs")}><Icon name="sidebar-simple" size="20px" /></button>
            <button class="ra" onclick={() => cr.open("settings")} aria-label={t("Настройки", "Settings")} title={t("Настройки", "Settings")}><Icon name="gear-six" size="20px" /></button>
          </nav>
        {/if}
        {#if vt}<CrVTabs {cr} newTop />{/if}
      {/snippet}
      {#snippet sideOverride()}{#if cr.panel === "notes"}<CrNotes {cr} />{:else}<CrSide {cr} customize={false} />{/if}{/snippet}
      {#snippet right()}{#if alice}{@render alicePane()}{/if}{/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .yx { position: relative; width: 100%; height: 100%;
    --cr-frame: #e3e3ea; --cr-frame-ink: #26262e; --cr-tool: #f6f6f9; --cr-ink: #1f1f24; --cr-icon: #55555f; --cr-muted: #74747e; --cr-omni: #e9e9ef; --cr-omni-hover: #e2e2ea; --cr-omni-focus: #fff; --cr-accent: #5b3bff; --cr-on-accent: #fff;
    --cr-sep: #c9c9d2; --cr-sep-soft: #dedee6; --cr-hover: rgba(30, 30, 50, .07); --cr-hover-strong: rgba(30, 30, 50, .13); --cr-tab-hover: rgba(255, 255, 255, .55); --cr-tab-on: #fff; --cr-frame-hover: rgba(30, 30, 50, .09);
    --cr-menu-bg: #fff; --cr-menu-ink: #1f1f24; --cr-menu-hi: rgba(30, 30, 50, .06); --cr-menu-sep: #ececf1; --cr-menu-muted: #85858f; --cr-menu-radius: 18px; --cr-menu-row: 34px; --cr-status-bg: #fff; --cr-chip: rgba(30, 30, 50, .06);
    --cr-menu-shadow: 0 12px 44px rgba(20, 20, 50, .24), 0 0 0 1px rgba(20, 20, 50, .05); --ip-bg: #f3f3f7; --ip-card: #fff; --ip-ink: #1f1f24; --ip-muted: #74747e; --ip-line: #e8e8ee; --ip-field: #e6e6ed; --ip-accent: #5b3bff; --ip-nav-hi: #e4dfff; --ip-nav-ink: #2a1a7a; --ip-shadow: 0 1px 3px rgba(20, 20, 50, .08); --ntp-bg: #f3f3f7;
    --strip-h: 42px; --tab-h: 32px; --tool-h: 46px; --omni-h: 34px; --omni-r: 12px; --omni-r-open: 12px 12px 0 0; --pill-r: 11px; --pill-gap: 3px; --tab-w: 220px; --side-r: 18px; --vt-bg: var(--cr-frame); --vt-r: 11px; --vt-on: #fff; --vt-h: 38px; }
  .yx.dark { --cr-frame: #17171c; --cr-frame-ink: #e9e9ef; --cr-tool: #25252c; --cr-ink: #f0f0f5; --cr-icon: #c2c2cc; --cr-muted: #9a9aa6; --cr-omni: #33333c; --cr-omni-hover: #3a3a44; --cr-omni-focus: #1d1d23; --cr-accent: #a594ff; --cr-on-accent: #1b1040;
    --cr-sep: #45454f; --cr-sep-soft: #3a3a44; --cr-hover: rgba(255, 255, 255, .09); --cr-hover-strong: rgba(255, 255, 255, .16); --cr-tab-hover: rgba(255, 255, 255, .07); --cr-tab-on: #3a3a44; --cr-frame-hover: rgba(255, 255, 255, .1); --cr-cap-hover: rgba(255, 255, 255, .1);
    --cr-menu-bg: #2b2b33; --cr-menu-ink: #f0f0f5; --cr-menu-hi: rgba(255, 255, 255, .08); --cr-menu-sep: #3f3f4a; --cr-menu-muted: #9a9aa6; --cr-status-bg: #2b2b33; --cr-status-ink: #f0f0f5; --cr-chip: rgba(255, 255, 255, .08); --cr-menu-shadow: 0 12px 44px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, .06);
    --ip-bg: #1d1d23; --ip-card: #2b2b33; --ip-ink: #f0f0f5; --ip-muted: #9a9aa6; --ip-line: #3a3a44; --ip-field: #33333c; --ip-accent: #a594ff; --ip-on-accent: #1b1040; --ip-nav-hi: #3b3369; --ip-nav-ink: #e6e0ff; --ip-hover: rgba(255, 255, 255, .06); --ip-tg-off: transparent; --ip-tg-ring: #8d8d99; --ntp-bg: #1d1d23; --vt-on: #3a3a44; --cr-page-bg: #1d1d23; --cr-note-bg: #f0f0f5; --cr-note-ink: #1f1f24; }
  /* the toolbar, the rail and the page sit on one rounded sheet inside the frame */
  .yx :global(.crw:not(.full) .tool) { margin: 0 4px 0; border-radius: 16px 16px 0 0; }
  .yx :global(.crw:not(.full) .mid) { margin: 0 4px 4px; border-radius: 0 0 16px 16px; overflow: hidden; }
  .yx :global(.crw:not(.full) .bar) { margin: 0 4px; }
  .yx :global(.shape-pill .list) { padding-left: 10px; }
  .yx :global(.disp) { justify-content: center; }
  .yx :global(.disp b) { color: var(--cr-muted); } .yx :global(.disp .ttl) { opacity: 1; font-weight: 500; }
  .yx :global(.mid > .side) { order: -1; border-left: 0; border-right: 1px solid var(--cr-sep-soft); border-radius: 0; }
  .yx :global(.mid > .rail) { order: -3; } .yx :global(.mid > .vt) { order: -2; background: var(--cr-tool); border-right: 1px solid var(--cr-sep-soft); }
  .yx.vt { --vt-bg: var(--cr-tool); --vt-on: var(--cr-omni); --vt-shadow: none; --cr-tab-hover: var(--cr-hover); }
  .yx :global(.alice) { --ask-me: linear-gradient(135deg, #5b3bff, #a13dff); --ask-me-ink: #fff; --ask-link: var(--cr-accent); }
  .yx :global(.orb) { width: var(--g, 20px); height: var(--g, 20px); border-radius: 50%; flex: none; display: block; background: radial-gradient(circle at 32% 28%, #fff 0 8%, transparent 26%), linear-gradient(135deg, #5b3bff, #a13dff 55%, #ff6ad5); box-shadow: 0 2px 8px rgba(130, 60, 255, .4); }
  .pw { position: relative; display: flex; }
  .prot { display: flex; align-items: center; gap: 4px; height: 28px; min-width: 30px; padding: 0 7px; border: 0; border-radius: 9px; background: transparent; color: #17a34a; cursor: default; font: 600 12px/1 var(--cr-font); } .prot:hover { background: var(--cr-hover); } .prot.off { color: #d93025; } .dark .prot:not(.off) { color: #4ade80; }
  .yi { width: 28px; height: 28px; padding: 0; border: 0; border-radius: 9px; display: grid; place-items: center; background: transparent; color: var(--cr-icon); cursor: default; } .yi:hover { background: var(--cr-hover); } .yi.on { color: var(--cr-accent); background: var(--cr-hover); }
  .alb { display: flex; align-items: center; gap: 7px; height: 32px; margin: 0 4px; padding: 0 13px 0 7px; border: 0; border-radius: 12px; background: var(--cr-omni); color: var(--cr-ink); font: 500 13px/1 var(--cr-font); cursor: default; flex: none; } .alb:hover, .alb.on { background: color-mix(in srgb, #7b3fff 18%, var(--cr-tool)); }
  .rail { width: 48px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 6px 0 8px; background: var(--cr-tool); border-right: 1px solid var(--cr-sep-soft); } .sp { flex: 1; }
  .ra { width: 38px; height: 38px; padding: 0; border: 0; border-radius: 12px; display: grid; place-items: center; background: transparent; color: var(--cr-icon); cursor: default; } .ra:hover:not(:disabled) { background: var(--cr-hover); } .ra.on { background: color-mix(in srgb, var(--cr-accent) 18%, transparent); color: var(--cr-accent); } .ra:disabled { opacity: .4; }
  .vtt { padding: 0 16px; font: 13px/1 var(--cr-font); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ppop { position: absolute; z-index: 65; left: 0; top: calc(100% + 8px); width: 320px; padding: 14px 0 8px; border-radius: 18px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: var(--cr-menu-shadow); font: 13px/1.35 var(--cr-font); }
  .ppop header { display: flex; align-items: center; gap: 12px; padding: 0 18px 12px; color: #17a34a; } .ppop header span { display: grid; color: var(--cr-menu-ink); } .ppop header b { font-size: 15px; } .ppop small { color: var(--cr-muted); }
  .ppop p { margin: 6px 18px; } .ppop ul { margin: 4px 18px 10px; padding: 0; list-style: none; max-height: 140px; overflow: auto; } .ppop li { display: flex; justify-content: space-between; padding: 4px 0; border-top: 1px solid var(--cr-menu-sep); } .ppop li b { font-weight: 500; }
  .sw { display: flex; align-items: center; justify-content: space-between; padding: 10px 18px; background: var(--cr-menu-hi); font-weight: 500; }
  .prow { display: flex; align-items: center; gap: 12px; width: 100%; height: 38px; padding: 0 18px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; } .prow:hover { background: var(--cr-menu-hi); }
  .sw input, .pcard input { appearance: none; -webkit-appearance: none; flex: none; width: 38px; height: 22px; margin: 0; border-radius: 11px; background: var(--cr-sep); position: relative; transition: background .15s; } .sw input::after, .pcard input::after { content: ""; position: absolute; left: 3px; top: 3px; width: 16px; height: 16px; border-radius: 50%; background: #fff; transition: left .15s; } .sw input:checked, .pcard input:checked { background: #fc0; } .sw input:checked::after, .pcard input:checked::after { left: 19px; background: #1f1f24; }
  section { margin: 0 0 22px; } .ph2 { margin: 14px 0 10px; font: 400 16px/1.3 var(--cr-font); }
  .pcard { border-radius: 16px; background: var(--ip-card); box-shadow: var(--ip-shadow); } .pcard label { display: flex; align-items: center; gap: 16px; min-height: 56px; padding: 8px 20px; border-top: 1px solid var(--ip-line); } .pcard label:first-child { border-top: 0; } .pcard span { flex: 1; display: grid; gap: 2px; } .pcard b { font-weight: 500; font-size: 14px; } .pcard small { color: var(--ip-muted); font-size: 13px; }
  .pal { width: 44px; height: 44px; padding: 0; border: 0; border-radius: 50%; background: transparent; display: grid; place-items: center; --g: 26px; flex: none; }
  .full { position: absolute; inset: 0; z-index: 26; display: flex; --ask-w: 100%; }
</style>
