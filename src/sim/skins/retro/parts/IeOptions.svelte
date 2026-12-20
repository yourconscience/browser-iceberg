<!--
  Tools > Internet Options of Internet Explorer 6: all seven tabs, and every switch does what it
  says in this browser: home page, history, languages of the pages, colours and fonts, scripts by
  security level, cookies, pictures, underlined links, the Go button, reset.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import { IE_ICONS } from "../icons-ie";
  import { IE_DEF, type IeOpt } from "../ie";

  let { sim, opt, tab = $bindable(0), onapply, onclose }: { sim: Sim; opt: IeOpt; tab?: number; onapply: (o: IeOpt) => void; onclose: () => void } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  let d = $state<IeOpt>({ ...opt });
  // svelte-ignore state_referenced_locally
  let home = $state(display(opt.home, false));
  const homeUrl = $derived(home.trim() === "about:blank" || !home.trim() ? "about:blank" : normalize(home) ?? opt.home);
  const next = $derived<IeOpt>({ ...d, home: homeUrl });
  const dirty = $derived(JSON.stringify(next) !== JSON.stringify(opt));
  let sub = $state<"" | "colors" | "fonts" | "langs" | "files">("");
  let note = $state("");
  let zone = $state(0);
  let cookies = $state(sim.getState("cookies", 7));
  let cache = $state(sim.getState("cache-cleared", false) ? 0 : Math.max(1, sim.visits.length) * 38);
  const TABS = $derived([t("Общие", "General"), t("Безопасность", "Security"), t("Конфиденциальность", "Privacy"), t("Содержание", "Content"), t("Подключения", "Connections"), t("Программы", "Programs"), t("Дополнительно", "Advanced")]);
  const ZONES = $derived([[t("Интернет", "Internet"), t("Все веб-узлы, которые не помещены в другие зоны.", "All Web sites you have not placed in other zones.")], [t("Местная сеть", "Local intranet"), t("Узлы внутренней сети организации.", "Web sites on your organization's intranet.")], [t("Надёжные узлы", "Trusted sites"), t("Узлы, которым вы доверяете.", "Web sites that you trust.")], [t("Ограниченные узлы", "Restricted sites"), t("Узлы, которые могут навредить компьютеру.", "Web sites that could damage your computer.")]]);
  const LEVELS = $derived([[t("Низкий", "Low"), t("Сценарии работают без вопросов.", "Scripts run without asking.")], [t("Средний", "Medium"), t("Безопасный просмотр, сценарии на страницах работают. Подходит для большинства узлов.", "Safe browsing and still functional: scripts on pages run. Appropriate for most sites.")], [t("Высокий", "High"), t("Самый безопасный просмотр: сценарии отключены. Попробуйте страницу test.ice.", "The safest way to browse: scripting is disabled. Try the page test.ice.")]]);
  const PRIV = $derived([[t("Принимать все файлы cookie", "Accept All Cookies"), t("Все файлы cookie сохраняются на этом компьютере.", "All cookies will be saved on this computer.")], [t("Низкий", "Low"), t("Ограничивает чужие файлы cookie без политики конфиденциальности.", "Restricts third-party cookies that do not have a compact privacy policy.")], [t("Средний", "Medium"), t("Блокирует чужие файлы cookie без политики конфиденциальности.", "Blocks third-party cookies that do not have a compact privacy policy.")], [t("Высокий", "High"), t("Блокирует файлы cookie, которые используют личные данные без согласия.", "Blocks cookies that use personally identifiable information without your consent.")], [t("Блокировать все файлы cookie", "Block All Cookies"), t("Файлы cookie со всех узлов блокируются.", "Cookies from all Web sites will be blocked.")]]);
  const ADV = $derived<[string, [keyof IeOpt, string][]][]>([
    [t("Мультимедиа", "Multimedia"), [["pics", t("Отображать рисунки", "Show pictures")]]],
    [t("Обзор", "Browsing"), [["goBtn", t("Отображать кнопку «Переход» в адресной строке", "Show Go button in Address bar")], ["friendly", t("Отображать короткие адреса в строке состояния", "Show friendly URLs")], ["smooth", t("Использовать плавную прокрутку", "Use smooth scrolling")], ["complete", t("Предлагать адреса при вводе", "Use inline AutoComplete")]]],
  ]);
  const toggle = (k: keyof IeOpt) => ((d as any)[k] = !d[k]);
  function apply() { onapply($state.snapshot(next) as IeOpt); home = display(homeUrl, false); }
</script>

{#snippet check(on: boolean, label: string, f: () => void, radio = false)}<button class="xp-check" class:radio role={radio ? "radio" : "checkbox"} aria-checked={on} onclick={f}><i></i>{label}</button>{/snippet}

<div class="io">
  <div class="tabs" role="tablist">{#each TABS as l, i (i)}<button role="tab" aria-selected={tab === i} class:on={tab === i} onclick={() => { tab = i; sub = ""; note = ""; }}>{l}</button>{/each}</div>
  <div class="sheet xp-sb">
    {#if tab === 0}
      <div class="xp-group"><span class="lg">{t("Домашняя страница", "Home page")}</span>
        <p>{t("Вы можете выбрать, какую страницу использовать в качестве домашней.", "You can change which page to use for your home page.")}</p>
        <label class="rowf">{t("Адрес:", "Address:")} <input class="xp-field" bind:value={home} spellcheck="false" autocapitalize="off" /></label>
        <div class="row r"><button class="xp-btn" onclick={() => (home = display(sim.url, false))}>{t("С текущей", "Use Current")}</button><button class="xp-btn" onclick={() => (home = display(IE_DEF.home, false))}>{t("С исходной", "Use Default")}</button><button class="xp-btn" onclick={() => (home = "about:blank")}>{t("С пустой", "Use Blank")}</button></div>
      </div>
      <div class="xp-group"><span class="lg">{t("Временные файлы Интернета", "Temporary Internet files")}</span>
        <p>{t("Страницы, которые вы просматриваете, хранятся в специальной папке, чтобы открывать их быстрее.", "Pages you view on the Internet are stored in a special folder for quick viewing later.")} {note}</p>
        <div class="row r"><button class="xp-btn" onclick={() => { note = t(`Удалено файлов cookie: ${cookies}.`, `Cookies deleted: ${cookies}.`); cookies = 0; sim.setState("cookies", 0); }} disabled={!cookies}>{t('Удалить "Cookie"...', "Delete Cookies...")}</button><button class="xp-btn" disabled={!cache} onclick={() => { note = t(`Освобождено: ${cache} КБ.`, `Freed: ${cache} KB.`); cache = 0; sim.setState("cache-cleared", true); }}>{t("Удалить файлы...", "Delete Files...")}</button><button class="xp-btn" onclick={() => (sub = sub === "files" ? "" : "files")}>{t("Параметры...", "Settings...")}</button></div>
        {#if sub === "files"}<p>{t("Занято", "Amount of disk space used")}: {cache} {t("КБ", "KB")}<br />{t("Сохранённых страниц", "Pages stored")}: {cache ? sim.visits.length : 0}</p>{/if}
      </div>
      <div class="xp-group"><span class="lg">{t("Журнал", "History")}</span>
        <p>{t("Папка журнала содержит ссылки на страницы, которые вы посетили.", "The History folder contains links to pages you have visited.")}</p>
        <div class="row"><label>{t("Хранить дней:", "Days to keep pages:")} <input class="xp-field n" type="number" min="0" max="99" bind:value={d.days} /></label><span class="sp"></span><button class="xp-btn" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}>{t("Очистить", "Clear History")}</button></div>
      </div>
      <div class="row c"><button class="xp-btn" class:def={sub === "colors"} onclick={() => (sub = sub === "colors" ? "" : "colors")}>{t("Цвета...", "Colors...")}</button><button class="xp-btn" class:def={sub === "fonts"} onclick={() => (sub = sub === "fonts" ? "" : "fonts")}>{t("Шрифты...", "Fonts...")}</button><button class="xp-btn" class:def={sub === "langs"} onclick={() => (sub = sub === "langs" ? "" : "langs")}>{t("Языки...", "Languages...")}</button></div>
      {#if sub === "colors"}<div class="xp-group"><span class="lg">{t("Цвета", "Colors")}</span>{@render check(d.ownColors, t("Использовать мои цвета", "Use my colors"), () => toggle("ownColors"))}<div class="row"><label>{t("Текст", "Text")} <input type="color" bind:value={d.cText} disabled={!d.ownColors} /></label><label>{t("Фон", "Background")} <input type="color" bind:value={d.cBg} disabled={!d.ownColors} /></label><label>{t("Ссылки", "Links")} <input type="color" bind:value={d.cLink} disabled={!d.ownColors} /></label></div></div>
      {:else if sub === "fonts"}<div class="xp-group"><span class="lg">{t("Шрифт веб-страницы", "Web page font")}</span><div class="fonts">{#each [["", t("Как задал автор", "As the page says")], ["Times New Roman", "Times New Roman"], ["Arial", "Arial"], ["Georgia", "Georgia"], ["Courier New", "Courier New"]] as [v, l] (v)}{@render check(d.font === v, l, () => (d.font = v), true)}{/each}</div></div>
      {:else if sub === "langs"}<div class="xp-group"><span class="lg">{t("Языки", "Language Preference")}</span><p>{t("Некоторые веб-узлы предлагают содержимое на нескольких языках.", "Some Web sites offer content in multiple languages.")}</p>{@render check(d.page === "", t("Язык сайта", "Site language"), () => (d.page = ""), true)}<br />{@render check(d.page === "ru", "Русский [ru]", () => (d.page = "ru"), true)}<br />{@render check(d.page === "en", "English [en]", () => (d.page = "en"), true)}</div>{/if}
    {:else if tab === 1}
      <div class="zones">{#each ZONES as [z], i (i)}<button class:on={zone === i} onclick={() => (zone = i)}>{@html i === 3 ? IE_ICONS.stop : i === 2 ? IE_ICONS.lock : i === 1 ? IE_ICONS.home : IE_ICONS.zone}<span>{z}</span></button>{/each}</div>
      <p><b>{ZONES[zone][0]}</b><br />{ZONES[zone][1]}</p>
      <div class="xp-group"><span class="lg">{t("Уровень безопасности для этой зоны", "Security level for this zone")}</span>
        {#if zone === 0}<div class="lev"><input type="range" min="0" max="2" step="1" bind:value={d.level} aria-label={t("Уровень", "Level")} /><p><b>{LEVELS[d.level][0]}</b><br />{LEVELS[d.level][1]}</p></div><div class="row r"><button class="xp-btn" disabled={d.level === 1} onclick={() => (d.level = 1)}>{t("По умолчанию", "Default Level")}</button></div>
        {:else}<p>{[t("Средний-низкий", "Medium-low"), t("Низкий", "Low"), t("Высокий", "High")][zone - 1]}. {t("Узлов в этой зоне: 0. Страницы «Льдины» открываются в зоне Интернета.", "Sites in this zone: 0. Pages of The Floe open in the Internet zone.")}</p>{/if}
      </div>
    {:else if tab === 2}
      <div class="xp-group"><span class="lg">{t("Параметры", "Settings")}</span><p>{t("Передвиньте ползунок, чтобы выбрать уровень конфиденциальности для зоны Интернета.", "Move the slider to select a privacy setting for the Internet zone.")}</p><div class="lev"><input type="range" min="0" max="4" step="1" bind:value={d.privacy} aria-label={t("Уровень", "Level")} /><p><b>{PRIV[d.privacy][0]}</b><br />{PRIV[d.privacy][1]}</p></div><div class="row r"><button class="xp-btn" disabled={d.privacy === 2} onclick={() => (d.privacy = 2)}>{t("По умолчанию", "Default")}</button></div></div>
      <div class="xp-group"><span class="lg">{t("Файлы cookie", "Cookies")}</span><p>{t("Сохранено на этом компьютере", "Stored on this computer")}: {d.privacy === 4 ? 0 : cookies}</p></div>
    {:else if tab === 3}
      <div class="xp-group"><span class="lg">{t("Личные данные", "Personal information")}</span><p>{t("Автозаполнение запоминает то, что вы вводили раньше, и предлагает подходящие варианты.", "AutoComplete stores previous entries and suggests matches for you.")}</p><p>{t("Использовать автозаполнение для:", "Use AutoComplete for:")}</p>{@render check(d.complete, t("веб-адресов", "Web addresses"), () => toggle("complete"))}<div class="row r"><button class="xp-btn" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}>{t("Очистить список адресов", "Clear addresses")}</button></div></div>
    {:else if tab === 4}
      <div class="xp-group"><span class="lg">{t("Настройка удалённого доступа", "Dial-up settings")}</span><div class="lb">{@html IE_ICONS.zone} {t("Льдина (по умолчанию)", "The Floe (Default)")}</div>{@render check(d.dial === "never", t("Никогда не использовать", "Never dial a connection"), () => (d.dial = "never"), true)}<br />{@render check(d.dial === "always", t("Всегда использовать это подключение", "Always dial my default connection"), () => (d.dial = "always"), true)}</div>
      <div class="xp-group"><span class="lg">{t("Состояние", "Status")}</span><p>{t("Подключено. Страниц получено", "Connected. Pages received")}: {sim.visits.length}</p></div>
    {:else if tab === 5}
      <div class="xp-group"><span class="lg">{t("Службы Интернета", "Internet programs")}</span><dl><dt>{t("Редактор HTML:", "HTML editor:")}</dt><dd>{t("Блокнот", "Notepad")}</dd><dt>{t("Электронная почта:", "E-mail:")}</dt><dd>Outlook Express</dd><dt>{t("Журнал новостей:", "Newsgroups:")}</dt><dd>{t("Ледовые ведомости", "The Ice Gazette")}</dd></dl></div>
      <div class="row"><button class="xp-btn" onclick={() => { home = display(IE_DEF.home, false); note = t("Домашняя и поисковая страницы восстановлены. Нажмите «Применить».", "Home and search pages restored. Press Apply."); }}>{t("Сброс параметров...", "Reset Web Settings...")}</button><span>{note || t("Вернуть исходные домашнюю и поисковую страницы.", "Restore the default home and search pages.")}</span></div>
      {@render check(d.defCheck, t("Проверять, является ли Internet Explorer браузером по умолчанию", "Internet Explorer should check to see whether it is the default browser"), () => toggle("defCheck"))}
    {:else}
      <div class="adv"><b>{t("Параметры:", "Settings:")}</b><div class="tree">
        {#each ADV as [h, list] (h)}<strong>{h}</strong>{#each list as [k, l] (k)}<div>{@render check(!!d[k], l, () => toggle(k))}</div>{/each}{/each}
        <strong>{t("Подчёркивать ссылки", "Underline links")}</strong>{#each [["always", t("Всегда", "Always")], ["hover", t("При наведении", "Hover")], ["never", t("Никогда", "Never")]] as [v, l] (v)}<div>{@render check(d.underline === v, l, () => (d.underline = v as IeOpt["underline"]), true)}</div>{/each}
      </div><div class="row r"><button class="xp-btn" onclick={() => { const h = d.home; d = { ...IE_DEF, home: h }; }}>{t("Восстановить значения по умолчанию", "Restore Defaults")}</button></div></div>
    {/if}
  </div>
  <div class="row r"><button class="xp-btn def" onclick={() => { apply(); onclose(); }}>OK</button><button class="xp-btn" onclick={onclose}>{t("Отмена", "Cancel")}</button><button class="xp-btn" disabled={!dirty} onclick={apply}>{t("Применить", "Apply")}</button></div>
</div>

<style>
  .io { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 8px; font: 11px/1.350 Tahoma, Verdana, sans-serif; }
  .tabs { display: flex; flex-wrap: wrap; margin-bottom: -9px; padding: 0 2px; z-index: 1; } .tabs button { border: 1px solid #919b9c; border-bottom: 0; border-radius: 3px 3px 0 0; background: linear-gradient(#fff, #ecebe5); font: inherit; color: #000; padding: 3px 5px; margin-top: 2px; cursor: default; } .tabs button.on { margin: 0 -1px; padding: 2px 6px 5px; border-top: 3px solid #ffc73c; background: #fcfcfe; } .tabs button:hover:not(.on) { border-top: 2px solid #ffc73c; padding-top: 2px; }
  .sheet { flex: 1; min-height: 0; overflow: auto; background: #fcfcfe; border: 1px solid #919b9c; padding: 8px 10px; } p { margin: 2px 0 7px; } .row { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; } .r { justify-content: flex-end; } .c { justify-content: center; margin-top: 10px; } .sp { flex: 1; } .rowf { display: flex; align-items: center; gap: 6px; margin-bottom: 8px; } .rowf input { flex: 1; min-width: 0; } .n { width: 46px; } .xp-group { margin: 12px 0 0; } .xp-group > .lg { background: #fcfcfe; }
  .fonts { display: grid; grid-template-columns: 1fr 1fr; } .zones { display: grid; grid-template-columns: repeat(4, 1fr); border: 1px solid #7f9db9; background: #fff; padding: 6px; margin-bottom: 8px; } .zones button { display: flex; flex-direction: column; align-items: center; gap: 5px; border: 0; background: none; font: inherit; cursor: default; padding: 4px; } .zones :global(svg) { width: 30px; height: 30px; } .zones .on span { background: #316ac5; color: #fff; padding: 0 2px; }
  .lev { display: flex; gap: 12px; align-items: center; } .lev input { writing-mode: vertical-lr; direction: rtl; height: 88px; width: 22px; accent-color: #3da63a; } .lev p { flex: 1; } .lb { display: flex; align-items: center; gap: 6px; border: 1px solid #7f9db9; background: #fff; padding: 5px; margin: 0 0 8px; } dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; margin: 0; } dd { margin: 0; border: 1px solid #7f9db9; background: #fff; padding: 2px 5px; }
  .adv { display: flex; flex-direction: column; gap: 6px; min-height: 100%; } .tree { flex: 1; border: 1px solid #7f9db9; background: #fff; padding: 6px 8px; } .tree strong { display: block; margin: 5px 0 2px; } .tree div { padding-left: 16px; }
  :global(.compact) .tabs button { min-height: 38px; flex: 1 1 22%; }
</style>
