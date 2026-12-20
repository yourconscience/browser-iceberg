<!--
  The small programs of the KDE desktop, by kind: KWrite, KCalc, the Control Centre, the calendar of
  the clock, KMix, Run Command and Find Files.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { os, launch, type Aux } from "$sim/skins/retro/os.svelte";
  import KIcon from "./KIcon.svelte";
  import KMines from "./KMines.svelte";
  import KoTerm from "./KoTerm.svelte";
  import { KdeFs, HOME, iconOf, type FNode } from "./fs.svelte";

  interface Props { sim: Sim; fs: KdeFs; w: Aux; now: Date; wall: number; walls: { name: [string, string]; css: string }[]; onwall: (i: number) => void; onopen: (url: string) => void; onrun: (cmd: string) => boolean; oncommand: (kind: string) => void }
  let { sim, fs, w, now, wall, walls, onwall, onopen, onrun, oncommand }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);

  // ---------- KWrite ----------
  // svelte-ignore state_referenced_locally
  let text = $state<string>(w.kind === "kwrite" ? (w.data?.path ? fs.get(w.data.path)?.text ?? "" : sim.getState("kwrite", "")) : "");
  let saved = $state(true);
  let wrap = $state(true);
  let row = $state(1);
  let col = $state(1);
  function caret(e: Event) { const a = e.currentTarget as HTMLTextAreaElement, s = a.value.slice(0, a.selectionStart).split("\n"); row = s.length; col = s[s.length - 1].length + 1; }
  function save(as = false) {
    const path = w.data?.path as string | undefined;
    if (path && !as) { if (fs.write(path, text)) saved = true; else sim.alert(T("Нет прав на запись в этот файл.", "You do not have permission to write to this file."), { icon: "error", title: "KWrite" }); return; }
    sim.prompt(T("Имя файла в папке «Документы»:", "File name in Documents:"), path?.split("/").pop() ?? T("заметка.txt", "note.txt"), (v) => {
      const name = v.trim();
      if (!name) return;
      const p = fs.join(HOME + "/" + T("Документы", "Documents"), name);
      if (fs.write(p, text)) { saved = true; const x = os.win(w.id); if (x) { x.data = { ...x.data, path: p }; x.title = `${name} - KWrite`; } }
    }, { title: T("Сохранить как", "Save File As") });
  }

  // ---------- KCalc ----------
  let disp = $state("0");
  let acc = 0, op = "", freshNum = true;
  const show = (n: number) => (Number.isFinite(n) ? String(+n.toPrecision(12)) : T("ошибка", "error"));
  function calc(a: number, o: string, c: number) { return o === "+" ? a + c : o === "-" ? a - c : o === "×" ? a * c : o === "÷" ? a / c : c; }
  function press(k: string) {
    const v = parseFloat(disp) || 0;
    if (/^\d$/.test(k)) { disp = freshNum || disp === "0" ? k : disp + k; freshNum = false; }
    else if (k === ".") { if (freshNum) { disp = "0."; freshNum = false; } else if (!disp.includes(".")) disp += "."; }
    else if (k === "C") { disp = "0"; acc = 0; op = ""; freshNum = true; }
    else if (k === "±") disp = show(-v);
    else if (k === "√") { disp = show(Math.sqrt(v)); freshNum = true; }
    else if (k === "%") { disp = show(v / 100); freshNum = true; }
    else if (k === "=") { disp = show(calc(acc, op, v)); acc = 0; op = ""; freshNum = true; }
    else { if (!freshNum || !op) acc = calc(acc, op, v); disp = show(acc); op = k; freshNum = true; }
  }
  const KEYS = ["C", "±", "√", "÷", "7", "8", "9", "×", "4", "5", "6", "-", "1", "2", "3", "+", "0", ".", "%", "="];

  // ---------- Control Centre, Run, Find ----------
  let mod = $state("wall");
  let cmd = $state("");
  let bad = $state(false);
  let q = $state("");
  let found = $state<{ path: string; n: FNode }[] | null>(null);
  function find() {
    const out: { path: string; n: FNode }[] = [], s = q.trim().toLowerCase().replace(/\*/g, "");
    const walk = (n: FNode, p: string) => { for (const k of n.kids ?? []) { const kp = fs.join(p, k.name); if (k.name.toLowerCase().includes(s) || (s.length > 2 && k.text?.toLowerCase().includes(s))) out.push({ path: kp, n: k }); walk(k, kp); } };
    walk(fs.get("/")!, "/");
    found = out;
  }

  let off = $state(0);
  const cal = $derived.by(() => {
    const f = new Date(now.getFullYear(), now.getMonth() + off, 1);
    return { lead: (f.getDay() + 6) % 7, days: new Date(f.getFullYear(), f.getMonth() + 1, 0).getDate(), today: off ? 0 : now.getDate(), title: f.toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB", { month: "long", year: "numeric" }) };
  });
</script>

{#if w.kind === "kwrite"}
  <div class="bar">
    <button class="tb" onclick={() => { text = ""; saved = true; const x = os.win(w.id); if (x) { x.data = { ...x.data, path: undefined }; x.title = `${T("Без имени", "Untitled")} - KWrite`; } }}><KIcon name="text" size={20} />{T("Новый", "New")}</button>
    <button class="tb" onclick={() => save()}><KIcon name="floppy" size={20} />{T("Сохранить", "Save")}</button>
    <button class="tb" onclick={() => save(true)}><KIcon name="kwrite" size={20} />{T("Сохранить как", "Save As")}</button>
    <label class="kchk"><input type="checkbox" bind:checked={wrap} />{T("Переносить строки", "Wrap lines")}</label>
  </div>
  <textarea class="ed" class:nowrap={!wrap} bind:value={text} oninput={(e) => { saved = false; if (!w.data?.path) sim.setState("kwrite", text); caret(e); }} onkeyup={caret} onclick={caret} spellcheck="false" aria-label="KWrite"></textarea>
  <div class="st"><span>{T(`Строка: ${row}  Колонка: ${col}`, `Line: ${row}  Col: ${col}`)}</span><span>INS</span><span>{saved ? T("сохранено", "saved") : T("изменено", "modified")}</span></div>
{:else if w.kind === "kcalc"}
  <div class="calc">
    <output>{disp}</output>
    <div class="keys">{#each KEYS as k (k)}<button class="kbtn" class:op={"÷×-+=".includes(k)} onclick={() => press(k)}>{k}</button>{/each}</div>
  </div>
{:else if w.kind === "mines"}
  <KMines {sim} />
{:else if w.kind === "konsole"}
  <KoTerm {sim} {fs} {onopen} cwd={w.data?.cwd ?? HOME} onexit={() => os.close(w.id)} />
{:else if w.kind === "control"}
  <div class="cc">
    <nav>
      {#each [["wall", "desktop", T("Фон", "Background")], ["sound", "volume", T("Звук", "Sound")], ["lang", "globe", T("Страна и язык", "Country & Language")], ["sys", "info", T("О системе", "System Information")]] as [k, ic, l] (k)}
        <button class:on={mod === k} onclick={() => (mod = k)}><KIcon name={ic} size={32} /><span>{l}</span></button>
      {/each}
    </nav>
    <div class="ccb">
      {#if mod === "wall"}
        <h3>{T("Фон рабочего стола", "Desktop background")}</h3>
        <div class="mon" style:background={walls[wall].css}></div>
        <div class="walls">{#each walls as x, i (i)}<button class:on={wall === i} onclick={() => onwall(i)}><i style:background={x.css}></i><span>{T(...x.name)}</span></button>{/each}</div>
      {:else if mod === "sound"}
        <h3>{T("Системные уведомления", "System Notifications")}</h3>
        <label class="kchk"><input type="checkbox" checked={prefs.sound} onchange={() => prefs.setSound(!prefs.sound)} />{T("Включить звуки", "Enable sounds")}</label>
        <button class="kbtn" onclick={() => { if (!prefs.sound) prefs.setSound(true); sim.sound("boot-linux"); }}><KIcon name="volume" size={18} />{T("Проверить звук", "Test Sound")}</button>
      {:else if mod === "lang"}
        <h3>{T("Язык интерфейса", "Interface language")}</h3>
        <label class="kchk"><input type="radio" name="kl" checked={sim.lang === "ru"} onchange={() => prefs.setLang("ru")} />Русский</label>
        <label class="kchk"><input type="radio" name="kl" checked={sim.lang === "en"} onchange={() => prefs.setLang("en")} />English</label>
      {:else}
        <h3>{T("Этот компьютер", "This computer")}</h3>
        <dl><dt>KDE</dt><dd>3.5</dd><dt>{T("Имя узла", "Host name")}</dt><dd>floe</dd><dt>{T("Пользователь", "User")}</dt><dd>penguin</dd><dt>{T("Экран", "Screen")}</dt><dd>1024 x 768</dd><dt>{T("Год", "Year")}</dt><dd>{sim.year}</dd></dl>
      {/if}
    </div>
  </div>
{:else if w.kind === "calendar"}
  <div class="cal">
    <div class="calh"><button class="kbtn" onclick={() => off--} aria-label={T("Предыдущий месяц", "Previous month")}>‹</button><b>{cal.title}</b><button class="kbtn" onclick={() => off++} aria-label={T("Следующий месяц", "Next month")}>›</button></div>
    <div class="calg">
      {#each (sim.lang === "ru" ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) as x, i (i)}<span class="dh" class:we={i > 4}>{x}</span>{/each}
      {#each Array(cal.lead) as _, i (i)}<span></span>{/each}
      {#each Array(cal.days) as _, i (i)}<span class="dd" class:we={(cal.lead + i) % 7 > 4} class:today={i + 1 === cal.today}>{i + 1}</span>{/each}
    </div>
  </div>
{:else if w.kind === "run"}
  <form class="run" onsubmit={(e) => { e.preventDefault(); if (!cmd.trim()) return; if (onrun(cmd.trim())) os.close(w.id); else bad = true; }}>
    <div class="runh"><KIcon name="run" size={40} /><p>{T("Введите имя программы или адрес, который нужно открыть.", "Enter the name of the application you want to run or the URL you want to view.")}</p></div>
    <label>{T("Команда:", "Command:")}<input class="kin" bind:value={cmd} oninput={() => (bad = false)} spellcheck="false" autocomplete="off" list="krun" /></label>
    <datalist id="krun">{#each ["konqueror", "konsole", "kwrite", "kcalc", "kmines", "kcontrol", "man:konqueror", "home.ice"] as x (x)}<option value={x}></option>{/each}</datalist>
    {#if bad}<p class="err">{T(`Не удалось запустить «${cmd}»: такой программы нет.`, `Could not run "${cmd}": no such program.`)}</p>{/if}
    <div class="runf"><button class="kbtn" type="submit">{T("Выполнить", "Run")}</button><button class="kbtn" type="button" onclick={() => os.close(w.id)}>{T("Отмена", "Cancel")}</button></div>
  </form>
{:else if w.kind === "find"}
  <form class="find" onsubmit={(e) => { e.preventDefault(); find(); }}>
    <label>{T("Имя или текст:", "Named or containing:")}<input class="kin" bind:value={q} spellcheck="false" placeholder="*" /></label><button class="kbtn" type="submit"><KIcon name="find" size={18} />{T("Найти", "Find")}</button>
  </form>
  <div class="fres">
    {#if found}
      {#each found as f (f.path)}<button onclick={() => onopen("file:" + (f.n.type === "dir" ? f.path : fs.parent(f.path)))}><KIcon name={iconOf(f.n, f.path)} size={18} /><span>{f.n.name}</span><small>{fs.parent(f.path)}</small></button>{:else}<p>{T("Ничего не найдено.", "No matching files found.")}</p>{/each}
    {:else}<p>{T("Поиск идёт по всему диску: и по именам, и по тексту файлов.", "Searches the whole disk, by name and by the text in files.")}</p>{/if}
  </div>
  <div class="st"><span>{found ? T(`Найдено: ${found.length}`, `${found.length} found`) : T("Готово", "Idle")}</span></div>
{/if}

<style>
  .bar { display: flex; align-items: center; gap: 2px; padding: 2px 4px; border-bottom: 1px solid #c4c4c4; flex-wrap: wrap; }
  .tb { display: flex; align-items: center; gap: 4px; padding: 3px 6px; border: 1px solid transparent; border-radius: 3px; background: none; }
  .tb:hover { border-color: #9aa3b0; background: linear-gradient(#fff, #dfe3e9); }
  .ed { flex: 1; min-height: 0; resize: none; border: 1px solid #9aa3b0; margin: 2px; outline: 0; padding: 4px 6px; background: #fff; font: 12.5px/1.4 "DejaVu Sans Mono", Menlo, "JetBrains Mono", monospace !important; }
  .nowrap { white-space: pre; }
  .st { display: flex; gap: 18px; padding: 3px 8px; border-top: 1px solid #c4c4c4; }
  .calc { flex: 1; display: grid; grid-template-rows: auto 1fr; gap: 8px; padding: 10px; }
  output { display: block; text-align: right; background: #dbeed3; border: 1px solid #7f8894; padding: 8px; font: 700 22px/1 "DejaVu Sans Mono", Menlo, "JetBrains Mono", monospace; overflow: hidden; }
  .keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 5px; }
  .keys .kbtn { min-height: 34px; padding: 0; font-size: 14px; }
  .op { background: linear-gradient(#fff3df, #f0cf98); }
  .cc { flex: 1; min-height: 0; display: grid; grid-template-columns: 150px 1fr; }
  nav { background: #fff; border-right: 1px solid #9aa3b0; overflow: auto; }
  nav button { width: 100%; display: grid; justify-items: center; gap: 4px; padding: 10px 6px; border: 0; background: none; text-align: center; }
  nav button.on { background: #678db2; color: #fff; }
  .ccb { overflow: auto; padding: 12px 16px; display: grid; gap: 10px; align-content: start; }
  h3 { margin: 0; font-size: 14px; }
  .mon { width: 190px; height: 130px; justify-self: center; border: 9px solid #c9d0da; border-bottom-width: 18px; border-radius: 6px; box-shadow: 0 0 0 1px #6b7688; background-size: cover !important; }
  .walls { display: grid; grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 8px; }
  .walls button { display: grid; gap: 4px; padding: 5px; border: 1px solid #b9c1ca; border-radius: 3px; background: #fff; }
  .walls button.on { border-color: #4d7fb2; box-shadow: 0 0 0 1px #4d7fb2; }
  .walls i { height: 54px; background-size: cover !important; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 5px 14px; margin: 0; } dt { color: #555; } dd { margin: 0; }
  .cal { flex: 1; padding: 8px; background: #fff; }
  .calh { display: flex; align-items: center; justify-content: space-between; margin-bottom: 6px; }
  .calg { display: grid; grid-template-columns: repeat(7, 1fr); text-align: center; }
  .calg span { padding: 4px 0; } .dh { font-weight: 700; border-bottom: 1px solid #c4c4c4; } .we { color: #b5281a; } .today { background: #678db2; color: #fff; border-radius: 3px; }
  .run { flex: 1; display: grid; gap: 10px; padding: 12px; align-content: start; }
  .run label { display: grid; grid-template-columns: auto 1fr; gap: 8px; align-items: center; }
  .runh { display: flex; gap: 12px; align-items: center; } .runh p { margin: 0; }
  .runf { display: flex; gap: 8px; justify-content: flex-end; }
  .err { margin: 0; color: #a3200f; }
  .find { display: flex; gap: 8px; align-items: end; padding: 10px; } .find label { flex: 1; display: grid; gap: 4px; }
  .fres { flex: 1; min-height: 0; overflow: auto; background: #fff; border: 1px solid #9aa3b0; margin: 0 8px; }
  .fres button { width: 100%; display: grid; grid-template-columns: 20px auto 1fr; gap: 8px; align-items: center; padding: 3px 8px; border: 0; background: none; text-align: left; }
  .fres button:hover { background: #dce7f2; } .fres small { color: #667; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .fres p { padding: 4px 10px; color: #555; }
  @media (max-width: 560px) { .cc { grid-template-columns: 96px 1fr; } }
</style>
