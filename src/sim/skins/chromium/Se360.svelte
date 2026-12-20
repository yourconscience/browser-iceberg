<!--
  360 Secure Browser on Windows 11: the busy Chinese portal browser. Two engines with automatic
  rules, a security shield that stops known bad addresses, window skins, the bottom bar with the
  doctor, the accelerator, mute and zoom, and a navigation page full of links.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import { Cr, FONT_WIN, type CrItem, type Fork } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import { Cores, IE_VERSIONS } from "./core.svelte";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrConvert from "./CrConvert.svelte";
  import CrCoreBar from "./CrCoreBar.svelte";
  import CrCoreRules from "./CrCoreRules.svelte";
  import Se360Nav from "./Se360Nav.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  const cfg: Fork = { scheme: "se", product: "360 Secure Browser", short: "360", translate: true, pages: [...BASE_PAGES, "tools"], own: { tools: { n: ["Инструменты для файлов", "File toolbox"], icon: "wrench" } }, init: { homeBtn: true, bar: true }, hosts: { "prize.ice": ["Вы выиграли льдину!!!", "You have won a floe!!!"], "free-fish.ice": ["Бесплатная рыба", "Free fish"] } };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  const core = new Cores(cr);
  $effect(() => { core.apply(); });
  const t = (ru: string, en: string) => cr.t(ru, en);
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  const ie = $derived(core.now === "ie");

  // ---------- skins ----------
  const SKINS: { id: string; n: [string, string]; l: string; d: string }[] = [
    { id: "mint", n: ["Мята", "Mint"], l: "linear-gradient(90deg,#c9ecd5,#e2f5e8 50%,#d6f0ea)", d: "linear-gradient(90deg,#12301f,#17241d 50%,#132a27)" },
    { id: "sky", n: ["Небо", "Sky"], l: "linear-gradient(90deg,#b9dcff,#dceeff 55%,#cfe3ff)", d: "linear-gradient(90deg,#10294a,#16212f 55%,#142544)" },
    { id: "peach", n: ["Персик", "Peach"], l: "linear-gradient(90deg,#ffd9c2,#ffeede 55%,#ffd8d8)", d: "linear-gradient(90deg,#44261a,#2a2019 55%,#3f1f24)" },
    { id: "lilac", n: ["Сирень", "Lilac"], l: "linear-gradient(90deg,#dcd0ff,#efe9ff 55%,#f5d9f5)", d: "linear-gradient(90deg,#2c2150,#221d30 55%,#3a2140)" },
    { id: "bamboo", n: ["Бамбук", "Bamboo"], l: "repeating-linear-gradient(90deg,#b8dca0 0 46px,#a9d18f 46px 50px),#b8dca0", d: "repeating-linear-gradient(90deg,#24381c 0 46px,#1c2d15 46px 50px),#24381c" },
    { id: "ice", n: ["Лёд", "Ice"], l: "radial-gradient(200px 60px at 12% 0,#fff,transparent),radial-gradient(260px 70px at 55% 100%,#fff,transparent),linear-gradient(90deg,#bfe6f2,#d9f2f8)", d: "radial-gradient(260px 70px at 30% 0,#27536a,transparent),linear-gradient(90deg,#12303f,#173d4d)" },
  ];
  const skin = $derived(SKINS.find((s) => s.id === cr.set.x.skin) ?? SKINS[0]);

  // ---------- the security shield ----------
  const BAD: Record<string, [string, string]> = { "prize.ice": ["Мошеннический сайт: «Вы выиграли льдину»", "A scam site: “You have won an ice floe”"], "free-fish.ice": ["Сайт раздаёт вредоносные файлы", "The site spreads harmful files"] };
  let allowed = $state<string[]>([]);
  const host = $derived(core.host());
  const listed = $derived(BAD[host] ?? null);
  const bad = $derived(listed && !allowed.includes(host) ? listed : null);
  let caught = $state(false);
  $effect(() => { void host; caught = false; });
  const stopped = $derived<number>(cr.set.x.stopped ?? 0);
  let seen = "";
  $effect(() => { const k = bad ? sim.url + sim.tab.i : ""; if (k && k !== seen) { seen = k; untrack(() => cr.saveX("stopped", stopped + 1)); } });
  let dl = -1;
  $effect(() => { const n = cr.downloads.length; if (dl >= 0 && n > dl) cr.flash(t("Файл проверен: угроз нет", "File scanned: no threats")); dl = n; });

  // ---------- the bottom bar ----------
  let doctor = $state<"off" | "run" | "done">("off");
  let step = $state(0);
  let timer: ReturnType<typeof setInterval> | undefined;
  $effect(() => () => clearInterval(timer));
  const idle = $derived(sim.tabs.filter((x, i) => i !== sim.ti && x.page).length);
  function boost() {
    let n = 0;
    sim.tabs.forEach((x, i) => { if (i !== sim.ti && x.page) { x.page = null; n++; } });
    cr.flash(n ? t(`Выгружено вкладок: ${n}. Они загрузятся, когда понадобятся`, `Tabs put to sleep: ${n}. They load again when you need them`) : t("Все фоновые вкладки уже спят", "All background tabs are asleep already"));
  }
  // A sleeping tab wakes up when it is opened.
  $effect(() => { const x = sim.tab; if (x && !x.page && !x.busy && x.h.length) untrack(() => sim.load()); });
  const muted = $derived(sim.tabs.length > 0 && sim.tabs.every((x) => x.muted));
  const CHECKS = $derived([
    { id: "def", n: t("Браузер по умолчанию", "Default browser"), bad: !cr.set.isDefault, v: cr.set.isDefault ? t("360 открывает все ссылки", "360 opens every link") : t("Ссылки открывает другой браузер", "Another browser opens your links"), fix: () => cr.save("isDefault", true) },
    { id: "tabs", n: t("Фоновые вкладки", "Background tabs"), bad: idle > 0, v: idle ? t(`Занимают память: ${idle}`, `Using memory: ${idle}`) : t("Лишних нет", "None to spare"), fix: boost },
    { id: "zoom", n: t("Масштаб страниц", "Page zoom"), bad: sim.zoom !== 1, v: `${Math.round(sim.zoom * 100)}%`, fix: () => sim.setZoom(1) },
    { id: "hist", n: t("Следы в истории", "History traces"), bad: sim.visits.length > 5, v: t(`Записей: ${sim.visits.length}`, `${sim.visits.length} entries`), fix: () => { sim.visits = []; sim.closed = []; } },
    { id: "core", n: t("Правила движков", "Engine rules"), bad: !core.auto, v: core.auto ? t(`Включены, сайтов: ${core.rules.length}`, `On, ${core.rules.length} sites`) : t("Автовыбор выключен", "Automatic choice is off"), fix: () => core.setAuto(true) },
  ]);
  const broken = $derived(CHECKS.filter((c) => c.bad));
  function examine() {
    doctor = "run"; step = 0; clearInterval(timer);
    timer = setInterval(() => { if (++step >= CHECKS.length) { clearInterval(timer); doctor = "done"; } }, 260);
  }

  const menu = (): CrItem[] => cr.appMenu({
    extra: [
      { sep: true },
      { label: t("Движок страницы", "Page engine"), icon: "lightning", disabled: !pageOk, items: pageOk ? coreItems() : undefined },
      { label: t("Темы окна", "Window skins"), icon: "palette", act: () => (cr.pop = "skins") },
      { label: t("Доктор браузера", "Browser doctor"), icon: "heart", act: examine },
      { label: t("Инструменты для файлов", "File toolbox"), icon: "wrench", act: () => cr.open("tools") },
    ],
  });
  const coreItems = (): CrItem[] => [
    { label: t("Быстрый режим (Blink)", "Speed mode (Blink)"), checked: !ie, act: () => core.use("blink") }, { label: t("Режим совместимости (IE)", "Compatibility mode (IE)"), checked: ie, act: () => core.use("ie") },
    { sep: true }, { kind: "head", label: t("Версия IE", "IE version") }, ...IE_VERSIONS.map((v) => ({ label: "IE " + v, checked: core.ie === v, act: () => { if (!ie) core.use("ie"); core.setIe(v); } })),
  ];
</script>

{#snippet ntp()}<Se360Nav {cr} {stopped} onbad={() => sim.go("prize.ice/")} />{/snippet}
{#snippet view()}
  <div class="vw">
    {#if bad}
      <div class="stop" role="alert"><Icon name="shield-warning" size="84px" /><h1>{t("Опасный сайт заблокирован", "Dangerous site blocked")}</h1><p><b>{host}</b></p><p>{cr.tt(bad)}</p>
        <div><button class="safe" onclick={() => (sim.canBack ? sim.back() : sim.go("newtab"))}>{t("Уйти с сайта", "Back to safety")}</button><button onclick={() => { allowed = [...allowed, host]; }}>{t("Всё равно открыть", "Open anyway")}</button></div></div>
    {:else if listed}
      <div class="scam"><div class="bn">{host === "prize.ice" ? t("ПОЗДРАВЛЯЕМ!!!", "CONGRATULATIONS!!!") : t("БЕСПЛАТНАЯ РЫБА", "FREE FISH")}</div><h1>{host === "prize.ice" ? t("Вы 1 000 000-й посетитель и выиграли ЛЬДИНУ", "You are visitor No. 1,000,000 and you have won an ICE FLOE") : t("Скачайте рыбу без регистрации", "Download fish, no sign-up")}</h1>
        {#if caught}<p class="ct" role="status"><Icon name="shield-check" size="26px" />{t("360 остановил отправку данных: призов здесь нет, а сайт собирает номера карт.", "360 stopped the form: there is no prize here, the site collects card numbers.")}</p>{:else}<button onclick={() => { caught = true; cr.saveX("stopped", stopped + 1); }}>{host === "prize.ice" ? t("ЗАБРАТЬ ПРИЗ", "CLAIM THE PRIZE") : t("СКАЧАТЬ РЫБУ", "DOWNLOAD THE FISH")}</button>{/if}
        <p><button class="lk" onclick={() => sim.go("newtab")}>{t("Уйти отсюда", "Leave this site")}</button></p></div>
    {:else}
      {#if ie}<CrCoreBar {cr} {core} />{/if}<div class="pg"><Viewport {sim} ua={ie ? "ie" : "modern"} /></div>
    {/if}
  </div>
{/snippet}
{#snippet skinPage(id: string)}{#if id === "tools"}<CrConvert {cr} />{/if}{/snippet}
{#snippet settings(query: string)}<CrCoreRules {cr} {core} {query} />{/snippet}
{#snippet examineBox()}
  {#if doctor !== "off"}
    <div class="scrim" role="dialog" aria-modal="true" aria-label={t("Доктор браузера", "Browser doctor")}><div class="doc">
      <header><i><Icon name="heart" size="22px" /></i><span><b>{t("Доктор браузера", "Browser doctor")}</b><small>{doctor === "run" ? t("Проверяю...", "Checking...") : broken.length ? t(`Можно улучшить: ${broken.length}`, `Could be better: ${broken.length}`) : t("Браузер здоров", "The browser is healthy")}</small></span><button onclick={() => (doctor = "off")} aria-label={t("Закрыть доктора", "Close doctor")}><Icon name="x" size="16px" /></button></header>
      <ul>{#each CHECKS as c, i (c.id)}<li class:wait={doctor === "run" && i >= step}><Icon name={doctor === "run" && i >= step ? "circle-notch" : c.bad ? "warning-circle" : "check-circle"} size="20px" /><span><b>{c.n}</b><small>{doctor === "run" && i >= step ? t("В очереди", "Queued") : c.v}</small></span>{#if doctor === "done" && c.bad}<button onclick={c.fix}>{t("Исправить", "Fix")}</button>{/if}</li>{/each}</ul>
      <footer><button onclick={examine} disabled={doctor === "run"}>{t("Проверить ещё раз", "Check again")}</button><button class="pri" disabled={doctor === "run" || !broken.length} onclick={() => { for (const c of broken) c.fix(); }}>{t("Исправить всё", "Fix everything")}</button></footer>
    </div></div>
  {/if}
{/snippet}

<div class="se" class:dark={cr.dark} style:--cr-font={FONT_WIN} style:--cr-frame={cr.dark ? skin.d : skin.l}>
  {#if compact}
    <CrPhone {cr} bottom {ntp} {view} {skinPage} skinPages={["tools"]} settingsExtra={settings} settingsNav={[{ id: "cores", icon: "lightning", label: t("Движки", "Engines") }]} placeholder={t("Поиск или адрес", "Search or address")}>
      {#snippet barExtra()}{#if pageOk && !listed}<button class="mc" onclick={() => core.use(ie ? "blink" : "ie")} aria-label={t("Переключить движок", "Switch engine")}>{#if ie}<b>e</b>{:else}<Icon name="lightning" size="20px" />{/if}</button>{/if}<button class="mc" onclick={examine} aria-label={t("Доктор браузера", "Browser doctor")}><Icon name="shield-check" size="22px" /></button>{/snippet}
      {#snippet over()}{@render examineBox()}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="win11" shape="flat" {menu} menuAt="top" menuIcon="list" {ntp} {view} {skinPage} skinPages={["tools"]} sideCustomize={false} settingsExtra={settings} settingsNav={[{ id: "cores", icon: "lightning", label: t("Движки", "Engines") }]} os="Windows 11" aboutNote={t("Ядра: Blink и Trident", "Cores: Blink and Trident")}
      placeholder={t("Введите адрес или запрос", "Type an address or a query")} ctxExtra={() => (pageOk ? [{ label: ie ? t("Открыть в быстром режиме", "Open in speed mode") : t("Открыть в режиме совместимости", "Open in compatibility mode"), icon: "lightning", act: () => core.use(ie ? "blink" : "ie") }, ...(ie ? [{ label: t("Версия IE", "IE version"), icon: "browser", items: IE_VERSIONS.map((v) => ({ label: "IE " + v, checked: core.ie === v, act: () => core.setIe(v) })) }] : [])] : [])}>
      {#snippet tabsLead()}<button class="logo" onclick={examine} aria-label={t("Доктор браузера", "Browser doctor")} title={t("Доктор браузера", "Browser doctor")}>{@html mark(b)}</button>{/snippet}
      {#snippet tabsTail()}
        <div class="pw"><button class="skb" data-popkeep onclick={() => cr.toggle("skins")} aria-label={t("Темы окна", "Window skins")} title={t("Темы окна", "Window skins")}><Icon name="palette" size="17px" /></button>
          {#if cr.pop === "skins"}<div class="skp" data-popkeep role="dialog" aria-label={t("Темы окна", "Window skins")}><b>{t("Темы окна", "Window skins")}</b><div>{#each SKINS as s (s.id)}<button class:on={skin.id === s.id} aria-pressed={skin.id === s.id} onclick={() => cr.saveX("skin", s.id)}><i style:background={cr.dark ? s.d : s.l}></i>{cr.tt(s.n)}</button>{/each}</div></div>{/if}</div>
      {/snippet}
      {#snippet omniLead()}
        <div class="pw"><button class="sec" class:badsite={!!listed} data-popkeep onclick={() => cr.toggle("sec")} aria-label={t("Проверка сайта", "Site check")}><Icon name={listed ? "shield-warning" : "shield-check"} size="17px" />{#if pageOk}<span>{listed ? t("Опасно", "Danger") : t("Проверен", "Checked")}</span>{/if}</button>
          {#if cr.pop === "sec"}<div class="secp" data-popkeep role="dialog" aria-label={t("Проверка сайта", "Site check")}><b>{pageOk ? host : "360"}</b><p>{listed ? cr.tt(listed) : t("Адреса нет в списке опасных. Загрузки проверяются.", "The address is not on the danger list. Downloads are scanned.")}</p><dl><dt>{t("Опасных сайтов остановлено", "Dangerous sites stopped")}</dt><dd>{stopped}</dd><dt>{t("Движок", "Engine")}</dt><dd>{ie ? "IE " + core.ie : "Blink"}</dd></dl><button onclick={() => { cr.close(); sim.go("prize.ice/"); }}><Icon name="warning" size="16px" />{t("Показать, как это работает", "See the shield at work")}</button></div>{/if}</div>
      {/snippet}
      {#snippet omniTail()}{#if pageOk && !listed}<div class="pw"><button class="cs" class:ie data-popkeep onclick={() => cr.toggle("core")} aria-label={t("Движок страницы", "Page engine")} title={ie ? t("Режим совместимости", "Compatibility mode") : t("Быстрый режим", "Speed mode")}>{#if ie}<b>e</b>{:else}<Icon name="lightning" size="16px" />{/if}<Icon name="caret-down" size="10px" /></button>
        {#if cr.pop === "core"}<div class="corep" data-popkeep role="menu">{#each coreItems() as it, i (i)}{#if it.sep}<hr />{:else if it.kind === "head"}<small>{it.label}</small>{:else}<button role="menuitemradio" aria-checked={it.checked} onclick={() => { cr.close(); it.act?.(); }}><i>{it.checked ? "✓" : ""}</i>{it.label}</button>{/if}{/each}</div>{/if}</div>{/if}{/snippet}
      {#snippet toolTail()}<button class="tbx" onclick={() => cr.open("tools")} aria-label={t("Инструменты для файлов", "File toolbox")} title={t("Инструменты для файлов", "File toolbox")}><Icon name="wrench" size="18px" /></button>{/snippet}
      {#snippet over()}{@render examineBox()}{/snippet}
      {#snippet footer()}
        {#if !cr.full}<div class="ft" role="toolbar" aria-label={t("Нижняя панель", "Bottom bar")}>
          <span class="sts">{sim.status || t("360 安全浏览器: готов", "360 安全浏览器: ready")}</span>
          <button onclick={examine}><Icon name="heart" size="14px" />{t("Доктор", "Doctor")}</button>
          <button onclick={boost}><Icon name="rocket" size="14px" />{t("Ускорить", "Boost")}{#if idle}<b>{idle}</b>{/if}</button>
          <button onclick={() => cr.open("downloads")}><Icon name="download-simple" size="14px" />{t("Загрузки", "Downloads")}</button>
          <button aria-pressed={muted} onclick={() => { const m = !muted; sim.tabs.forEach((x) => (x.muted = m)); }}><Icon name={muted ? "speaker-slash" : "speaker-high"} size="14px" />{muted ? t("Без звука", "Muted") : t("Звук", "Sound")}</button>
          <span class="zm"><button onclick={() => sim.zoomOut()} disabled={sim.zoom <= 0.3} aria-label={t("Мельче", "Zoom out")}><Icon name="minus" size="12px" /></button><button onclick={() => { if (sim.zoom !== 1) sim.setZoom(1); else cr.flash(t("Уже 100%", "Already at 100%")); }} aria-label={t("Обычный масштаб", "Reset zoom")}>{Math.round(sim.zoom * 100)}%</button><button onclick={() => sim.zoomIn()} disabled={sim.zoom >= 3} aria-label={t("Крупнее", "Zoom in")}><Icon name="plus" size="12px" /></button></span>
        </div>{/if}
      {/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .se { position: relative; width: 100%; height: 100%;
    --cr-frame-ink: #23382b; --cr-tool: #fbfdfb; --cr-ink: #222; --cr-icon: #56635b; --cr-muted: #7d8a82; --cr-omni: #fff; --cr-omni-hover: #fff; --cr-omni-focus: #fff; --cr-accent: #18b04c; --cr-on-accent: #fff; --cr-sep: #bccfc2; --cr-sep-soft: #dfe9e2; --cr-hover: rgba(24, 120, 60, .09); --cr-hover-strong: rgba(24, 120, 60, .17); --cr-tab-off: rgba(255, 255, 255, .34); --cr-tab-hover: rgba(255, 255, 255, .62); --cr-frame-hover: rgba(20, 90, 45, .12);
    --cr-menu-bg: #fff; --cr-menu-ink: #222; --cr-menu-hi: #e8f7ed; --cr-menu-sep: #e9efeb; --cr-menu-muted: #8a968f; --cr-menu-radius: 6px; --cr-menu-row: 30px; --cr-menu-shadow: 0 8px 28px rgba(10, 60, 30, .24), 0 0 0 1px rgba(10, 60, 30, .1); --cr-chip: rgba(24, 120, 60, .08);
    --ip-bg: #f5f9f6; --ip-card: #fff; --ip-ink: #222; --ip-muted: #7d8a82; --ip-line: #e9efeb; --ip-field: #e8f0ea; --ip-accent: #14a344; --ip-nav-hi: #d8f3e1; --ip-nav-ink: #0b6b2b; --ip-shadow: 0 0 0 1px #e1eae4; --strip-h: 38px; --tab-h: 32px; --tool-h: 42px; --bar-h: 30px; --omni-h: 30px; --omni-r: 6px; --omni-r-open: 6px 6px 0 0; --omni-font: 13px/1 var(--cr-font); --tab-w: 190px; --omni-ring: 0 0 0 1.5px #18b04c; }
  .se.dark { --cr-frame-ink: #dcebe1; --cr-tool: #242a26; --cr-ink: #e6ede8; --cr-icon: #b4c1b8; --cr-muted: #8c9a91; --cr-omni: #191e1b; --cr-omni-hover: #1c221e; --cr-omni-focus: #151917; --cr-accent: #37d06c; --cr-on-accent: #06230f; --cr-sep: #43504a; --cr-sep-soft: #35403a; --cr-hover: rgba(255, 255, 255, .08); --cr-hover-strong: rgba(255, 255, 255, .15); --cr-tab-off: rgba(255, 255, 255, .06); --cr-tab-hover: rgba(255, 255, 255, .12); --cr-frame-hover: rgba(255, 255, 255, .1); --cr-cap-hover: rgba(255, 255, 255, .1);
    --cr-menu-bg: #2a312c; --cr-menu-ink: #e6ede8; --cr-menu-hi: rgba(55, 208, 108, .16); --cr-menu-sep: #3a453e; --cr-menu-muted: #8c9a91; --cr-menu-shadow: 0 8px 28px rgba(0, 0, 0, .6), 0 0 0 1px rgba(255, 255, 255, .07); --cr-chip: rgba(255, 255, 255, .08); --ip-bg: #1a1f1c; --ip-card: #242a26; --ip-ink: #e6ede8; --ip-muted: #8c9a91; --ip-line: #35403a; --ip-field: #2b332e; --ip-accent: #37d06c; --ip-on-accent: #06230f; --ip-nav-hi: #1d4a2d; --ip-nav-ink: #c9f5d8; --ip-hover: rgba(255, 255, 255, .06); --ip-shadow: 0 0 0 1px #35403a; --ip-tg-off: transparent; --ip-tg-ring: #8c9a91; --cr-page-bg: #1a1f1c; --cr-note-bg: #e6ede8; --cr-note-ink: #1a1f1c; }
  .se :global(.omni:not(.focus)) { box-shadow: inset 0 0 0 1px var(--cr-sep); } .se :global(.tb) { border-radius: 6px; width: 32px; height: 32px; } .se :global(.bar .bm) { border-radius: 4px; height: 24px; } .se :global(.st) { display: none; }
  .logo { align-self: center; margin: 0 4px 0 10px; padding: 2px; border: 0; border-radius: 50%; background: transparent; cursor: default; } .logo :global(.mk) { --s: 28px; box-shadow: 0 1px 4px rgba(0, 60, 20, .35); } .logo:hover { background: var(--cr-frame-hover); }
  .pw { position: relative; display: flex; align-self: center; }
  .skb, .tbx { width: 32px; height: 28px; padding: 0; border: 0; border-radius: 6px; display: grid; place-items: center; background: transparent; color: var(--cr-frame-ink); cursor: default; } .tbx { color: var(--cr-icon); height: 32px; } .skb:hover { background: var(--cr-frame-hover); } .tbx:hover { background: var(--cr-hover); }
  .skp, .secp, .corep { position: absolute; z-index: 66; top: calc(100% + 6px); border-radius: 8px; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: var(--cr-menu-shadow); font: 13px/1.4 var(--cr-font); }
  .skp { right: 0; width: 320px; padding: 14px; } .skp div { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-top: 10px; } .skp button { display: grid; gap: 4px; padding: 0; border: 0; background: none; color: inherit; font: inherit; font-size: 12px; cursor: default; } .skp i { height: 46px; border-radius: 6px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .12); } .skp .on i { box-shadow: 0 0 0 2px var(--cr-accent); }
  .sec { display: flex; align-items: center; gap: 4px; height: 24px; padding: 0 7px; border: 0; border-radius: 4px; background: color-mix(in srgb, #18b04c 13%, transparent); color: #0f9a3e; font: 12px/1 var(--cr-font); cursor: default; } .dark .sec { color: #5fe08d; } .sec.badsite { background: #fde3e1; color: #c5221f; }
  .secp { left: 0; width: 290px; padding: 14px 16px; } .secp p { margin: 4px 0 10px; color: var(--cr-muted); } .secp dl { display: grid; grid-template-columns: 1fr auto; gap: 4px; margin: 0 0 10px; } .secp dd { margin: 0; font-weight: 600; } .secp button { display: flex; align-items: center; gap: 8px; width: 100%; height: 32px; padding: 0 10px; border: 0; border-radius: 6px; background: var(--cr-menu-hi); color: inherit; font: inherit; cursor: default; }
  .cs { display: flex; align-items: center; gap: 2px; height: 24px; padding: 0 5px; border: 0; border-radius: 4px; background: transparent; color: #f08c00; cursor: default; } .cs:hover { background: var(--cr-hover); } .cs.ie { color: #0a6fd8; } .dark .cs.ie { color: #7cbcff; } .cs b, .mc b { font: italic 800 18px/1 Georgia, serif; }
  .corep { right: 0; width: 240px; padding: 6px 0; } .corep button { display: flex; width: 100%; height: 30px; align-items: center; padding: 0 14px 0 8px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: default; } .corep i { width: 22px; font-style: normal; } .corep button:hover { background: var(--cr-menu-hi); } .corep hr { margin: 6px 0; border: 0; border-top: 1px solid var(--cr-menu-sep); } .corep small { padding: 2px 30px; color: var(--cr-muted); }
  .ft { flex: none; display: flex; align-items: center; gap: 2px; height: 26px; padding: 0 6px 0 12px; background: var(--cr-tool); border-top: 1px solid var(--cr-sep-soft); color: var(--cr-icon); font: 12px/1 var(--cr-font); } .sts { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--cr-muted); }
  .ft button { display: flex; align-items: center; gap: 5px; height: 22px; padding: 0 8px; border: 0; border-radius: 4px; background: transparent; color: inherit; font: inherit; cursor: default; } .ft button:hover:not(:disabled) { background: var(--cr-hover); color: var(--cr-ink); } .ft button:disabled { opacity: .4; } .ft b { min-width: 14px; padding: 1px 4px; border-radius: 7px; background: #f08c00; color: #fff; font-size: 10px; text-align: center; box-sizing: border-box; } .zm { display: flex; } .zm button { padding: 0 5px; }
  .vw { position: absolute; inset: 0; display: flex; flex-direction: column; } .pg { position: relative; flex: 1; min-height: 0; }
  .stop { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; padding: 24px; background: linear-gradient(#d93025, #a5160d); color: #fff; text-align: center; font: 16px/1.45 var(--cr-font); } .stop h1 { margin: 10px 0 4px; font-size: 28px; } .stop p { margin: 0; } .stop div { display: flex; flex-wrap: wrap; justify-content: center; gap: 12px; margin-top: 24px; } .stop button { min-height: 42px; padding: 0 24px; border: 0; border-radius: 8px; background: rgba(255, 255, 255, .16); color: #fff; font: inherit; cursor: default; } .stop .safe { background: #fff; color: #a5160d; font-weight: 600; }
  .scam { flex: 1; overflow: auto; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 24px; background: repeating-conic-gradient(#ffe600 0 12deg, #ffb300 12deg 24deg); color: #b3001b; text-align: center; font: 18px/1.4 Impact, "Arial Black", var(--cr-font); } .scam h1 { max-width: 640px; margin: 0; padding: 6px 18px; background: #fff; border: 4px dashed #b3001b; font: 800 26px/1.25 var(--cr-font); } .bn { font: 900 clamp(30px, 8cqw, 64px)/1 var(--cr-font); color: #fff; text-shadow: 0 0 6px #b3001b, 3px 3px 0 #b3001b, -2px -2px 0 #b3001b; animation: bl 1s steps(2) infinite; } @keyframes bl { 50% { color: #00e5ff; } } .scam > button { min-height: 60px; padding: 0 34px; border: 5px outset #ff8a80; border-radius: 10px; background: #e00025; color: #fff; font: 800 24px/1 var(--cr-font); cursor: pointer; } .scam > button:active { border-style: inset; } .scam p { margin: 0; } .ct { display: flex; align-items: center; gap: 12px; max-width: 560px; padding: 14px 20px; border-radius: 10px; background: #0f7a35; color: #fff; text-align: left; font: 500 16px/1.4 var(--cr-font); } .lk { min-height: 40px; padding: 0 16px; border: 0; background: #fff; color: #0000c0; font: 15px/1 var(--cr-font); text-decoration: underline; cursor: pointer; } @media (prefers-reduced-motion: reduce) { .bn { animation: none; } }
  .scrim { position: absolute; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(0, 20, 8, .42); } .doc { width: min(460px, calc(100% - 24px)); border-radius: 12px; overflow: hidden; background: var(--cr-menu-bg); color: var(--cr-menu-ink); box-shadow: 0 24px 70px rgba(0, 0, 0, .45); font: 13px/1.35 var(--cr-font); }
  .doc header { display: flex; align-items: center; gap: 14px; padding: 18px; background: linear-gradient(120deg, #18b04c, #0c8f5d); color: #fff; } .doc header i { width: 44px; height: 44px; border-radius: 50%; display: grid; place-items: center; background: rgba(255, 255, 255, .22); } .doc header span { flex: 1; display: grid; } .doc header b { font-size: 17px; } .doc header button { width: 32px; height: 32px; padding: 0; border: 0; border-radius: 8px; background: transparent; color: #fff; display: grid; place-items: center; cursor: default; } .doc header button:hover { background: rgba(255, 255, 255, .2); }
  .doc ul { margin: 0; padding: 6px 0; list-style: none; } .doc li { display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 2px 18px; color: #18a648; } .doc li:has(button) { color: #f08c00; } .doc li span { flex: 1; display: grid; color: var(--cr-menu-ink); } .doc li b { font-weight: 500; } .doc li small { color: var(--cr-muted); } .doc li.wait { color: var(--cr-muted); opacity: .6; } .doc li button, .doc footer button { min-height: 30px; padding: 0 14px; border: 0; border-radius: 6px; background: var(--cr-menu-hi); color: inherit; font: inherit; cursor: default; } .doc li button { color: #0f9a3e; } .doc footer { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 18px 16px; border-top: 1px solid var(--cr-menu-sep); } .doc .pri { background: #18b04c; color: #fff; } .doc button:disabled { opacity: .5; }
  .mc { width: 42px; height: 44px; padding: 0; border: 0; border-radius: 12px; display: grid; place-items: center; background: transparent; color: #18a648; flex: none; }
  @media (pointer: coarse) { .doc li button, .doc footer button { min-height: 42px; } }
</style>
