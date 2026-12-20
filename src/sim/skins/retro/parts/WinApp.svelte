<!-- The windows of the Windows desktops: which program is inside, plus the small dialogs (Run, Find, Display, Date and Time, Help, Properties, About). -->
<script lang="ts">
  import type { WinShell } from "../win.svelte";
  import { WALLS } from "../walls";
  import { os, simNow, dateLong, type Aux } from "../os.svelte";
  import { display } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import WinCalc from "./WinCalc.svelte";
  import WinMines from "./WinMines.svelte";
  import WinPaint from "./WinPaint.svelte";
  import WinCmd from "./WinCmd.svelte";
  import WinNotepad from "./WinNotepad.svelte";
  import WinFolder from "./WinFolder.svelte";
  import WinSaver from "./WinSaver.svelte";

  let { win, w, compact }: { win: WinShell; w: Aux; compact: boolean } = $props();
  const t = (ru: string, en: string) => win.t(ru, en);
  const K = $derived(win.kind);
  const close = () => os.close(w.id);
  const aero = $derived(win.kind === "w7");

  // Run
  let cmd = $state("");
  let runErr = $state("");
  let browse = $state(false);
  function run(e?: Event) {
    e?.preventDefault();
    if (!cmd.trim()) return;
    if (win.run(cmd)) close();
    else runErr = t(`Не удаётся найти «${cmd}». Проверьте имя и повторите попытку.`, `Cannot find the file "${cmd}". Check the name and try again.`);
  }
  // Find
  let q = $state("");
  let asked = $state("");
  const found = $derived(asked ? [...win.entries("docs"), ...win.entries("windows"), ...win.entries("programs"), ...win.sim.visits.map((v) => ({ id: "v:" + v.url, name: v.title || v.url, icon: win.icons.web, type: t("Страница", "Web page"), info: display(v.url, false), open: () => win.browse(v.url) }))].filter((e) => (e.name + " " + (e.info ?? "")).toLowerCase().includes(asked.toLowerCase())) : []);
  // Display
  // svelte-ignore state_referenced_locally
  let tab = $state<number>(w.data?.tab ?? 0);
  // svelte-ignore state_referenced_locally
  let dWall = $state(win.wall);
  // svelte-ignore state_referenced_locally
  let dSaver = $state(win.saver);
  const walls = $derived(WALLS[win.kind]);
  const wallCss = (id: string) => (id === "img" ? `#008080 url(${win.wallImg}) center / cover` : walls.find((x) => x.id === id)?.css ?? walls[0].css);
  function apply() { if (dWall !== win.wall) win.setWall(dWall, win.wallImg); win.setSaver(dSaver); }
  // Date and time
  let now = $state(simNow(2000));
  $effect(() => { if (w.kind !== "datetime") return; const f = () => (now = simNow(win.sim.year)); f(); const i = setInterval(f, 1000); return () => clearInterval(i); });
  let shift = $state(0);
  const month = $derived(new Date(now.getFullYear(), now.getMonth() + shift, 1));
  const ru = $derived(prefs.lang === "ru");
  const lead = $derived(ru ? (month.getDay() + 6) % 7 : month.getDay());
  const days = $derived(new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate());
  // Help
  let topic = $state(0);
  const TOPICS = $derived<[string, string][]>([
    [t("Как пользоваться рабочим столом", "Using the desktop"), t("Кнопка «Пуск» открывает список программ. Окна разворачиваются двойным щелчком по заголовку и сворачиваются на панель задач: нажмите кнопку окна, чтобы вернуть его. Правый щелчок по рабочему столу меняет фон и заставку.", "The Start button lists the programs. Double-click a title bar to maximize a window; minimized windows wait on the taskbar, click their button to bring them back. Right-click the desktop to change the background and the screen saver.")],
    [t("Программы", "Programs"), t("В стандартных программах есть Блокнот (документы сохраняются в папку документов), Калькулятор, Paint (рисунок можно сделать фоном) и Сапёр. В окне «Выполнить» работают имена программ и адреса страниц.", "Accessories include Notepad (it saves to the documents folder), Calculator, Paint (a picture can become the background) and Minesweeper. The Run box takes program names and page addresses.")],
    [t("Интернет", "The Internet"), win.b.ru && ru ? win.b.ru.h : win.b.en.h],
    [t("Завершение работы", "Shutting down"), t("Пуск, затем «Завершение работы»: симуляция закроется, и вы вернётесь на айсберг браузеров.", "Start, then Shut Down: the simulation closes and you return to the browser iceberg.")],
  ]);
</script>

{#if w.kind === "notepad"}<WinNotepad {win} {w} />
{:else if w.kind === "calc"}<WinCalc {win} active={os.isFront(w.id)} />
{:else if w.kind === "mines"}<WinMines {win} onsize={(a, c) => { w.rect.w = a; w.rect.h = c; if (w.rect.y + c > win.screen.h - 40) w.rect.y = Math.max(2, win.screen.h - 40 - c); }} />
{:else if w.kind === "paint"}<WinPaint {win} />
{:else if w.kind === "cmd"}<WinCmd {win} onclose={close} />
{:else if w.kind === "folder"}<WinFolder {win} {w} {compact} />
{:else if w.kind === "run"}
  <form class="pad" onsubmit={run}>
    <div class="rowi"><span class="ic32">{@html win.icons.run}</span><span>{runErr || t("Введите имя программы, папки, документа или адрес в Интернете, и Windows откроет его.", "Type the name of a program, folder, document or Internet address, and Windows will open it for you.")}</span></div>
    <!-- svelte-ignore a11y_autofocus -->
    <label class="rowf">{t("Открыть:", "Open:")} <input class="{K}-field" bind:value={cmd} oninput={() => (runErr = "")} autofocus={!compact} spellcheck="false" autocapitalize="off" /></label>
    {#if browse}<div class="chips">{#each ["notepad", "calc", "mspaint", "winmine", "command", "news.ice"] as c (c)}<button type="button" class="{K}-btn" onclick={() => { cmd = c; browse = false; }}>{c}</button>{/each}</div>{/if}
    <div class="btns"><button class="{K}-btn def" type="submit" disabled={!cmd.trim()}>OK</button><button type="button" class="{K}-btn" onclick={close}>{t("Отмена", "Cancel")}</button><button type="button" class="{K}-btn" onclick={() => { browse = !browse; if (!compact) w.rect.h += browse ? 56 : -56; if (browse) w.rect.y -= 56; else w.rect.y += 56; }}>{t("Обзор...", "Browse...")}</button></div>
  </form>
{:else if w.kind === "find"}
  <div class="pad">
    <form class="rowf" onsubmit={(e) => { e.preventDefault(); asked = q.trim(); }}><label for="wf-q">{t("Имя:", "Named:")}</label><input id="wf-q" class="{K}-field" bind:value={q} /><button class="{K}-btn" type="submit" disabled={!q.trim()}>{t("Найти", "Find Now")}</button></form>
    <div class="res {K === 'w95' ? 'w95-sunken' : 'flat'} {K}-sb">
      {#each found as e (e.id)}<button onclick={() => e.open()}><span class="ic16">{@html e.icon}</span><span class="nm">{e.name}</span><span class="dim">{e.info ?? e.type}</span></button>
      {:else}<p class="none">{asked ? t("Ничего не найдено.", "No files found.") : t("Введите часть имени файла, программы или страницы, которую вы открывали.", "Type part of the name of a file, a program or a page you have visited.")}</p>{/each}
    </div>
    <span>{asked ? `${t("Найдено", "Found")}: ${found.length}` : t("Готово к поиску", "Ready to search")}</span>
  </div>
{:else if w.kind === "display"}
  <div class="pad">
    <div class="tabs" role="tablist">{#each [t("Фон", "Background"), t("Заставка", "Screen Saver")] as l, i (i)}<button role="tab" aria-selected={tab === i} class:on={tab === i} onclick={() => (tab = i)}>{l}</button>{/each}</div>
    <div class="sheet">
      <div class="mon"><div class="scr1">{#if tab === 0}<i style:background={wallCss(dWall)}></i>{:else if dSaver !== "none"}{#key dSaver}<WinSaver kind={dSaver} mini />{/key}{:else}<i style:background={wallCss(win.wall)}></i>{/if}</div><b></b></div>
      <span>{tab === 0 ? t("Выберите фоновый рисунок:", "Select a background:") : t("Выберите заставку:", "Select a screen saver:")}</span>
      <div class="res {K === 'w95' ? 'w95-sunken' : 'flat'} {K}-sb" role="listbox">
        {#if tab === 0}
          {#each [...walls, ...(win.wallImg ? [{ id: "img", ru: "Рисунок из Paint", en: "Picture from Paint", css: "" }] : [])] as x (x.id)}<button role="option" aria-selected={dWall === x.id} class:on={dWall === x.id} onclick={() => (dWall = x.id)}><i class="sw" style:background={wallCss(x.id)}></i>{t(x.ru, x.en)}</button>{/each}
        {:else}
          {#each [["none", t("(Нет)", "(None)")], ["stars", t("Звёздное небо", "Starfield")], ["floes", t("Льдины", "Ice Floes")]] as [id, l] (id)}<button role="option" aria-selected={dSaver === id} class:on={dSaver === id} onclick={() => (dSaver = id as typeof dSaver)}>{l}</button>{/each}
        {/if}
      </div>
      {#if tab === 1}<div class="btns"><button class="{K}-btn" disabled={dSaver === "none"} onclick={() => { win.setSaver(dSaver); win.saving = true; }}>{t("Просмотр", "Preview")}</button></div>{/if}
    </div>
    <div class="btns"><button class="{K}-btn def" onclick={() => { apply(); close(); }}>OK</button><button class="{K}-btn" onclick={close}>{t("Отмена", "Cancel")}</button><button class="{K}-btn" disabled={dWall === win.wall && dSaver === win.saver} onclick={apply}>{t("Применить", "Apply")}</button></div>
  </div>
{:else if w.kind === "datetime"}
  <div class="pad">
    <div class="dt">
      <div class="cal"><div class="cm"><button class="{K}-btn" onclick={() => shift--} aria-label={t("Предыдущий месяц", "Previous month")}>◂</button><b>{month.toLocaleDateString(ru ? "ru-RU" : "en-US", { month: "long", year: "numeric" })}</b><button class="{K}-btn" onclick={() => shift++} aria-label={t("Следующий месяц", "Next month")}>▸</button></div>
        <div class="cg">{#each ru ? ["П", "В", "С", "Ч", "П", "С", "В"] : ["S", "M", "T", "W", "T", "F", "S"] as d, i (i)}<em>{d}</em>{/each}{#each Array(lead) as _, i (i)}<span></span>{/each}{#each Array(days) as _, i (i)}<span class:now={!shift && i + 1 === now.getDate()}>{i + 1}</span>{/each}</div></div>
      <div class="clk"><svg viewBox="0 0 100 100" aria-hidden="true">{#each Array(12) as _, i (i)}<path d="M50 6v{i % 3 ? 4 : 9}" stroke="#008080" stroke-width={i % 3 ? 2 : 4} transform="rotate({i * 30} 50 50)"/>{/each}
          <path d="M50 54V26" stroke="#000" stroke-width="5" transform="rotate({(now.getHours() % 12) * 30 + now.getMinutes() / 2} 50 50)"/><path d="M50 56V14" stroke="#000" stroke-width="3" transform="rotate({now.getMinutes() * 6} 50 50)"/><path d="M50 58V12" stroke="#c00000" transform="rotate({now.getSeconds() * 6} 50 50)"/></svg>
        <span class="dig {K}-field">{now.toLocaleTimeString(ru ? "ru-RU" : "en-US")}</span></div>
    </div>
    <span>{dateLong(now)}</span>
    <div class="btns"><button class="{K}-btn def" onclick={close}>OK</button></div>
  </div>
{:else if w.kind === "help"}
  <div class="help">
    <div class="toc">{#each TOPICS as [h], i (i)}<button class:on={topic === i} onclick={() => (topic = i)}><span class="ic16">{@html win.icons.help}</span>{h}</button>{/each}</div>
    <div class="body"><h3>{TOPICS[topic][0]}</h3><p>{TOPICS[topic][1]}</p>{#if topic === 2}<p><button class="{K}-btn" onclick={() => win.browse("wiki.ice/" + win.b.id)}>{t("Статья в энциклопедии", "Encyclopedia article")}</button></p>{/if}{#if topic === 3}<p><button class="{K}-btn" onclick={() => (win.shutdown = true)}>{t("Завершить работу", "Shut Down")}</button></p>{/if}</div>
  </div>
{:else if w.kind === "props"}
  <div class="pad"><div class="rowi"><span class="ic32">{@html w.data.icon ?? win.icons.doc}</span><b>{w.data.name}</b></div>
    <dl><dt>{t("Тип:", "Type:")}</dt><dd>{w.data.type}</dd><dt>{t("Размещение:", "Location:")}</dt><dd>{w.data.where}</dd>{#if w.data.size}<dt>{t("Размер:", "Size:")}</dt><dd>{w.data.size}</dd>{/if}<dt>{t("Открыт:", "Accessed:")}</dt><dd>{dateLong(simNow(win.sim.year))}</dd></dl>
    <div class="btns end"><button class="{K}-btn def" onclick={close}>OK</button></div></div>
{:else if w.kind === "about"}
  <div class="pad"><div class="rowi"><span class="ic32">{@html win.icons.computer}</span><div><b>{w.data.what ?? win.osName}</b><br />{win.osName}, {win.sim.year}</div></div>
    <p class="ab" class:aero>{t("Рабочий стол этой симуляции нарисован заново для «Айсберга браузеров»: похож на настоящий, но без единой чужой картинки.", "This simulated desktop was redrawn from scratch for the Browser Iceberg: it looks like the real one, but uses none of its artwork.")}</p>
    <div class="btns end"><button class="{K}-btn def" onclick={close}>OK</button></div></div>
{/if}

<style>
  .pad { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 9px; padding: 11px; margin: 0; overflow: auto; }
  .rowi { display: flex; align-items: center; gap: 12px; } .ic32 :global(svg), .ic32 :global(.w-mk) { width: 32px; height: 32px; display: grid; }
  .ic16 { width: 16px; height: 16px; flex: none; } .ic16 :global(svg), .ic16 :global(.w-mk) { width: 16px; height: 16px; display: grid; font-size: 9px; }
  .rowf { display: flex; align-items: center; gap: 8px; margin: 0; } .rowf input { flex: 1; min-width: 0; }
  .btns { display: flex; justify-content: flex-end; gap: 6px; margin-top: auto; flex-wrap: wrap; } .sheet .btns { margin: 0; }
  .chips { display: flex; flex-wrap: wrap; gap: 4px; } .chips button { min-width: 0; }
  .res { flex: 1; min-height: 70px; overflow: auto; background: #fff; padding: 3px; display: flex; flex-direction: column; } .flat { border: 1px solid #7f9db9; }
  .res button { display: flex; align-items: center; gap: 6px; border: 0; background: none; font: inherit; text-align: left; padding: 2px 4px; cursor: default; color: #000; flex: none; } .res button:hover, .res button.on { background: #000080; color: #fff; } :global(.k-luna) .res button.on { background: #316ac5; }
  .nm { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .dim { opacity: .75; } .none { margin: 16px auto; color: #707070; text-align: center; }
  .tabs { display: flex; padding-left: 2px; margin-bottom: -10px; z-index: 1; } .tabs button { border: 0; background: inherit; font: inherit; color: #000; padding: 4px 12px; cursor: default; background: #c0c0c0; box-shadow: inset 1px 1px #fff, inset -1px 0 #808080; border-radius: 3px 3px 0 0; margin-top: 2px; } .tabs button.on { margin-top: 0; padding-bottom: 6px; }
  .sheet { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 8px; padding: 12px; box-shadow: inset 1px 1px #fff, inset -1px -1px #808080; }
  :global(.rw-xp) .tabs button, :global(.rw-w7) .tabs button { background: linear-gradient(#fff, #ecebe5); box-shadow: none; border: 1px solid #919b9c; border-bottom: 0; } :global(.rw-xp) .tabs button.on { border-top: 3px solid #ffc73c; background: #fcfcfe; } :global(.rw-w7) .tabs button.on { background: #fff; }
  :global(.rw-xp) .sheet, :global(.rw-w7) .sheet { background: #fcfcfe; box-shadow: none; border: 1px solid #919b9c; }
  .mon { align-self: center; display: grid; justify-items: center; } .scr1 { width: 152px; height: 112px; border: 9px solid #c8c8c8; border-radius: 4px; box-shadow: 0 0 0 1px #404040, inset 0 0 0 1px #404040; background: #000; overflow: hidden; } .scr1 i { display: block; width: 100%; height: 100%; } .mon b { width: 60px; height: 8px; background: #a8a8a8; box-shadow: 0 0 0 1px #404040; }
  .sw { width: 22px; height: 16px; border: 1px solid #000; flex: none; background-size: cover !important; }
  .dt { display: grid; grid-template-columns: 1.2fr 1fr; gap: 14px; } .cm { display: flex; align-items: center; justify-content: space-between; margin-bottom: 5px; } .cm button { min-width: 24px; padding: 0; } .cm b { text-transform: capitalize; }
  .cg { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; background: #fff; padding: 3px; box-shadow: inset 1px 1px #808080; } .cg em { font-style: normal; background: #808080; color: #fff; } .cg span { padding: 3px 0; min-height: 13px; } .cg .now { background: #000080; color: #fff; }
  .clk { display: flex; flex-direction: column; align-items: center; gap: 8px; } .clk svg { width: 112px; height: 112px; } .dig { text-align: center; min-width: 90px; }
  .help { flex: 1; min-height: 0; display: flex; } .toc { width: 42%; flex: none; background: #fff; box-shadow: inset 1px 1px #808080; padding: 6px; display: flex; flex-direction: column; gap: 2px; overflow: auto; } .toc button { display: flex; gap: 6px; border: 0; background: none; font: inherit; text-align: left; padding: 4px; cursor: default; color: #000; } .toc .on { background: #000080; color: #fff; }
  .help .body { flex: 1; overflow: auto; padding: 10px 12px; background: #ffffe1; font-size: 12px; line-height: 1.45; } .help h3 { margin: 0 0 8px; font-size: 14px; } .help p { margin: 0 0 10px; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 12px; margin: 6px 0; padding-top: 10px; border-top: 1px solid #b0b0b0; } dt { color: #404040; } dd { margin: 0; overflow-wrap: anywhere; }
  .ab { margin: 0; padding-top: 10px; border-top: 1px solid #b0b0b0; line-height: 1.450; }
  :global(.compact) .res button, :global(.compact) .tabs button, :global(.compact) .toc button { min-height: 40px; } :global(.compact) .help { flex-direction: column; } :global(.compact) .toc { width: auto; }
</style>
