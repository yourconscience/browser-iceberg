<!--
  qutebrowser's internal pages, plain documents like the real ones: qute://help (quick start, the
  live key table, commands), qute://settings (an editable table), qute://history, qute://bookmarks,
  qute://version and qute://log. "#name" in the address scrolls to that row.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Qute } from "./core.svelte";
  import { CMDS, KEYGROUPS, OPTS, BINDS, optOf, type Opt } from "./tables";

  let { q }: { q: Qute } = $props();
  const sim = $derived(q.sim);
  const T = (ru: string, en: string) => sim.t(ru, en);
  const path = $derived(q.inner() ?? "");
  const page = $derived(path.split("#")[0]);
  const hash = $derived(path.split("#")[1] ?? "");
  let el = $state<HTMLDivElement>();
  let filter = $state("");
  let hq = $state("");

  $effect(() => { page; untrack(() => { if (el) el.scrollTop = 0; }); });
  $effect(() => {
    const h = hash; page; q.clock;
    if (!h) return;
    requestAnimationFrame(() => el?.querySelector(`[data-id="${CSS.escape(h)}"]`)?.scrollIntoView({ block: h === "keys" ? "start" : "center" }));
  });

  // The viewport highlights its own page; internal pages bring the same search with them.
  $effect(() => {
    const f = sim.find, H = (globalThis as any).Highlight, reg = (CSS as any).highlights as Map<string, unknown> | undefined;
    reg?.delete("sim-find"); reg?.delete("sim-find-cur");
    if (!f?.q || !el || !reg || !H) return;
    page;
    const s = f.q.toLowerCase(), out: Range[] = [], w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let n = w.nextNode(); n; n = w.nextNode()) { const t = n.textContent!.toLowerCase(); for (let i = t.indexOf(s); i >= 0; i = t.indexOf(s, i + s.length)) { const r = document.createRange(); r.setStart(n, i); r.setEnd(n, i + s.length); out.push(r); } }
    if (f.count !== out.length) f.count = out.length;
    if (!out.length) return;
    const cur = out[Math.min(f.index, out.length - 1)];
    reg.set("sim-find", new H(...out)); reg.set("sim-find-cur", new H(cur));
    cur.startContainer.parentElement?.scrollIntoView({ block: "center" });
  });

  const opts = $derived(OPTS.filter((o) => (o.n + T(o.ru, o.en)).toLowerCase().includes(filter.trim().toLowerCase())));
  function put(o: Opt, e: Event) { const i = e.currentTarget as HTMLInputElement; if (i.value === q.get(o.n)) return; if (!q.set(o.n, i.value)) i.value = q.get(o.n); }
  const days = $derived.by(() => { const w = hq.trim().toLowerCase(), m = new Map<string, typeof sim.visits>(); for (const v of [...sim.visits].reverse()) { if (w && !(v.title + v.url).toLowerCase().includes(w)) continue; const d = q.stamp(v.at).slice(0, 10); m.set(d, [...(m.get(d) ?? []), v]); } return [...m]; });
  const cmdOf = (k: string) => { const c = (q.binds[k] ?? "").replace(/^cmd-set-text (-s )?/, ""); return c; };
  const says = (k: string) => {
    const c = q.binds[k] ?? "", m: Record<string, [string, string]> = {
      "cmd-set-text :": ["Ввести команду", "Type a command"], "cmd-set-text /": ["Искать вниз", "Search forward"], "cmd-set-text ?": ["Искать вверх", "Search backward"], "cmd-set-text -s :open": ["Открыть адрес", "Open a URL"], "cmd-set-text -s :open -t": ["Открыть в новой вкладке", "Open in a new tab"], "cmd-set-text -s :open -b": ["Открыть в фоновой вкладке", "Open in a background tab"], "cmd-set-text :open {url}": ["Править текущий адрес", "Edit the current URL"],
      "hint all tab": ["Открыть ссылку в новой вкладке", "Open a link in a new tab"], "hint all tab-bg": ["Открыть ссылку в фоне", "Open a link in the background"], "hint links yank": ["Скопировать адрес ссылки", "Copy a link's address"], "hint links fill": ["Перенести ссылку в :open", "Put a link into :open"], "hint inputs --first": ["К первому полю ввода", "Focus the first input field"], hint: ["Подписать ссылки буквами", "Label the links with letters"],
      "open -t": ["Новая вкладка", "New tab"], "open {clipboard}": ["Открыть адрес из буфера", "Open the URL in the clipboard"], "back -t": ["Назад в новой вкладке", "Back in a new tab"], "tab-move +": ["Передвинуть вкладку вправо", "Move the tab right"], "cmd-set-text -s :tab-focus": ["Перейти к вкладке", "Focus a tab"], "scroll down": ["Вниз", "Scroll down"], "scroll up": ["Вверх", "Scroll up"], "scroll-to-perc 0": ["К началу страницы", "Scroll to the top"], "scroll-to-perc": ["К концу страницы", "Scroll to the bottom"], "scroll-page 0 0.5": ["На полэкрана вниз", "Half a page down"], "scroll-page 0 -0.5": ["На полэкрана вверх", "Half a page up"],
      "cmd-set-text -s :quickmark-load": ["Открыть быструю закладку", "Load a quickmark"], "cmd-set-text -s :bookmark-load": ["Открыть закладку", "Load a bookmark"], yank: ["Скопировать адрес", "Copy the URL"], "yank title": ["Скопировать заголовок", "Copy the title"], zoom: ["Обычный масштаб", "Reset the zoom"], "mode-enter insert": ["Режим вставки", "Enter insert mode"], "mode-enter passthrough": ["Режим passthrough", "Enter passthrough mode"], set: ["Страница настроек", "Open the settings"], "cmd-set-text -s :set": ["Изменить настройку", "Set an option"], "cmd-set-text -s :bind": ["Назначить клавишу", "Bind a key"], "tab-focus 1": ["К вкладке 1 (и так до 8)", "Focus tab 1 (and so on up to 8)"],
    };
    if (m[c]) return T(...m[c]);
    const d = CMDS.find((x) => x[0] === c.split(" ")[0]);
    return d ? T(d[1], d[2]) : c;
  };
  const own = $derived(Object.keys(q.binds).filter((k) => q.binds[k] !== BINDS[k]));
  const extra = $derived([...q.log].reverse());
</script>

{#snippet keyrow(k: string)}{#if q.binds[k]}<tr class:own={own.includes(k)}><td class="k"><kbd>{k}</kbd></td><td>{says(k)}</td><td class="c"><code>:{cmdOf(k).replace(/^:/, "")}</code></td></tr>{/if}{/snippet}

<div class="qp" class:dark={q.get("colors.webpage.preferred_color_scheme") === "auto" ? sim.dark : q.get("colors.webpage.preferred_color_scheme") === "dark"} bind:this={el} style:--z={sim.zoom}><div class="in">
  {#if page === "settings"}
    <h1>{T("Настройки qutebrowser", "qutebrowser settings")}</h1>
    <p>{T("Любую строку можно поменять и командой", "Every row can also be changed with the command")} <code>:set {T("имя значение", "name value")}</code>. {T("Изменения действуют сразу.", "Changes apply at once.")}</p>
    <p><input class="f" type="search" bind:value={filter} placeholder={T("Фильтр, например tabs", "Filter, e.g. tabs")} aria-label={T("Фильтр настроек", "Filter settings")} /></p>
    <table class="set"><thead><tr><th>{T("Настройка", "Setting")}</th><th>{T("Значение", "Value")}</th></tr></thead><tbody>
      {#each opts as o (o.n)}<tr class:hit={hash === o.n} class:own={q.conf[o.n] !== undefined} data-id={o.n}>
        <td><code>{o.n}</code><p>{T(o.ru, o.en)} {#if q.conf[o.n] !== undefined}<button class="lk" onclick={() => { q.unset(o.n); q.info(`${o.n} = ${o.d}`); }}>{T(`Вернуть: ${o.d}`, `Reset to ${o.d}`)}</button>{/if}</p></td>
        <td class="v">{#if o.t === "bool" || o.t === "enum"}<select value={q.get(o.n)} onchange={(e) => q.set(o.n, e.currentTarget.value)} aria-label={o.n}>{#each o.v ?? ["true", "false"] as v}<option>{v}</option>{/each}</select>{:else}<input value={q.get(o.n)} onchange={(e) => put(o, e)} onkeydown={(e) => { if (e.key === "Enter") put(o, e); }} spellcheck="false" autocapitalize="off" aria-label={o.n} />{/if}</td>
      </tr>{:else}<tr><td colspan="2">{T("Такой настройки нет", "No such setting")}</td></tr>{/each}
    </tbody></table>
  {:else if page === "history"}
    <h1>{T("История", "Browsing history")}</h1>
    <p class="bar"><input class="f" type="search" bind:value={hq} placeholder={T("Искать в истории", "Filter history")} aria-label={T("Искать в истории", "Filter history")} /> {#if sim.visits.length}<button onclick={() => q.run("history-clear")}>{T("Очистить историю", "Clear history")}</button>{/if}</p>
    {#each days as [d, list] (d)}
      <h2>{d}</h2>
      <table class="hist"><tbody>{#each list as v (v.url)}<tr><td class="tm">{q.stamp(v.at).slice(11)}</td><td><a href={v.url} title={q.show(v.url)}>{v.title}</a> <span class="host">{v.url.split("/")[0]}</span></td><td class="del"><button class="lk" onclick={() => { sim.visits = sim.visits.filter((x) => x.url !== v.url); }} aria-label={T(`Удалить из истории: ${v.title}`, `Delete from history: ${v.title}`)}>{T("удалить", "delete")}</button></td></tr>{/each}</tbody></table>
    {:else}<p>{sim.visits.length ? T("Ничего не найдено.", "Nothing found.") : T("История пуста. Откройте страницу: нажмите o и введите home.ice.", "No history yet. Open a page: press o and type home.ice.")}</p>{/each}
  {:else if page === "bookmarks"}
    <h1>{T("Быстрые закладки", "Quickmarks")}</h1>
    <table class="hist"><tbody>{#each Object.entries(q.quick) as [n, u] (n)}<tr><td class="tm"><b>{n}</b></td><td><a href={u}>{q.show(u)}</a></td><td class="del"><button class="lk" onclick={() => q.run("quickmark-del " + n)} aria-label={T(`Удалить: ${n}`, `Delete: ${n}`)}>{T("удалить", "delete")}</button></td></tr>{:else}<tr><td>{T("Пусто. Сохраните страницу клавишей m.", "None yet. Save a page with m.")}</td></tr>{/each}</tbody></table>
    <h1>{T("Закладки", "Bookmarks")}</h1>
    <table class="hist"><tbody>{#each sim.bookmarks as m (m.url)}<tr><td><a href={m.url}>{m.title}</a> <span class="host">{q.show(m.url)}</span></td><td class="del"><button class="lk" onclick={() => q.run("bookmark-del " + m.url)} aria-label={T(`Удалить: ${m.title}`, `Delete: ${m.title}`)}>{T("удалить", "delete")}</button></td></tr>{:else}<tr><td>{T("Пусто. Добавьте страницу клавишей M.", "None yet. Add a page with M.")}</td></tr>{/each}</tbody></table>
  {:else if page === "version"}
    <h1>{sim.b.sim.ver}</h1>
    <table class="set ver"><tbody>
      <tr><td>{T("Автор", "Author")}</td><td>Florian Bruhin</td></tr>
      <tr><td>{T("Начат", "Started")}</td><td>2014</td></tr>
      <tr><td>{T("Движок страниц", "Backend")}</td><td>QtWebEngine (Blink)</td></tr>
      <tr><td>{T("Написан на", "Written in")}</td><td>Python, Qt</td></tr>
      <tr><td>{T("Вкладок открыто", "Open tabs")}</td><td>{sim.tabs.length}</td></tr>
      <tr><td>{T("Изменённых настроек", "Changed settings")}</td><td>{Object.keys(q.conf).length}</td></tr>
      <tr><td>{T("Назначенных клавиш", "Key bindings")}</td><td>{Object.keys(q.binds).length}</td></tr>
    </tbody></table>
    <p><button onclick={() => sim.info()}>{T("Карточка браузера на айсберге", "This browser's card on the iceberg")}</button></p>
  {:else if page === "log"}
    <h1>{T("Журнал сообщений", "Log")}</h1>
    <table class="hist"><tbody>{#each extra as m (m.id)}<tr class="l-{m.lvl}"><td class="tm">{q.stamp(m.at).slice(11)}</td><td class="lv">{m.lvl}</td><td>{m.t}</td></tr>{:else}<tr><td>{T("Сообщений ещё не было.", "No messages so far.")}</td></tr>{/each}</tbody></table>
  {:else if page === "help"}
    <h1>{T("Справка qutebrowser", "qutebrowser help")}</h1>
    <p class="nav"><a href="qute://help#keys">{T("Клавиши", "Keys")}</a> <a href="qute://help#commands">{T("Команды", "Commands")}</a> <a href="qute://settings">{T("Настройки", "Settings")}</a> <a href="qute://history">{T("История", "History")}</a> <a href="qute://bookmarks">{T("Закладки", "Bookmarks")}</a> <a href="qute://version">{T("Версия", "Version")}</a></p>
    <h2>{T("Быстрый старт", "Quick start")}</h2>
    <ul>
      <li>{T("Нажмите", "Press")} <kbd>o</kbd>{T(", введите адрес или слова для поиска, затем Enter.", ", type an address or search words, then Enter.")} <kbd>O</kbd> {T("делает то же в новой вкладке.", "does the same in a new tab.")}</li>
      <li><kbd>f</kbd> {T("подписывает ссылки буквами: наберите их, и ссылка откроется.", "labels links with letters: type them to follow the link.")} <a href="home.ice/">{T("Попробуйте на Льдине", "Try it on The Floe")}</a>.</li>
      <li><kbd>H</kbd> {T("и", "and")} <kbd>L</kbd>{T(": назад и вперёд.", ": back and forward.")} <kbd>J</kbd> {T("и", "and")} <kbd>K</kbd>{T(": следующая и предыдущая вкладка.", ": next and previous tab.")} <kbd>d</kbd> {T("закрывает вкладку,", "closes a tab,")} <kbd>u</kbd> {T("возвращает её.", "brings it back.")}</li>
      <li><kbd>i</kbd> {T("или щелчок по полю: режим вставки, можно печатать.", "or a click into a field: insert mode, you can type.")} <kbd>Escape</kbd> {T("возвращает в обычный режим.", "goes back to normal mode.")}</li>
      <li><kbd>:</kbd> {T("открывает командную строку. Tab выбирает подсказку.", "opens the command line. Tab selects a completion.")}</li>
    </ul>
    <h2 data-id="keys">{T("Таблица клавиш", "Key table")}</h2>
    <div class="cols">{#each KEYGROUPS as [ru, en, ks]}<table class="keys"><thead><tr><th colspan="3">{T(ru, en)}</th></tr></thead><tbody>{#each ks as k (k)}{@render keyrow(k)}{/each}</tbody></table>{/each}
      {#if own.length}<table class="keys"><thead><tr><th colspan="3">{T("Ваши клавиши", "Your bindings")}</th></tr></thead><tbody>{#each own as k (k)}{@render keyrow(k)}{/each}</tbody></table>{/if}</div>
    <h2 data-id="commands">{T("Команды", "Commands")}</h2>
    <table class="set cmds"><tbody>{#each CMDS as c (c[0])}<tr data-id={c[0]} class:hit={hash === c[0]}><td><code>:{c[0]}</code></td><td>{T(c[1], c[2])}</td></tr>{/each}</tbody></table>
  {:else}
    <h1>{T("Нет такой страницы", "No such page")}</h1>
    <p>{T("Адрес", "The address")} <code>qute://{path}</code> {T("не найден. Есть", "was not found. There are")} <a href="qute://help">help</a>, <a href="qute://settings">settings</a>, <a href="qute://history">history</a>, <a href="qute://bookmarks">bookmarks</a>, <a href="qute://version">version</a>.</p>
  {/if}
</div></div>

<style>
  .qp { --bg: #fff; --ink: #1a1a1a; --dim: #6a6a6a; --line: #b9b9b9; --th: #dcdcdc; --alt: #f3f3f3; --lk: #0b57d0; --hit: #fff3b0; height: 100%; overflow: auto; background: var(--bg); color: var(--ink); font: 14px/1.45 "Arimo", "Liberation Sans", Arial, sans-serif; container-type: inline-size; }
  .qp.dark { --bg: #1b1b1d; --ink: #e6e6e6; --dim: #a2a2a6; --line: #4a4a4e; --th: #333337; --alt: #242427; --lk: #8ab4f8; --hit: #4d4413; color-scheme: dark; }
  .in { max-width: 1180px; margin: 0 auto; padding: 18px 24px 60px; zoom: var(--z); }
  h1 { margin: 6px 0 12px; font-size: 25px; line-height: 1.2; } h2 { margin: 26px 0 10px; font-size: 18px; } p { margin: 8px 0; }
  a { color: var(--lk); } code, kbd, .tm, input, select { font-family: "DejaVu Sans Mono", "Adwaita Mono", ui-monospace, Menlo, Consolas, monospace; font-size: .93em; }
  kbd { display: inline-block; padding: 0 6px; border: 1px solid var(--line); border-radius: 3px; background: var(--alt); line-height: 1.5; white-space: nowrap; }
  ul { margin: 0; padding-left: 20px; } li { margin: 6px 0; }
  table { width: 100%; border-collapse: collapse; } td { vertical-align: top; }
  .set { border: 1px solid var(--line); } .set th { background: var(--th); text-align: left; } .set th, .set td { border: 1px solid var(--line); padding: 4px 8px; } .set tbody tr:nth-child(even) { background: var(--alt); } .set td > p { margin: 1px 0 2px; color: var(--dim); font-size: 12.5px; } .v { width: 30%; } .own code, .own kbd { font-weight: 700; } .set tbody tr.hit { background: var(--hit); }
  input, select, button { color: inherit; } input, select { box-sizing: border-box; width: 100%; height: 28px; padding: 0 6px; border: 1px solid var(--line); border-radius: 2px; background: var(--bg); } .f { max-width: 340px; }
  button { min-height: 28px; padding: 2px 12px; border: 1px solid var(--line); border-radius: 3px; background: var(--alt); font: inherit; font-size: 13px; } button:hover { background: var(--th); } .lk { min-height: 0; padding: 0; border: 0; background: none !important; color: var(--lk); text-decoration: underline; font-size: 12.5px; }
  .nav { display: flex; flex-wrap: wrap; gap: 4px 18px; } .bar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; } .bar .f { flex: 0 1 340px; }
  .hist td { padding: 4px 8px 4px 0; border-bottom: 1px solid var(--alt); } .tm { width: 1%; white-space: nowrap; color: var(--dim); } .host { color: var(--dim); font-size: 12.5px; overflow-wrap: anywhere; } .del { width: 1%; white-space: nowrap; text-align: right; } .lv { width: 1%; color: var(--dim); } .l-error .lv { color: #d22; } .l-warning .lv { color: #d97700; }
  .cols { display: grid; grid-template-columns: repeat(auto-fit, minmax(330px, 1fr)); gap: 16px; align-items: start; } .keys th { padding: 4px 8px; background: var(--th); text-align: left; font-size: 13px; } .keys td { padding: 3px 8px 3px 0; border-bottom: 1px solid var(--alt); font-size: 13px; } .k { width: 1%; white-space: nowrap; } .keys .c { text-align: right; color: var(--dim); font-size: 12px; overflow-wrap: anywhere; }
  .cmds td:first-child { width: 1%; white-space: nowrap; } .ver { max-width: 560px; } .ver td:first-child { width: 45%; color: var(--dim); }
  @container (max-width: 560px) { .in { padding: 12px 14px 40px; } .v { width: 42%; } .set code { overflow-wrap: anywhere; } input, select { height: 40px; font-size: 16px; } button:not(.lk) { min-height: 40px; } .lk { padding: 8px 0; } .keys .c { display: none; } .cols { grid-template-columns: 1fr; } h1 { font-size: 21px; } .nav a { padding: 8px 0; } }
</style>
