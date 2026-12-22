<!--
  The open panel (gk.panel), anchored under its toolbar button: app menu, downloads, bookmark,
  tracking protection, site info, extensions, uBlock Origin, translation, all tabs, tab group,
  security level and Tor circuit, account; print preview and About are centred modals.
  On phones they become bottom sheets.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Gk } from "../gecko.svelte";
  import { hostOf, isWeb, isHttp, EXT_INFO, GROUP_COLORS, groupColor } from "../gecko.svelte";
  import { field } from "$lib/catalog";
  import { isReal } from "$lib/web/real";
  import { mark } from "$lib/icons.js";
  import { printPage } from "$sim/parts/menus";
  import GkAppMenu from "./GkAppMenu.svelte";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  import GkStatic from "./GkStatic.svelte";
  import { urlMode, bookmarksSub, historySub } from "../gkmenus";

  let { gk, extra, appItems }: { gk: Gk; extra?: Snippet<[string]>; appItems?: import("../gecko.svelte").Item[] } = $props();
  const sim = gk.sim;
  const T = (ru: string, en: string) => gk.t(ru, en);
  const p = $derived(gk.panel);
  const MODAL = ["print", "about"];
  let el = $state<HTMLDivElement>();

  const style = $derived.by(() => {
    if (!p || gk.compact || MODAL.includes(p.id) || !gk.root) return "";
    const W = gk.root.offsetWidth;
    const mid = p.left + (W - p.right - p.left) / 2;
    const top = `top:${Math.round(p.bottom + 4)}px;`;
    return mid < W / 2 ? `${top}left:${Math.max(4, Math.round(p.left))}px;` : `${top}right:${Math.max(4, Math.round(p.right))}px;`;
  });

  $effect(() => {
    if (!p || MODAL.includes(p.id)) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element;
      if (el?.contains(t)) return;
      if (t.closest?.(`[data-anchor]`)) return; // its button toggles it
      gk.panel = null;
    };
    const id = setTimeout(() => document.addEventListener("pointerdown", away, true), 0);
    return () => { clearTimeout(id); document.removeEventListener("pointerdown", away, true); };
  });

  // ---------- panel state ----------
  const host = $derived(hostOf(sim.url));
  const blk = $derived(gk.blocking());
  let bmTitle = $state("");
  let reportSent = $state(false);
  let reportKind = $state("load");
  let reportText = $state("");
  let syncing = $state(false);
  let checking = $state(true);
  let orient = $state<"p" | "l">("p");
  let copies = $state(1);
  let grpName = $state("");
  let trFrom = $state<"ru" | "en">("en");
  let trTo = $state<"ru" | "en">("ru");
  $effect(() => {
    const id = p?.id;
    if (id === "bookmark") bmTitle = sim.bookmarks.find((b) => b.url === sim.url)?.title ?? sim.tab?.title ?? "";
    if (id === "report") { reportSent = false; reportText = ""; }
    if (id === "about") { checking = true; const t = setTimeout(() => (checking = false), 1400); return () => clearTimeout(t); }
    if (id === "group") { const g = gk.groups.find((x) => x.id === (p?.data as { id: number })?.id); grpName = g?.name ?? ""; }
    if (id === "translate") { trFrom = (sim.pageLang ?? sim.lang) as "ru" | "en"; trTo = trFrom === "ru" ? "en" : "ru"; }
  });
  const group = $derived(p?.id === "group" ? gk.groups.find((x) => x.id === (p.data as { id: number })?.id) : undefined);

  function saveBookmark() {
    const title = bmTitle.trim() || sim.tab?.title || sim.url;
    if (sim.isBookmarked()) sim.toggleBookmark(sim.url);
    sim.toggleBookmark(sim.url, title);
    gk.panel = null;
  }
  function removeBookmark() { if (sim.isBookmarked()) sim.toggleBookmark(); gk.panel = null; }
  function clearSite() {
    const keys = host === "penguin.ice" ? ["ice.guestbook", "ice.counter"] : [];
    keys.forEach((k) => { try { localStorage.removeItem(k); } catch { /* ignore */ } });
    gk.panel = null;
    gk.say(T(`Куки и данные сайта ${host} удалены.`, `Cookies and site data for ${host} cleared.`));
    gk.refreshPage();
  }
  function syncNow() {
    syncing = true;
    setTimeout(() => { syncing = false; gk.syncedAt = Date.now(); }, 1100);
  }
  const ago = $derived(gk.syncedAt ? new Date(gk.syncedAt).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" }) : "");
  const LANGS = { ru: ["Русский", "Russian"], en: ["Английский", "English"] } as const;
  const langName = (l: "ru" | "en") => T(LANGS[l][0], LANGS[l][1]);
  const isTr = $derived(!!sim.pageLang && sim.pageLang !== sim.lang);
  function fmtSize(n: number) { return n < 1024 ? `${n} B` : `${(n / 1024).toFixed(1)} KB`; }
  const LEVELS = $derived({
    4: [T("Стандартный", "Standard"), T("Все функции браузера и сайтов включены.", "All browser and website features are enabled.")],
    2: [T("Более безопасный", "Safer"), T("Отключает функции сайтов, которые часто опасны: JavaScript на сайтах без HTTPS, часть шрифтов и математических символов.", "Disables website features that are often dangerous: JavaScript on non-HTTPS sites, some fonts and math symbols.")],
    1: [T("Наиболее безопасный", "Safest"), T("Разрешает только функции, необходимые для статических сайтов: JavaScript отключён везде, часть шрифтов, значков и изображений тоже.", "Only allows website features required for static sites: JavaScript is disabled everywhere, and so are some fonts, icons and images.")],
  } as Record<number, [string, string]>);
</script>

{#if p}
  {#if MODAL.includes(p.id)}
    <div class="gk-modal-scrim" role="presentation" onpointerdown={(e) => { if (e.target === e.currentTarget) gk.panel = null; }}>
      {#if p.id === "about"}
        <div class="gk-about" role="dialog" aria-label={T(`О ${gk.brand.name}`, `About ${gk.brand.name}`)}>
          <div class="ab-mk">{@html mark(gk.b)}</div>
          <div class="ab-tx">
            <h2>{gk.brand.name}</h2>
            <p class="ver">{gk.b.sim.ver}, {gk.b.sim.year}</p>
            <p class="upd">{#if checking}<span class="gk-throb"></span> {T("Проверка обновлений...", "Checking for updates...")}{:else}<GkIcon n="check-circle" /> {T(`Установлена последняя версия ${gk.brand.name}`, `${gk.brand.name} is up to date`)}{/if}</p>
            <p>{T("Создатель", "Made by")}: {field(gk.b, "by", sim.lang)}<br>{T("Движок", "Engine")}: {field(gk.b, "eng", sim.lang)}</p>
            <p class="links">
              <button class="ic-link" onclick={() => { gk.panel = null; sim.newTab("wiki.ice/" + gk.b.id); }}>{T("Статья в энциклопедии", "Encyclopedia article")}</button>
              <button class="ic-link" onclick={() => { gk.panel = null; sim.info(); }}>{T("Карточка на айсберге", "Card on the iceberg")}</button>
            </p>
          </div>
          <button class="gk-tb ab-x" onclick={() => (gk.panel = null)} aria-label={T("Закрыть", "Close")}><GkIcon n="x" /></button>
        </div>
      {:else if p.id === "print"}
        <div class="gk-print" role="dialog" aria-label={T("Печать", "Print")}>
          <div class="pv">
            <div class="sheet" class:land={orient === "l"}>
              <div class="sheet-in"><GkStatic {gk} url={sim.url} page={sim.page} scale={0.42} inert /></div>
            </div>
            <p>{T("Страница 1 из 1", "Page 1 of 1")}</p>
          </div>
          <div class="ps">
            <h2>{T("Печать", "Print")}</h2>
            <p class="ic-muted">1 {T("лист бумаги", "sheet of paper")}</p>
            <label>{T("Принтер", "Destination")}<span class="pval"><GkIcon n="printer" /> {T("Принтер по умолчанию", "Default printer")}</span></label>
            <label>{T("Копии", "Copies")}<input class="gk-field" type="number" min="1" max="99" bind:value={copies} /></label>
            <fieldset><legend>{T("Ориентация", "Orientation")}</legend>
              <label class="rad"><input type="radio" name="or" checked={orient === "p"} onchange={() => (orient = "p")} /> {T("Книжная", "Portrait")}</label>
              <label class="rad"><input type="radio" name="or" checked={orient === "l"} onchange={() => (orient = "l")} /> {T("Альбомная", "Landscape")}</label>
            </fieldset>
            <span class="sp"></span>
            <div class="gk-pbtns">
              <button class="gk-btn" onclick={() => (gk.panel = null)}>{T("Отмена", "Cancel")}</button>
              <button class="gk-btn primary" onclick={() => { gk.panel = null; printPage(sim); }}>{T("Печать", "Print")}{copies > 1 ? ` (${copies})` : ""}</button>
            </div>
          </div>
        </div>
      {/if}
    </div>
  {:else}
    {#if gk.compact}<div class="gk-sheet-scrim" role="presentation" onpointerdown={() => (gk.panel = null)}></div>{/if}
    <div class={gk.compact ? "gk-sheet" : "gk-pn"} {style} bind:this={el} role="dialog" aria-label={p.id}>
      {#if p.id === "appmenu"}
        <GkAppMenu {gk} items={appItems} />
      {:else if p.id === "sub-bookmarks"}
        <GkAppMenu {gk} items={bookmarksSub(gk)} />
      {:else if p.id === "sub-history"}
        <GkAppMenu {gk} items={historySub(gk)} />
      {:else if p.id === "noscript"}
        <div class="gk-pn-h plain"><span class="ttl">NoScript</span></div>
        {@const js = !!sim.caps.js}
        <div class="gk-row"><span class="lbl"><b>{host && isWeb(sim.url) ? host : gk.brand.name}</b><small>{js ? T("JavaScript разрешён", "JavaScript is allowed here") : T("JavaScript запрещён", "JavaScript is blocked here")}</small></span><GkIcon n={js ? "check-circle" : "prohibit"} size="22px" /></div>
        <p class="gk-ptext">{T("Разрешения задаёт уровень безопасности.", "Permissions follow the security level.")}</p>
        <div class="gk-pbtns"><button class="gk-btn" onclick={() => gk.openAbout("about:preferences#privacy")}>{T("Уровень безопасности", "Security level")}</button></div>

      {:else if p.id === "downloads"}
        <div class="gk-dl">
          {#each gk.downloads as d (d.id)}
            <div class="gk-dlrow">
              <button class="gk-pi" onclick={() => gk.redownload(d)} title={T("Открыть файл", "Open file")}>
                <GkIcon n={d.kind === "shot" ? "image" : "file-text"} size="28px" />
                <span class="lbl">{d.name}<small>{fmtSize(d.size)}, {hostOf(d.url) || d.url}, {new Date(d.at).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit" })}</small></span>
              </button>
              <button class="gk-tb" onclick={() => (gk.downloads = gk.downloads.filter((x) => x.id !== d.id))} aria-label={T("Удалить из истории", "Delete")} title={T("Удалить из истории", "Delete")}><GkIcon n="trash" /></button>
            </div>
          {:else}
            <p class="gk-ptext">{T("Нет загрузок за этот сеанс.", "No downloads for this session.")}</p>
          {/each}
          <div class="gk-psep"></div>
          <button class="gk-pi" onclick={() => gk.openAbout("about:downloads")}><GkIcon n="download-simple" /><span class="lbl">{T("Показать все загрузки", "Show all downloads")}</span></button>
        </div>

      {:else if p.id === "bookmark"}
        <div class="gk-pn-h plain"><span class="ttl">{T("Изменить закладку", "Edit bookmark")}</span></div>
        <div class="gk-form">
          <label>{T("Имя", "Name")}<input class="gk-field" bind:value={bmTitle} onkeydown={(e) => e.key === "Enter" && saveBookmark()} /></label>
          <label>{T("Папка", "Folder")}
            <select class="gk-field" value={gk.bmFolder[sim.url] ?? "toolbar"} onchange={(e) => (gk.bmFolder = { ...gk.bmFolder, [sim.url]: (e.target as HTMLSelectElement).value })}>
              <option value="toolbar">{T("Панель закладок", "Bookmarks Toolbar")}</option>
              <option value="menu">{T("Меню закладок", "Bookmarks Menu")}</option>
              <option value="other">{T("Другие закладки", "Other Bookmarks")}</option>
            </select>
          </label>
        </div>
        <div class="gk-pbtns">
          <button class="gk-btn" onclick={removeBookmark}>{T("Удалить закладку", "Remove bookmark")}</button>
          <button class="gk-btn primary" onclick={saveBookmark}>{T("Сохранить", "Save")}</button>
        </div>

      {:else if p.id === "etp"}
        <div class="gk-pn-h plain"><span class="ttl">{T(`Защита на ${host}`, `Protections for ${host}`)}</span></div>
        <div class="gk-row">
          <span class="lbl"><b>{T("Улучшенная защита от отслеживания", "Enhanced Tracking Protection")} {blk.etpOn ? T("включена", "is ON") : T("выключена", "is OFF")}</b><small>{T("Если на сайте что-то не работает, попробуйте отключить защиту.", "If something seems broken on this site, try turning off protections.")}</small></span>
          <button class="gk-toggle" class:on={blk.etpOn} role="switch" aria-checked={blk.etpOn} aria-label="ETP" onclick={() => gk.setSite(host, "etp", blk.etpOn)}></button>
        </div>
        {#if gk.brand.blocker}
          <div class="gk-row">
            <span class="lbl"><b>{T("Блокировщик рекламы Waterfox", "Waterfox ad blocker")}</b><small>{gk.blockerOn ? (gk.site[host]?.block ? T("Отключён для этого сайта", "Off for this site") : T("Реклама и трекеры скрыты", "Ads and trackers are hidden")) : T("Выключен в настройках", "Off in settings")}</small></span>
            <button class="gk-toggle" class:on={gk.blockerOn && !gk.site[host]?.block} role="switch" aria-checked={gk.blockerOn && !gk.site[host]?.block} aria-label="blocker" disabled={!gk.blockerOn} onclick={() => gk.setSite(host, "block", !gk.site[host]?.block)}></button>
          </div>
        {/if}
        <div class="gk-psep"></div>
        <div class="gk-ptext"><b>{T("Заблокировано", "Blocked")}</b></div>
        {#each [["social", T("Трекеры социальных сетей", "Social media trackers"), "share-network"], ["analytics", T("Межсайтовые куки отслеживания", "Cross-site tracking cookies"), "eye-slash"], ["fingerprint", T("Сборщики цифровых отпечатков", "Fingerprinters"), "fingerprint"], ["ad", T("Отслеживающее содержимое", "Tracking content"), "prohibit"]] as [k, label, ic] (k)}
          {@const n = blk.blocked.filter(([, kk]) => kk === k).length}
          {#if n}<div class="gk-pi" style="cursor:default"><GkIcon n={ic} /><span class="lbl">{label}</span><span class="key">{n}</span></div>{/if}
        {/each}
        {#if !blk.blocked.length}<p class="gk-ptext">{blk.list.length ? T("Ничего не заблокировано: защита для сайта выключена.", "Nothing blocked: protections are off for this site.") : T(`${gk.brand.name} не нашёл здесь трекеров.`, `${gk.brand.name} found no trackers on this page.`)}</p>{/if}
        {#if blk.list.some(([, k]) => k === "ad") && !blk.blocked.some(([, k]) => k === "ad")}
          <div class="gk-ptext"><b>{T("Не заблокировано", "Not blocking")}</b></div>
          <div class="gk-pi" style="cursor:default"><GkIcon n="prohibit" /><span class="lbl">{T("Отслеживающее содержимое", "Tracking content")}<small>{T("Блокируется в строгом режиме", "Blocked in Strict mode")}</small></span></div>
        {/if}
        <div class="gk-psep"></div>
        <button class="gk-pi" onclick={() => gk.openAbout("about:preferences#privacy")}><GkIcon n="gear-six" /><span class="lbl">{T("Настройки защиты", "Protection settings")}</span></button>

      {:else if p.id === "identity"}
        {#if isWeb(sim.url)}
          <div class="gk-pn-h plain"><span class="ttl">{T(`Сведения о сайте ${host}`, `Site information for ${host}`)}</span></div>
          <div class="gk-pi" style="cursor:default">
            <GkIcon n={isHttp(sim.url) ? "lock-simple-open" : "lock-simple"} />
            <span class="lbl">{isHttp(sim.url) ? T("Соединение не защищено", "Connection not secure") : T("Защищённое соединение", "Connection secure")}<small>{isHttp(sim.url) ? T("Вводимые на сайте данные могут перехватить.", "Information you send to this site could be seen by others.") : isReal(sim.url) ? "" : T("Сертификат выдан: Льдина, удостоверяющий центр", "Verified by: The Floe certificate authority")}</small></span>
          </div>
          {#if gk.brand.kind === "tor"}
            <button class="gk-pi" onclick={() => gk.openPanel("circuit", "url-circuit")}><GkIcon n="graph" /><span class="lbl">{T("Цепочка Tor", "Tor circuit")}</span><GkIcon n="caret-right" class="arr" /></button>
          {/if}
          <div class="gk-psep"></div>
          {#if !isReal(sim.url)}<button class="gk-pi" onclick={clearSite}><GkIcon n="trash" /><span class="lbl">{T("Удалить куки и данные сайта...", "Clear cookies and site data...")}</span></button>{/if}
        {:else}
          <div class="gk-pn-h plain"><span class="ttl">{gk.brand.name}</span></div>
          <p class="gk-ptext">{T(`Это защищённая страница ${gk.brand.name}.`, `This is a secure ${gk.brand.name} page.`)}</p>
        {/if}

      {:else if p.id === "extensions"}
        <div class="gk-pn-h plain"><span class="ttl">{T("Расширения", "Extensions")}</span></div>
        {#each Object.keys(gk.ext).filter((k) => EXT_INFO[k]) as id (id)}
          {@const on = gk.ext[id] && !gk.troubleshoot}
          <div class="gk-row">
            <span class="exti" style:background={EXT_INFO[id].color}><GkIcon n={EXT_INFO[id].icon} /></span>
            <span class="lbl"><b>{EXT_INFO[id].name}</b><small>{on ? T("Включено", "Enabled") : T("Отключено", "Disabled")}</small></span>
            {#if (id === "ublock" || id === "abl") && on}<button class="gk-btn ghost" onclick={() => { gk.panel = null; gk.openPanel("ublock", "ext"); }}>{T("Открыть", "Open")}</button>{/if}
            <button class="gk-toggle" class:on={gk.ext[id]} role="switch" aria-checked={gk.ext[id]} aria-label={EXT_INFO[id].name} onclick={() => gk.setExt(id, !gk.ext[id])}></button>
          </div>
        {:else}
          <p class="gk-ptext">{T("У вас нет установленных расширений.", "You don't have any extensions installed.")}</p>
        {/each}
        <div class="gk-psep"></div>
        <button class="gk-pi" onclick={() => gk.openAbout("about:addons")}><GkIcon n="puzzle-piece" /><span class="lbl">{Object.keys(gk.ext).length ? T("Управление расширениями", "Manage extensions") : T("Найти расширения", "Discover extensions")}</span></button>

      {:else if p.id === "ublock"}
        {@const off = !!gk.site[host]?.block}
        <div class="ubo">
          <div class="ubo-h">uBlock₀</div>
          <button class="ubo-pw" class:off onclick={() => gk.setSite(host, "block", !off)} aria-pressed={!off} aria-label={T("Включить или выключить для этого сайта", "Turn on or off for this site")} title={T("Нажмите, чтобы отключить uBlock₀ для этого сайта", "Click to disable uBlock₀ for this site")}><GkIcon n="power" size="56px" /></button>
          <div class="ubo-host">{isWeb(sim.url) ? host : T("нет сайта", "no site")}</div>
          <dl>
            <dt>{T("Заблокировано на странице", "Blocked on this page")}</dt><dd>{off ? 0 : blk.blocked.length}{blk.list.length && !off ? ` (${Math.round((blk.blocked.length / (blk.list.length + 3)) * 100)}%)` : ""}</dd>
            <dt>{T("Заблокировано с установки", "Blocked since install")}</dt><dd>{gk.uboTotal}</dd>
            <dt>{T("Подключено доменов", "Domains connected")}</dt><dd>{off ? blk.list.length + 1 : 1} {T("из", "out of")} {blk.list.length + 1}</dd>
          </dl>
          <div class="ubo-tools">
            <button onclick={() => { gk.panel = null; gk.say(T("Режим удаления элементов: щёлкните по элементу страницы.", "Element zapper: click an element on the page to remove it.")); gk.zapper = true; }} title={T("Удалить элемент", "Element zapper")}><GkIcon n="lightning" /></button>
            <button onclick={() => gk.openAbout("about:addons")} title={T("Панель управления", "Dashboard")}><GkIcon n="sliders-horizontal" /></button>
          </div>
        </div>

      {:else if p.id === "translate"}
        {#if isTr}
          <div class="gk-pn-h plain"><span class="ttl">{T("Страница переведена", "Translated")}</span></div>
          <p class="gk-ptext">{T(`Переведено с языка «${langName(sim.lang)}» на «${langName(sim.pageLang as "ru" | "en")}».`, `Translated from ${langName(sim.lang)} to ${langName(sim.pageLang as "ru" | "en")}.`)}</p>
          <div class="gk-pbtns"><button class="gk-btn" onclick={() => { sim.translate(null); gk.panel = null; }}>{T("Показать оригинал", "Show original")}</button></div>
        {:else}
          <div class="gk-pn-h plain"><span class="ttl">{T("Перевести эту страницу?", "Translate this page?")}</span></div>
          <div class="gk-form">
            <label>{T("С языка", "From")}<select class="gk-field" bind:value={trFrom}><option value="ru">{langName("ru")}</option><option value="en">{langName("en")}</option></select></label>
            <label>{T("На язык", "To")}<select class="gk-field" bind:value={trTo}><option value="ru">{langName("ru")}</option><option value="en">{langName("en")}</option></select></label>
          </div>
          <p class="gk-ptext">{T("Перевод выполняется прямо в браузере, без отправки текста на сервер.", "Translation happens in the browser; the text is not sent to a server.")}</p>
          <div class="gk-pbtns">
            <button class="gk-btn" onclick={() => (gk.panel = null)}>{T("Не сейчас", "Not now")}</button>
            <button class="gk-btn primary" disabled={trFrom === trTo} onclick={() => { sim.translate(trTo === sim.lang ? null : trTo); gk.translated = { id: sim.tab.id, url: sim.url }; gk.panel = null; }}>{T("Перевести", "Translate")}</button>
          </div>
        {/if}

      {:else if p.id === "alltabs"}
        <button class="gk-pi" onclick={() => { gk.panel = null; urlMode(gk, "tabs"); }}><GkIcon n="magnifying-glass" /><span class="lbl">{T("Поиск во вкладках", "Search tabs")}</span><span class="key">%</span></button>
        <div class="gk-psep"></div>
        {#each sim.tabs as t, i (t.id)}
          <div class="gk-dlrow">
            <button class="gk-pi" class:hi={i === sim.ti} onclick={() => { sim.switchTab(i); gk.panel = null; }}>
              <GkFav {gk} url={t.h[t.i] ?? ""} busy={t.busy} /><span class="lbl">{gk.titleOf(t)}</span>
            </button>
            <button class="gk-tb" onclick={() => gk.closeTab(i)} aria-label={T("Закрыть вкладку", "Close tab")}><GkIcon n="x" /></button>
          </div>
        {/each}

      {:else if p.id === "group" && group}
        <div class="gk-pn-h plain"><span class="ttl">{(p.data as { fresh?: boolean })?.fresh ? T("Создать группу вкладок", "Create tab group") : T("Управление группой", "Manage tab group")}</span></div>
        <div class="gk-form"><label>{T("Название", "Name")}<!-- svelte-ignore a11y_autofocus --><input class="gk-field" autofocus bind:value={grpName} oninput={() => (group.name = grpName)} onkeydown={(e) => e.key === "Enter" && (gk.panel = null)} placeholder={T("Например, Чтение", "Example: Reading")} /></label></div>
        <div class="gk-swatches">
          {#each GROUP_COLORS as [c, hex, ru, en] (c)}
            <button style:--c={hex} class:on={group.color === c} onclick={() => (group.color = c)} aria-label={T(ru, en)} title={T(ru, en)}></button>
          {/each}
        </div>
        <div class="gk-psep"></div>
        {#if !(p.data as { fresh?: boolean })?.fresh}
          <button class="gk-pi" onclick={() => { gk.newTab(); gk.addToGroup(sim.tab.id, group.id); gk.panel = null; }}><GkIcon n="plus" /><span class="lbl">{T("Новая вкладка в группе", "New tab in group")}</span></button>
          <button class="gk-pi" onclick={() => { gk.groups = gk.groups.filter((x) => x.id !== group.id); gk.panel = null; }}><GkIcon n="tabs" /><span class="lbl">{T("Разгруппировать вкладки", "Ungroup tabs")}</span></button>
        {/if}
        <div class="gk-pbtns">
          {#if (p.data as { fresh?: boolean })?.fresh}<button class="gk-btn" onclick={() => { gk.groups = gk.groups.filter((x) => x.id !== group.id); gk.panel = null; }}>{T("Отмена", "Cancel")}</button>{/if}
          <button class="gk-btn primary" onclick={() => (gk.panel = null)}>{T("Готово", "Done")}</button>
        </div>

      {:else if p.id === "security"}
        {@const lv = gk.level}
        <div class="gk-pn-h plain"><span class="ttl">{T("Уровень безопасности", "Security level")}</span></div>
        <div class="gk-lv">
          <span class="lv-ic lv{lv}"><GkIcon n={"lv-" + lv} size="40px" /></span>
          <div><b>{LEVELS[lv][0]}</b><p>{LEVELS[lv][1]}</p></div>
        </div>
        {#if gk.ext.noscript === false}<p class="gk-ptext">{T("NoScript отключён: уровни безопасности не работают.", "NoScript is disabled: security levels don't work.")}</p>{/if}
        <div class="gk-pbtns"><button class="gk-btn" onclick={() => gk.openAbout("about:preferences#privacy")}>{T("Изменить...", "Change...")}</button></div>

      {:else if p.id === "circuit"}
        {@const hops = isWeb(sim.url) && !isReal(sim.url) ? gk.circuit(host) : []}
        <div class="gk-pn-h plain"><span class="ttl">{T("Цепочка Tor", "Tor circuit")}</span></div>
        {#if hops.length}
          <ol class="gk-circ">
            <li><span class="dot"></span>{T("Этот браузер", "This browser")}</li>
            {#each hops as h, i (i)}
              <li><span class="dot"></span>{#if h.cc}<span class="cc">{h.cc}</span>{/if}{h.bridge ? T("Мост", "Bridge") + ": " + h.bridge : sim.lang === "ru" ? h.ru : h.en}
                <small>{h.bridge ? "" : h.ip}{h.guard ? " · " + T("сторожевой узел", "guard") : ""}</small></li>
            {/each}
            <li><span class="dot end"></span><b class="oh">{gk.hostLabel(host)}</b></li>
          </ol>
          <p class="gk-ptext">{T("Сторожевой узел меняется редко: так безопаснее.", "Your guard node may not change: this is expected and keeps you safer.")}</p>
          <div class="gk-pbtns"><button class="gk-btn primary" onclick={() => gk.newCircuit(host)}>{T("Новая цепочка Tor для этого сайта", "New Tor circuit for this site")}</button></div>
        {:else}
          <p class="gk-ptext">{isReal(sim.url) ? T("Это макет: настоящие страницы идут не через сеть Tor, а с вашего обычного адреса.", "This is a mock-up: real pages do not go through the Tor network but come to your own address.") : T("У этой страницы нет цепочки: это страница самого браузера.", "This page has no circuit: it is one of the browser's own pages.")}</p>
        {/if}

      {:else if p.id === "account"}
        {#if gk.account}
          <div class="gk-acct" style="cursor:default"><span class="av">{gk.account.slice(0, 1).toUpperCase()}</span><span><b>{gk.account}</b><small>{syncing ? T("Синхронизация...", "Syncing...") : T(`Синхронизировано в ${ago}`, `Last synced ${ago}`)}</small></span></div>
          <div class="gk-psep"></div>
          <button class="gk-pi" disabled={syncing} onclick={syncNow}><GkIcon n="arrows-clockwise" /><span class="lbl">{T("Синхронизировать", "Sync now")}</span></button>
          <button class="gk-pi" onclick={() => gk.openAbout("about:preferences#sync")}><GkIcon n="gear-six" /><span class="lbl">{T("Настройки синхронизации", "Sync settings")}</span></button>
          <button class="gk-pi" onclick={() => { gk.signOut(); gk.panel = null; }}><GkIcon n="sign-out" /><span class="lbl">{T("Выйти", "Sign out")}</span></button>
        {:else}
          <div class="gk-ptext" style="text-align:center;padding:8px 20px"><GkIcon n="user-circle" size="40px" /><p><b>{T("Синхронизируйте данные", "Sync and save your data")}</b><br>{T("Закладки, пароли и вкладки на всех устройствах.", "Bookmarks, passwords and tabs on all your devices.")}</p></div>
          <div class="gk-pbtns" style="justify-content:center"><button class="gk-btn primary" onclick={() => gk.openAbout("about:preferences#sync")}>{T("Войти", "Sign in")}</button></div>
        {/if}

      {:else if p.id === "report"}
        <div class="gk-pn-h plain"><span class="ttl">{T("Сообщить о проблеме с сайтом", "Report broken site")}</span></div>
        {#if reportSent}
          <p class="gk-ptext" style="text-align:center"><GkIcon n="check-circle" size="32px" /><br><b>{T("Спасибо за сообщение!", "Thanks for sending your report!")}</b></p>
          <div class="gk-pbtns"><button class="gk-btn primary" onclick={() => (gk.panel = null)}>{T("Закрыть", "Close")}</button></div>
        {:else}
          <div class="gk-form">
            <label>URL<input class="gk-field" readonly value={"https://" + sim.url} /></label>
            <label>{T("Что не так с сайтом?", "What's the issue with the site?")}
              <select class="gk-field" bind:value={reportKind}>
                <option value="load">{T("Сайт не загружается", "Site doesn't load")}</option>
                <option value="media">{T("Картинки или видео", "Images or videos")}</option>
                <option value="buttons">{T("Не работают кнопки и ссылки", "Buttons, links and other content")}</option>
                <option value="other">{T("Что-то другое", "Something else")}</option>
              </select>
            </label>
            <label>{T("Подробности (необязательно)", "Describe the problem (optional)")}<textarea class="gk-field" rows="3" bind:value={reportText}></textarea></label>
          </div>
          <div class="gk-pbtns">
            <button class="gk-btn" onclick={() => (gk.panel = null)}>{T("Отмена", "Cancel")}</button>
            <button class="gk-btn primary" onclick={() => (reportSent = true)}>{T("Отправить", "Send")}</button>
          </div>
        {/if}

      {:else}
        {@render extra?.(p.id)}
      {/if}
    </div>
  {/if}
{/if}

<style>
  .gk-modal-scrim { position: absolute; inset: 0; z-index: 85; display: grid; place-items: center; background: rgba(12, 12, 13, .45); padding: 16px; }
  .gk-about { position: relative; display: flex; gap: 22px; width: min(560px, 100%); padding: 28px 28px 22px; border-radius: 8px; background: linear-gradient(135deg, #1c1b22, #2b2a33); color: #fbfbfe; box-shadow: 0 20px 60px rgba(0, 0, 0, .5); user-select: text; }
  .ab-mk :global(.mk) { --s: 96px; }
  .ab-tx h2 { margin: 0; font: 700 28px/1.1 var(--gk-font); }
  .ab-tx p { margin: 8px 0 0; line-height: 1.45; color: #cfcfd8; }
  .ab-tx .ver { color: #fbfbfe; }
  .ab-tx .upd { display: flex; align-items: center; gap: 8px; color: #fbfbfe; }
  .ab-tx .links { display: flex; gap: 14px; flex-wrap: wrap; }
  .ab-tx .ic-link { color: #80ebff; background: none; border: 0; padding: 0; text-decoration: underline; font: inherit; cursor: pointer; }
  .ab-x { position: absolute; right: 8px; top: 8px; color: #fbfbfe; }
  .gk-print { display: flex; width: min(860px, 100%); height: min(560px, 100%); border-radius: 8px; overflow: hidden; background: var(--f-panel); color: var(--f-panel-ink); box-shadow: 0 20px 60px rgba(0, 0, 0, .5); }
  .pv { flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; background: #8f8f9d; padding: 20px; color: #fff; }
  .sheet { width: 260px; height: 336px; background: #fff; box-shadow: 0 4px 14px rgba(0, 0, 0, .35); overflow: hidden; transition: width .2s, height .2s; }
  .sheet.land { width: 336px; height: 260px; }
  .sheet-in { width: 100%; height: 100%; overflow: hidden; pointer-events: none; }
  .ps { width: 300px; display: flex; flex-direction: column; gap: 12px; padding: 18px; font-size: 13px; }
  .ps h2 { margin: 0; font: 600 20px/1.2 var(--gk-font); }
  .ps label { display: grid; gap: 4px; }
  .ps fieldset { border: 0; padding: 0; margin: 0; display: grid; gap: 4px; }
  .ps .rad { display: flex; align-items: center; gap: 6px; }
  .pval { display: flex; align-items: center; gap: 6px; height: 32px; padding: 0 8px; border: 1px solid var(--f-sep); border-radius: 4px; }
  .ps .sp { flex: 1; }
  .gk-dl { min-width: 340px; }
  .gk-dlrow { display: flex; align-items: center; padding-right: 8px; }
  .gk-dlrow .gk-pi { flex: 1; min-width: 0; }
  .gk-form { display: grid; gap: 10px; padding: 0 16px 6px; }
  .gk-form label { display: grid; gap: 4px; }
  .gk-form textarea { height: auto; padding: 6px 8px; resize: vertical; }
  .exti { width: 24px; height: 24px; border-radius: 6px; display: grid; place-items: center; color: #fff; flex: none; }
  .ubo { width: 280px; padding: 4px 16px 8px; text-align: center; }
  .ubo-h { font: 700 15px/1 var(--gk-font); color: #800000; margin: 4px 0 10px; }
  :global(.gk.dark) .ubo-h { color: #ff8080; }
  .ubo-pw { width: 92px; height: 92px; border-radius: 50%; border: 0; background: transparent; color: #1c4fa0; display: inline-grid; place-items: center; }
  .ubo-pw:hover { background: var(--f-panel-hover); }
  .ubo-pw.off { color: #a0a0a8; }
  :global(.gk.dark) .ubo-pw:not(.off) { color: #6aa5ff; }
  .ubo-host { font-weight: 600; margin: 4px 0 10px; }
  .ubo dl { display: grid; grid-template-columns: 1fr auto; gap: 4px 10px; margin: 0 0 10px; text-align: left; font-size: 12px; }
  .ubo dt { color: var(--f-ink2); }
  .ubo dd { margin: 0; font-weight: 600; }
  .ubo-tools { display: flex; justify-content: center; gap: 6px; border-top: 1px solid var(--f-panel-line); padding-top: 8px; }
  .ubo-tools button { width: 40px; height: 32px; border: 0; border-radius: 4px; background: transparent; display: grid; place-items: center; }
  .ubo-tools button:hover { background: var(--f-panel-hover); }
  .gk-lv { display: flex; gap: 14px; padding: 4px 16px; max-width: 340px; }
  .gk-lv p { margin: 4px 0 0; color: var(--f-ink2); line-height: 1.4; }
  .lv-ic { color: var(--f-accent); flex: none; }
  .lv-ic.lv1 { color: #e22850; }
  .gk-circ { list-style: none; margin: 0; padding: 0 16px; position: relative; }
  .gk-circ li { position: relative; display: flex; align-items: baseline; gap: 8px; padding: 6px 0 6px 22px; flex-wrap: wrap; }
  .gk-circ li::before { content: ""; position: absolute; left: 5px; top: 0; bottom: 0; width: 2px; background: var(--f-accent); opacity: .4; }
  .gk-circ li:first-child::before { top: 50%; }
  .gk-circ li:last-child::before { bottom: 50%; }
  .gk-circ .dot { position: absolute; left: 1px; top: calc(50% - 5px); width: 10px; height: 10px; border-radius: 50%; background: var(--f-panel); border: 2px solid var(--f-accent); }
  .gk-circ .dot.end { background: var(--f-accent); }
  .gk-circ .cc { font: 700 10px/1 var(--gk-font); padding: 2px 4px; border-radius: 3px; background: var(--f-panel-hover); }
  .oh { overflow-wrap: anywhere; }
  .gk-circ small { color: var(--f-ink2); width: 100%; padding-left: 0; }
  @media (max-width: 600px) { .gk-print { flex-direction: column; height: auto; } .pv { padding: 12px; } .sheet { width: 160px; height: 206px; } .sheet.land { width: 206px; height: 160px; } .ps { width: auto; } }
</style>
