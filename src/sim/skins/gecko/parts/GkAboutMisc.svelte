<!--
  The smaller built-in pages: the HTTPS-Only warning, the private window's new tab, about:robots,
  troubleshooting information, the task manager, saved passwords, Pale Moon's logo page and the
  about:home of the Australis years.
-->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { hostOf, EXT_INFO } from "../gecko.svelte";
  import { field } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import { hasSession, restoreSession } from "../gkmenus";
  import GkIcon from "./GkIcon.svelte";
  import GkFav from "./GkFav.svelte";
  let { gk, route }: { gk: Gk; route: string } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  // svelte-ignore state_referenced_locally
  const N = gk.brand.name;
  let q = $state("");
  const search = (e: SubmitEvent) => { e.preventDefault(); if (q.trim()) sim.go(q); };

  let again = $state(0);

  // ---------- support ----------
  const support = $derived.by(() => [
    [T("Сведения о приложении", "Application Basics"), [
      [T("Имя", "Name"), N], [T("Версия", "Version"), gk.b.sim.ver], [T("Движок", "Engine"), field(gk.b, "eng", sim.lang)],
      [T("Операционная система", "OS"), { win: "Windows 11", linux: "Linux", mac: "macOS" }[gk.brand.os]], [T("Окна", "Windows"), String(1 + gk.wins.length)], [T("Вкладки", "Tabs"), String(sim.tabs.length)],
      [T("Режим устранения неполадок", "Troubleshoot Mode"), gk.troubleshoot ? T("да", "true") : T("нет", "false")],
    ]],
    [T("Дополнения", "Add-ons"), Object.keys(gk.ext).filter((k) => EXT_INFO[k]).map((k) => [EXT_INFO[k].name, gk.ext[k] ? T("включено", "enabled") : T("отключено", "disabled")])],
    [T("Важные изменённые настройки", "Important Modified Preferences"), Object.keys(gk.prefs).filter((k) => gk.prefs[k] !== gk.defaults[k]).map((k) => [k, String(gk.prefs[k])])],
    [T("Возможности страницы", "Graphics and Features"), Object.entries(sim.caps).filter(([k]) => ["img", "js", "css", "css3", "webfont", "dark"].includes(k)).map(([k, v]) => [{ img: T("Изображения", "Images"), js: "JavaScript", css: "CSS", css3: "CSS 3", webfont: T("Веб-шрифты", "Web fonts"), dark: T("Тёмные страницы", "Dark pages") }[k] ?? k, v ? T("да", "on") : T("нет", "off")])],
  ] as [string, string[][]][]);
  function copySupport() {
    navigator.clipboard?.writeText(support.map(([h, r]) => h + "\n" + r.map((x) => "  " + x.join(": ")).join("\n")).join("\n\n")).catch(() => {});
    gk.say(T("Сведения скопированы в буфер обмена.", "Text copied to clipboard."));
  }
  function refresh() {
    const act = () => { for (const k of Object.keys(gk.prefs)) gk.resetPref(k); gk.setTheme("auto"); gk.resetBar(); gk.say(T(`${N} обновлён: настройки вернулись к исходным.`, `${N} was refreshed: settings are back to defaults.`)); };
    sim.confirm(T(`Вернуть ${N} к исходным настройкам? Закладки сохранятся.`, `Restore ${N} to its default settings? Your bookmarks will be kept.`), act, { title: T(`Очистить ${N}`, `Refresh ${N}`), icon: "question" });
  }

  // ---------- task manager ----------
  let tickN = $state(0);
  $effect(() => { if (route !== "processes") return; const id = setInterval(() => tickN++, 1500); return () => clearInterval(id); });
  let sortBy = $state<"name" | "mem" | "cpu">("mem");
  const procs = $derived.by(() => {
    tickN;
    const rows = sim.tabs.map((t, i) => {
      const len = (t.page?.html.length ?? 0) / 1024;
      return { key: "t" + t.id, i, name: gk.titleOf(t), url: t.h[t.i] ?? "", mem: Math.round(28 + len * 1.7 + t.h.length), cpu: t.busy ? 18 : Math.round(((Math.sin(tickN * 1.7 + t.id * 2.1) + 1) / 2) * (i === sim.ti ? 14 : 3)) / 10 };
    });
    const ext = Object.keys(gk.ext).filter((k) => gk.ext[k]).length;
    const all = [{ key: "main", i: -1, name: N, url: "", mem: 180 + sim.tabs.length * 4, cpu: Math.round((Math.sin(tickN) + 1.4) * 8) / 10 }, ...(ext ? [{ key: "ext", i: -2, name: T(`Расширения (${ext})`, `Extensions (${ext})`), url: "", mem: 34 + ext * 22, cpu: 0.1 }] : []), ...rows];
    return all.sort((a, b) => (sortBy === "name" ? a.name.localeCompare(b.name) : b[sortBy] - a[sortBy]));
  });

  // ---------- passwords (kept in this browser only) ----------
  interface Login { id: number; site: string; user: string; pass: string }
  let logins = $state<Login[]>(sim.getState("gk.logins", []));
  const keep = () => sim.setState("gk.logins", logins);
  let selId = $state<number | null>(null);
  let form = $state<Login | null>(null);
  let show = $state(false);
  let lq = $state("");
  const found = $derived(logins.filter((l) => (l.site + l.user).toLowerCase().includes(lq.trim().toLowerCase())));
  const cur = $derived(form ?? logins.find((l) => l.id === selId) ?? null);
  function saveLogin() {
    if (!form || !form.site.trim() || !form.pass) return;
    const f = { ...form, site: form.site.trim().replace(/^https?:\/\//, "") };
    if (f.id) logins = logins.map((l) => (l.id === f.id ? f : l)); else { f.id = Date.now(); logins = [...logins, f]; }
    selId = f.id; form = null; keep();
  }
  function gen() { const c = "abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789"; const r = crypto.getRandomValues(new Uint32Array(15)); if (form) form.pass = Array.from(r, (n) => c[n % c.length]).join(""); show = true; }
  const copy = (s: string, what: string) => { navigator.clipboard?.writeText(s).catch(() => {}); gk.say(what); };

  const hostNow = $derived(hostOf(sim.url));
</script>

{#if route === "httpsonly"}
  <div class="gk-ic mid">
    <div class="box">
      <GkIcon n="warning" size="56px" class="w" />
      <h1>{T("Безопасный сайт недоступен", "Secure Site Not Available")}</h1>
      <p>{T("Вы включили режим «Только HTTPS» для большей безопасности, а версия HTTPS сайта", "You’ve enabled HTTPS-Only Mode for enhanced security, and a HTTPS version of")} <b>{hostNow}</b> {T("недоступна.", "is not available.")}</p>
      <h2>{T("В чём может быть причина?", "What could be causing this?")}</h2>
      <p>{T("Скорее всего, сайт просто не поддерживает HTTPS: он сделан в 1997 году. Если вы решите открыть его, не вводите пароли, адреса почты и номера карт.", "Most likely, the website simply does not support HTTPS: it dates from 1997. If you decide to visit it, do not enter passwords, emails, or credit card details.")}</p>
      <div class="bt"><button class="ic-btn" onclick={() => gk.setSite(hostNow, "http", true)}>{T("Продолжить на HTTP-сайт", "Continue to HTTP Site")}</button><button class="ic-btn primary" onclick={() => (sim.canBack ? sim.back() : sim.home())}>{T("Вернуться (рекомендуется)", "Go Back (Recommended)")}</button></div>
    </div>
  </div>

{:else if route === "privatebrowsing"}
  <div class="pb">
    <div class="pb-in">
      <div class="pl">{@html mark(gk.b)}<b>{N}</b><span class="m"><GkIcon n="mask" size="34px" /></span></div>
      <form onsubmit={search}><GkIcon n="magnifying-glass" size="18px" /><input bind:value={q} placeholder={T("Искать в Ледорубе или ввести адрес", "Search with Icepick or enter address")} aria-label={T("Поиск", "Search")} /></form>
      <div class="pc">
        <GkIcon n="mask" size="26px" />
        <div><b>{T("Никаких следов на этом устройстве", "Leave no traces on this device")}</b><p>{T(`${N} удаляет историю поиска и посещений, когда вы закрываете все приватные окна. Это не делает вас анонимным.`, `${N} deletes your search and browsing history when you close all your private windows. This doesn’t make you anonymous.`)}</p>
          <button class="lk" onclick={() => sim.go("search.ice/?q=" + encodeURIComponent(T("приватный", "private")))}>{T("Кто может видеть мои действия?", "Who might be able to see my activity?")}</button></div>
      </div>
    </div>
  </div>

{:else if route === "robots"}
  <div class="gk-ic mid rb">
    <div class="box">
      <GkIcon n="robot" size="120px" />
      <div><h1>{again > 1 ? T("Пожалуйста, не нажимайте больше эту кнопку.", "Please do not press this button again.") : T("Добро пожаловать, люди!", "Welcome Humans!")}</h1>
        <p>{T("Мы пришли к вам с миром и доброй волей!", "We have come to visit you in peace and with goodwill!")}</p>
        <ul><li>{T("Робот не может причинить вред человеку или своим бездействием допустить, чтобы человеку был причинён вред.", "Robots may not injure a human being or, through inaction, allow a human being to come to harm.")}</li>
          <li>{T("Роботы видели такое, во что вы, люди, просто не поверите.", "Robots have seen things you people wouldn’t believe.")}</li><li>{T("Роботы: ваши пластиковые друзья, с которыми весело.", "Robots are Your Plastic Pal Who’s Fun To Be With.")}</li><li>{T("У роботов блестящие металлические зады, которые кусать не следует.", "Robots have shiny metal posteriors which should not be bitten.")}</li></ul>
        {#if again < 3}<button class="ic-btn primary" onclick={() => again++}>{again ? T("Попробовать снова", "Try Again") : T("Попробовать", "Try Again")}</button>{:else}<p class="ic-muted">{T("И у них есть план.", "And they have a plan.")}</p>{/if}</div>
    </div>
  </div>

{:else if route === "support"}
  <div class="gk-ic sp">
    <div class="side ic-card"><b>{T(`Наведите порядок в ${N}`, `Give ${N} a tune up`)}</b><button class="ic-btn" onclick={refresh}>{T(`Очистить ${N}...`, `Refresh ${N}...`)}</button>
      <b>{T("Найдите причину проблемы", "Diagnose issues")}</b><button class="ic-btn" onclick={() => { gk.troubleshoot = !gk.troubleshoot; gk.say(gk.troubleshoot ? T("Расширения и темы временно отключены.", "Extensions and themes are off for now.") : T("Расширения и темы снова включены.", "Extensions and themes are back on.")); }}>{gk.troubleshoot ? T("Выключить режим устранения неполадок", "Turn off Troubleshoot Mode") : T("Режим устранения неполадок...", "Troubleshoot Mode...")}</button>
      <b>{T("Кэш запуска", "Startup cache")}</b><button class="ic-btn" onclick={() => { gk.say(T("Кэш запуска очищен, страница загружена заново.", "Startup cache cleared, page reloaded.")); sim.reload(); }}>{T("Очистить кэш запуска...", "Clear startup cache...")}</button></div>
    <h1>{T("Информация для решения проблем", "Troubleshooting Information")}</h1>
    <p class="ic-muted">{T("Эта страница содержит техническую информацию, которая помогает решать проблемы.", "This page contains technical information that might be useful when you’re trying to solve a problem.")}</p>
    <button class="ic-btn" onclick={copySupport}>{T("Копировать текст в буфер обмена", "Copy text to clipboard")}</button>
    {#each support as [h, rows] (h)}
      <h2>{h}</h2>
      <table><tbody>{#each rows as r (r[0])}<tr><th>{r[0]}</th><td>{r[1]}</td></tr>{:else}<tr><td colspan="2" class="ic-muted">{T("пусто", "none")}</td></tr>{/each}</tbody></table>
    {/each}
  </div>

{:else if route === "processes"}
  <div class="gk-ic pr0">
    <table class="pt"><thead><tr><th><button onclick={() => (sortBy = "name")}>{T("Имя", "Name")}{sortBy === "name" ? " ▾" : ""}</button></th><th><button onclick={() => (sortBy = "mem")}>{T("Память", "Memory")}{sortBy === "mem" ? " ▾" : ""}</button></th><th><button onclick={() => (sortBy = "cpu")}>CPU{sortBy === "cpu" ? " ▾" : ""}</button></th><th></th></tr></thead>
      <tbody>{#each procs as p (p.key)}
        <tr ondblclick={() => p.i >= 0 && sim.switchTab(p.i)}><td><span class="pn">{#if p.i >= 0}<GkFav {gk} url={p.url} />{:else}<GkIcon n={p.i === -1 ? "browser" : "puzzle-piece"} />{/if}{p.name}</span></td><td>{p.mem} MB</td><td>{p.cpu > 0 ? p.cpu.toFixed(1) + "%" : T("простаивает", "idle")}</td>
          <td>{#if p.i >= 0}<button class="kx" onclick={() => gk.closeTab(p.i)} title={T("Закрыть вкладку", "Close tab")} aria-label={T("Закрыть вкладку", "Close tab") + ": " + p.name}><GkIcon n="x" /></button>{/if}</td></tr>
      {/each}</tbody></table>
    <p class="ic-muted">{T("Двойной щелчок по строке открывает вкладку.", "Double-click a row to switch to that tab.")}</p>
  </div>

{:else if route === "logins"}
  <div class="gk-ic lg">
    <aside>
      <label class="lf"><GkIcon n="magnifying-glass" /><input bind:value={lq} placeholder={T("Поиск паролей", "Search Passwords")} aria-label={T("Поиск паролей", "Search Passwords")} /></label>
      <div class="lh"><span>{T(`Паролей: ${found.length}`, `${found.length} password${found.length === 1 ? "" : "s"}`)}</span><button class="ic-btn small" onclick={() => { form = { id: 0, site: "", user: "", pass: "" }; show = false; }}><GkIcon n="plus" /> {T("Добавить", "Add")}</button></div>
      {#each found as l (l.id)}<button class="li" class:on={cur?.id === l.id} onclick={() => { form = null; selId = l.id; show = false; }}><GkFav {gk} url={l.site} size={20} /><span><b>{l.site}</b><small>{l.user || T("(без имени)", "(no username)")}</small></span></button>{/each}
    </aside>
    <main>
      {#if form}
        <h1>{form.id ? form.site : T("Новый пароль", "Create New Password")}</h1>
        <form onsubmit={(e) => { e.preventDefault(); saveLogin(); }}>
          <label>{T("Адрес сайта", "Website address")}<input class="ic-field" bind:value={form.site} placeholder="penguin.ice" /></label>
          <label>{T("Имя пользователя", "Username")}<input class="ic-field" bind:value={form.user} placeholder="name@mail.ice" /></label>
          <label>{T("Пароль", "Password")}<span class="pw"><input class="ic-field" type={show ? "text" : "password"} bind:value={form.pass} /><button type="button" class="ic-btn" onclick={() => (show = !show)}>{show ? T("Скрыть", "Hide") : T("Показать", "Show")}</button><button type="button" class="ic-btn" onclick={gen}>{T("Придумать", "Generate")}</button></span></label>
          <div class="bt"><button type="button" class="ic-btn" onclick={() => (form = null)}>{T("Отмена", "Cancel")}</button><button class="ic-btn primary" disabled={!form.site.trim() || !form.pass}>{T("Сохранить", "Save")}</button></div>
        </form>
      {:else if cur}
        <div class="lt"><h1>{cur.site}</h1><button class="ic-btn" onclick={() => (form = { ...cur! })}>{T("Изменить", "Edit")}</button><button class="ic-btn" onclick={() => { logins = logins.filter((x) => x.id !== cur!.id); selId = null; keep(); }}>{T("Удалить", "Remove")}</button></div>
        <dl><dt>{T("Адрес сайта", "Website address")}</dt><dd><button class="ic-link" onclick={() => sim.newTab(cur!.site)}>{cur.site}</button></dd>
          <dt>{T("Имя пользователя", "Username")}</dt><dd>{cur.user || T("(нет)", "(none)")} <button class="ic-btn small" onclick={() => copy(cur!.user, T("Имя скопировано", "Username copied"))}>{T("Копировать", "Copy")}</button></dd>
          <dt>{T("Пароль", "Password")}</dt><dd><code>{show ? cur.pass : "•".repeat(10)}</code> <button class="ic-btn small" onclick={() => (show = !show)}>{show ? T("Скрыть", "Hide") : T("Показать", "Show")}</button> <button class="ic-btn small" onclick={() => copy(cur!.pass, T("Пароль скопирован", "Password copied"))}>{T("Копировать", "Copy")}</button></dd></dl>
      {:else}
        <div class="le"><GkIcon n="lock-key" size="64px" /><h1>{T("Сохранённых паролей пока нет", "No passwords saved yet")}</h1><p class="ic-muted">{T("Пароли, которые вы добавите, хранятся только в этом браузере на этом устройстве.", "Passwords you add stay in this browser on this device.")}</p><button class="ic-btn primary" onclick={() => { form = { id: 0, site: "penguin.ice", user: "", pass: "" }; }}>{T("Добавить пароль", "Add password")}</button></div>
      {/if}
    </main>
  </div>

{:else if route === "logopage"}
  <div class="lp"><div class="lm">{@html mark(gk.b)}</div><div class="ln">{N}</div>
    <form onsubmit={search}><input bind:value={q} placeholder={T("Искать в Ледорубе", "Search with Icepick")} aria-label={T("Поиск", "Search")} /><button>{T("Поиск", "Search")}</button></form></div>

{:else}
  <div class="ah">
    <div class="ah-in">
      <div class="al">{@html mark(gk.b)}<span>{N}</span></div>
      <form onsubmit={search}><span class="eg"><GkIcon n="magnifying-glass" size="18px" /></span><input bind:value={q} placeholder={T("Поиск в Ледорубе", "Search with Icepick")} aria-label={T("Поиск", "Search")} /><button aria-label={T("Искать", "Search")}><GkIcon n="arrow-right" size="18px" /></button></form>
      <p class="sn">{T(`Спасибо, что выбрали ${N}! Расширьте его возможности`, `Thanks for choosing ${N}! Give it new abilities with`)} <button class="ic-link" onclick={() => gk.openAbout("about:addons#discover")}>{T("дополнениями", "add-ons")}</button>.</p>
    </div>
    <div class="ab">
      {#each [["download-simple", T("Загрузки", "Downloads"), "about:downloads"], ["star", T("Закладки", "Bookmarks"), "side:bookmarks"], ["clock-counter-clockwise", T("Журнал", "History"), "side:history"], ["puzzle-piece", T("Дополнения", "Add-ons"), "about:addons"], ["arrows-clockwise", T("Синхронизация", "Sync"), "about:preferences#sync"], ["gear-six", T("Настройки", "Options"), "about:preferences"]] as [ic, l, to] (l)}
        <button onclick={() => (to.startsWith("side:") ? (gk.sidebar = gk.sidebar === to.slice(5) ? null : to.slice(5)) : gk.openAbout(to))}><GkIcon n={ic} size="30px" /><span>{l}</span></button>
      {/each}
      {#if hasSession(gk)}<button onclick={() => restoreSession(gk)}><GkIcon n="clock-counter-clockwise" size="30px" /><span>{T("Восстановить сессию", "Restore Previous Session")}</span></button>{/if}
    </div>
  </div>
{/if}

<style>
  h1 { font: 600 24px/1.25 var(--gk-font); margin: 0 0 10px; } h2 { font: 600 17px/1.3 var(--gk-font); margin: 20px 0 8px; } p { margin: 0 0 12px; }
  .mid { display: grid; place-items: center; padding: 24px; } .mid .box { max-width: 620px; } .mid :global(.w) { color: #ffa436; margin-bottom: 12px; }
  .bt { display: flex; gap: 8px; justify-content: flex-end; margin-top: 18px; flex-wrap: wrap; }
  .rb .box { display: flex; gap: 32px; align-items: center; max-width: 780px; } .rb :global(svg) { color: var(--ic-acc); flex: none; } .rb li { margin-bottom: 4px; }
  .pb { height: 100%; overflow: auto; background: linear-gradient(#25003e 0%, #3a0a5c 60%, #592a8a); color: #fff; font: 15px/1.5 var(--gk-font); }
  .pb-in { max-width: 640px; margin: 0 auto; padding: 12vh 24px 40px; } .pl { display: flex; align-items: center; justify-content: center; gap: 14px; margin-bottom: 30px; } .pl b { font: 600 30px/1 var(--gk-font); } .pl :global(.mk) { --s: 54px; } .pl .m { margin-left: 4px; color: #d9a8ff; }
  .pb form { display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 16px; border-radius: 8px; background: #fff; color: #15141a; margin-bottom: 36px; } .pb form:focus-within { box-shadow: 0 0 0 3px #ab71ff; } .pb input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: inherit; font-size: 15px; user-select: text; }
  .pc { display: flex; gap: 16px; padding: 20px; border-radius: 8px; background: rgba(255, 255, 255, .1); } .pc p { margin: 4px 0 8px; opacity: .9; } .lk { padding: 0; border: 0; background: none; color: #d9b8ff; text-decoration: underline; font: inherit; cursor: pointer; } .pc :global(svg) { flex: none; }
  .sp { padding: 28px max(24px, calc(50% - 480px)) 60px; } .side { float: right; width: 300px; margin: 0 0 16px 24px; padding: 16px; display: grid; gap: 8px; font-size: 14px; } .side .ic-btn { margin-bottom: 8px; white-space: normal; min-height: 34px; line-height: 1.25; }
  .sp table { width: 100%; border-collapse: collapse; font-size: 14px; background: var(--ic-card); clear: none; } .sp th, .sp td { text-align: left; padding: 6px 10px; border: 1px solid var(--ic-line); vertical-align: top; overflow-wrap: anywhere; } .sp th { width: 45%; font-weight: 600; background: color-mix(in srgb, var(--ic-ink) 5%, transparent); }
  .pr0 { padding: 0 0 30px; } .pr0 p { padding: 10px 14px; font-size: 13px; } .pt { width: 100%; border-collapse: collapse; font-size: 14px; } .pt th { text-align: left; border-bottom: 1px solid var(--ic-line); background: var(--ic-card); position: sticky; top: 0; } .pt th button { width: 100%; border: 0; background: none; color: inherit; font: inherit; text-align: left; padding: 9px 12px; } .pt td { padding: 4px 12px; } .pt tr:hover td { background: var(--ic-hover); } .pn { display: flex; align-items: center; gap: 10px; min-height: 28px; } .kx { width: 30px; height: 30px; border: 0; border-radius: 4px; background: none; color: inherit; display: grid; place-items: center; } .kx:hover { background: #e22850; color: #fff; }
  .lg { display: flex; } .lg aside { width: 300px; flex: none; border-right: 1px solid var(--ic-line); background: var(--ic-card); overflow: auto; } .lf { display: flex; align-items: center; gap: 8px; height: 36px; margin: 12px; padding: 0 10px; border: 1px solid var(--ic-line); border-radius: 4px; } .lf input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: inherit; font-size: 14px; } .lh { display: flex; justify-content: space-between; align-items: center; padding: 4px 12px 10px; font-size: 13px; border-bottom: 1px solid var(--ic-line); }
  .li { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 14px; border: 0; background: none; color: inherit; font: inherit; font-size: 14px; text-align: left; border-left: 4px solid transparent; } .li:hover { background: var(--ic-hover); } .li.on { border-color: var(--ic-acc); background: var(--ic-hover); } .li span { min-width: 0; } .li small { display: block; color: var(--ic-ink2); }
  .lg main { flex: 1; min-width: 0; overflow: auto; padding: 32px; max-width: 640px; } .lg form { display: grid; gap: 14px; font-size: 14px; } .lg form label { display: grid; gap: 4px; } .pw { display: flex; gap: 6px; flex-wrap: wrap; } .pw input { flex: 1; } .lt { display: flex; gap: 8px; align-items: center; } .lt h1 { flex: 1; margin: 0; } dl { margin: 20px 0; } dt { color: var(--ic-ink2); font-size: 13px; } dd { margin: 2px 0 16px; } .le { text-align: center; padding-top: 10vh; }
  .lp { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; background: radial-gradient(90% 70% at 50% 35%, #fff, #dbe6f5 70%, #b8cbe6); color: #1d3a6b; font: 14px "Segoe UI", "GkSelawik", sans-serif; } .lm :global(.mk) { --s: 148px; box-shadow: 0 18px 50px -10px rgba(29, 58, 107, .55); } .ln { font: 300 40px/1 "Segoe UI", "GkSelawik", sans-serif; letter-spacing: .02em; } .lp form { display: flex; gap: 6px; margin-top: 6px; width: min(440px, 90%); } .lp input { flex: 1; min-width: 0; height: 30px; padding: 0 8px; border: 1px solid #9db3d2; border-radius: 2px; background: #fff; color: #000; user-select: text; } .lp form button { padding: 0 16px; border: 1px solid #7f9bc2; border-radius: 2px; background: linear-gradient(#fff, #dbe6f5); color: #1d3a6b; }
  .ah { height: 100%; overflow: auto; display: flex; flex-direction: column; background: #fff; color: #333; font: 14px/1.4 "Segoe UI", "GkSelawik", sans-serif; } .ah-in { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 30px 16px; gap: 26px; } .al { display: flex; align-items: center; gap: 18px; font: 300 44px/1 "Segoe UI", "GkSelawik", sans-serif; color: #4d4e53; } .al :global(.mk) { --s: 92px; }
  .ah form { display: flex; width: min(600px, 100%); height: 38px; border: 1px solid #b2b2b2; border-radius: 3px; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, .1) inset; } .ah input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: #000; font-size: 14px; padding: 0 8px; user-select: text; } .eg { width: 38px; display: grid; place-items: center; color: #777; } .ah form button { width: 44px; border: 0; border-left: 1px solid #ccc; background: #f5f5f5; color: #2e8b57; display: grid; place-items: center; }
  .sn { margin: 0; color: #666; text-align: center; } .sn .ic-link { color: #0095dd; background: none; border: 0; padding: 0; font: inherit; text-decoration: underline; cursor: pointer; }
  .ab { display: flex; justify-content: center; gap: 6px; padding: 14px; border-top: 1px solid #e6e6e6; background: #f7f7f7; flex-wrap: wrap; } .ab button { width: 104px; padding: 12px 4px; display: grid; justify-items: center; gap: 8px; border: 1px solid transparent; border-radius: 3px; background: none; color: #555; font: inherit; font-size: 12px; cursor: pointer; } .ab button:hover { background: #fff; border-color: #ccc; color: #2e8b57; }
  @container (max-width: 760px) { .rb .box { flex-direction: column; } .side { float: none; width: auto; margin: 0 0 16px; } .lg { flex-direction: column; } .lg aside { width: auto; border-right: 0; border-bottom: 1px solid var(--ic-line); max-height: 45%; } .lg main { padding: 18px; } .al { font-size: 32px; } .al :global(.mk) { --s: 60px; } .ab button { width: 30%; } }
</style>
