<!-- The command prompt: dir, type, cls, ver, date, time, echo, start, ping, help, exit, and the programs of the Start menu by name. -->
<script lang="ts">
  import type { WinShell } from "../win.svelte";
  import { simNow, dateShort } from "../os.svelte";
  import { prefs } from "$lib/prefs.svelte";

  let { win, onclose }: { win: WinShell; onclose: () => void } = $props();
  const t = (ru: string, en: string) => win.t(ru, en);
  // svelte-ignore state_referenced_locally
  let cwd = $state(win.kind === "w95" ? "C:\\WINDOWS" : "C:\\");
  // svelte-ignore state_referenced_locally
  let lines = $state<string[]>(win.kind === "w95" ? [`${win.osName}`, t("   Введите HELP, чтобы увидеть список команд.", "   Type HELP to see the list of commands."), ""] : [`Microsoft ${win.osName}`, t("Введите HELP, чтобы увидеть список команд.", "Type HELP to see the list of commands."), ""]);
  let input = $state("");
  let past: string[] = [];
  let at = 0;
  let field: HTMLInputElement;
  let box: HTMLDivElement;
  let busy = $state(false);
  $effect(() => { lines.length; input; if (box) box.scrollTop = box.scrollHeight; });
  $effect(() => { if (matchMedia("(hover: hover)").matches) field?.focus({ preventScroll: true }); });
  const DIRS: Record<string, string> = { "C:\\": "c", "C:\\WINDOWS": "windows", "C:\\PROGRA~1": "programs" };
  const out = (...s: string[]) => (lines = [...lines, ...s].slice(-300));
  function dir() {
    const key = DIRS[cwd], d = dateShort(simNow(win.sim.year));
    const rows = key === "c" ? [["WINDOWS", "<DIR>"], ["PROGRA~1", "<DIR>"], ...win.docs.map((x) => [x.name, String(x.text.length)])] : win.entries(key).map((e) => [key === "programs" ? e.name.replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toUpperCase() + ".EXE" : e.name, ""]);
    out("", ` ${t("Содержимое папки", "Directory of")} ${cwd}`, "", ...rows.map(([n, s]) => `${d}  ${s.padStart(10)}  ${n}`), `   ${t("Файлов и папок", "Files and folders")}: ${rows.length}`, "");
  }
  async function run(raw: string) {
    out(`${cwd}>${raw}`);
    const v = raw.trim();
    if (v) { past.push(v); at = past.length; }
    const [c0, ...rest] = v.split(/\s+/), arg = rest.join(" "), c = (c0 ?? "").toLowerCase();
    const now = simNow(win.sim.year);
    switch (c) {
      case "": return;
      case "help": case "?": out("", ...t("DIR    Список файлов|CD     Смена папки: CD WINDOWS, CD ..|TYPE   Показать текстовый файл|CLS    Очистить экран|VER    Версия системы|DATE   Дата|TIME   Время|ECHO   Вывести текст|PING   Проверить узел: PING home.ice|START  Открыть программу или адрес: START news.ice|EXIT   Закрыть окно", "DIR    List files|CD     Change folder: CD WINDOWS, CD ..|TYPE   Show a text file|CLS    Clear the screen|VER    System version|DATE   Date|TIME   Time|ECHO   Print text|PING   Test a host: PING home.ice|START  Open a program or an address: START news.ice|EXIT   Close the window").split("|"), "", `${t("Шрифт", "Font")}: PxPlus IBM VGA 8x16 by VileR, int10h.org, CC BY-SA 4.0`, ""); return;
      case "dir": dir(); return;
      case "cls": lines = []; return;
      case "ver": out("", win.osName, ""); return;
      case "date": out(dateShort(now), ""); return;
      case "time": out(now.toLocaleTimeString(prefs.lang === "ru" ? "ru-RU" : "en-US"), ""); return;
      case "echo": out(arg, ""); return;
      case "exit": onclose(); return;
      case "cd": case "cd..": case "cd\\": {
        const a = (arg || c.slice(2)).toUpperCase().replace(/\\$/, "");
        if (!a && c === "cd" && !arg) { out(cwd, ""); return; }
        if (a === ".." || a === "" || a === "C:") { cwd = "C:\\"; return; }
        const p = a.startsWith("C:") ? a : "C:\\" + a.replace(/^\\/, "");
        const hit = Object.keys(DIRS).find((x) => x === p || (p.startsWith("C:\\PROGRAM") && x === "C:\\PROGRA~1"));
        if (hit) cwd = hit; else out(t("Системе не удаётся найти указанный путь.", "Invalid directory"), "");
        return;
      }
      case "type": {
        const d = win.docs.find((x) => x.name.toLowerCase() === arg.replace(/"/g, "").toLowerCase());
        out(...(d ? d.text.split("\n") : [t("Не удаётся найти файл: ", "File not found: ") + arg]), ""); return;
      }
      case "ping": {
        const h = (arg || "home.ice").replace(/^https?:\/\//, "").replace(/\/.*/, "");
        if (!/\.ice$/.test(h)) { out(t(`Не удалось найти узел ${h}.`, `Unknown host ${h}.`), ""); return; }
        out("", t(`Обмен пакетами с ${h} по 32 байт:`, `Pinging ${h} with 32 bytes of data:`), "");
        busy = true;
        for (let i = 0; i < 4; i++) { await new Promise((r) => setTimeout(r, 320)); out(t(`Ответ от ${h}: число байт=32 время=${Math.round(win.sim.b.sim.lat * (.4 + Math.random() * .4))}мс`, `Reply from ${h}: bytes=32 time=${Math.round(win.sim.b.sim.lat * (.4 + Math.random() * .4))}ms`)); }
        busy = false; out(""); return;
      }
      case "start": if (!arg || win.run(arg)) { if (!arg) win.open("cmd"); return; } break;
    }
    if (c !== "start" && win.run(v)) return;
    out(t(`«${c0}» не является командой или программой.`, "Bad command or file name"), "");
  }
  function key(e: KeyboardEvent) {
    if (e.key === "Enter") { e.preventDefault(); const v = input; input = ""; if (!busy) run(v); }
    else if (e.key === "ArrowUp" && past.length) { e.preventDefault(); at = Math.max(0, at - 1); input = past[at]; }
    else if (e.key === "ArrowDown" && past.length) { e.preventDefault(); at = Math.min(past.length, at + 1); input = past[at] ?? ""; }
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="cmd" bind:this={box} onclick={() => { if (!String(getSelection())) field.focus(); }}>
  {#each lines as l, i (i)}<div>{l || " "}</div>{/each}
  <label class="in"><span>{busy ? "" : cwd + ">"}</span><input bind:this={field} bind:value={input} onkeydown={key} aria-label={t("Команда", "Command")} spellcheck="false" autocomplete="off" autocapitalize="off" /></label>
</div>

<style>
  @font-face { font-family: "PxPlus IBM VGA 8x16"; src: url(/fonts/ui/pxplus-ibm-vga-8x16.woff2) format("woff2"); font-display: block; }
  .cmd { flex: 1; min-height: 0; overflow: auto; background: #000; color: #c0c0c0; font: 16px/16px "PxPlus IBM VGA 8x16", "Courier New", monospace; padding: 2px 4px; cursor: text; }
  .cmd div { white-space: pre-wrap; word-break: break-word; min-height: 16px; }
  .in { display: flex; }
  .in input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: inherit; font: inherit; padding: 0; }
</style>
