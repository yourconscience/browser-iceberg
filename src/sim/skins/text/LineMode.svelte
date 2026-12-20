<!--
  CERN Line Mode Browser, 1992, on a terminal. A teletype: each document is printed as lines of text
  with references numbered in square brackets, a screenful at a time, and the prompt at the bottom
  takes typed commands: a number follows a reference, RETURN shows more, Back, Up, Top, Bottom,
  Home, List, Recall, Go <address>, Find <keywords>, Help, Manual, Quit. Everything typed is echoed
  and scrolls up like on a real terminal.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Page } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import TermGrid from "./TermGrid.svelte";
  import { layout, grid, put, putLine, plain, type Line, type Doc } from "./textmode";

  let { sim, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();

  let cols = $state(80);
  let rows = $state(25);
  let buf = $state<{ ln: Line; gen: number }[]>([]);
  let gen = $state(0);
  let doc = $state<Doc | null>(null);
  let title = $state("");
  let pos = $state(0);
  let shown = $state(0);
  let input = $state("");
  let caret = $state(0);
  let field: HTMLInputElement;

  const L = (ru: string, en: string) => sim.t(ru, en);
  const total = $derived(doc?.lines.length ?? 0);

  function print(lines: Line[], g = -1) {
    const next = [...buf, ...lines.map((ln) => ({ ln, gen: g }))];
    buf = next.length > 400 ? next.slice(-400) : next;
  }
  function say(text: string) { print(plain(text, cols)); }

  const promptText = $derived.by(() => {
    if (sim.tab?.busy || !doc) return "";
    const n = doc.items.length;
    const parts: string[] = [];
    if (n) parts.push(n === 1 ? "1" : `1-${n}`);
    if (sim.canBack) parts.push("Back");
    if (shown > 0) parts.push("Up");
    if (pos < total) parts.push("<RETURN> for more");
    if (doc.search) parts.push("Find <keywords>");
    parts.push("Quit");
    return parts.join(", ") + ", or Help: ";
  });

  /** Lines a screen holds for text above the prompt. */
  const page = $derived(Math.max(4, rows - Math.ceil((promptText.length + input.length + 1) / cols)));

  function chunk(from: number, withTitle: boolean) {
    if (!doc) return;
    const room = page - (withTitle ? 1 : 0);
    const lines: Line[] = [];
    if (withTitle) lines.push([{ t: " ".repeat(Math.max(0, cols - title.length)) }, { t: title.slice(0, cols), s: "ttl" }]);
    const end = Math.min(total, from + room);
    lines.push(...doc.lines.slice(from, end));
    print(lines, gen);
    shown = from;
    pos = end;
  }

  function showDoc(p: Page) {
    gen++;
    title = p.title || display(sim.url, false);
    doc = layout(p.html, { mode: "line", cols, forms: false, tables: false, margin: 0 });
    if (buf.length) print([[]]);
    chunk(0, true);
  }

  let lastPage: Page | null = null;
  $effect(() => {
    const p = sim.page;
    const busy = sim.tab?.busy;
    if (!p || busy || p === lastPage) return;
    lastPage = p;
    untrack(() => showDoc(p));
  });

  const HELP = () => L(
`WWW LINE MODE BROWSER: КОМАНДЫ

Ссылки в документе отмечены числами в квадратных скобках, вот так[1].
Чтобы пойти по ссылке, наберите её номер и нажмите RETURN.
Достаточно набрать заглавные буквы команды.

  <номер>          Перейти по ссылке с этим номером
  <RETURN>         Следующая страница документа
  Up               Предыдущая страница
  Top, BOttom      Начало или конец документа
  Back             Вернуться к предыдущему документу
  HOme             Стартовый документ
  List             Список ссылок этого документа
  Recall [<n>]     Список прочитанных документов; с номером: вернуться к нему
  Go <адрес>       Открыть документ по адресу
  Find <слова>     Поиск, если документ поддерживает поиск
  Manual           Руководство к этой программе
  Help             Эта страница
  Quit             Выход

Шрифты: Glass TTY VT220 (svofski);
PxPlus IBM VGA 8x16 by VileR, int10h.org, CC BY-SA 4.0`,
`WWW LINE MODE BROWSER: COMMANDS

References in a document are shown as numbers in square brackets, like this[1].
To follow one, type its number and press RETURN.
Only the capital letters of a command need to be typed.

  <number>         Follow the reference with that number
  <RETURN>         Show the next page of the document
  Up               Show the previous page
  Top, BOttom      Go to the top or the bottom of the document
  Back             Return to the previous document
  HOme             Go to the home document
  List             List the references in this document
  Recall [<n>]     List the documents visited; with a number, return to one
  Go <address>     Go to the document at that address
  Find <words>     Search, when the document is a searchable index
  Manual           The manual for this program
  Help             This page
  Quit             Leave the browser

Fonts: Glass TTY VT220 (svofski);
PxPlus IBM VGA 8x16 by VileR, int10h.org, CC BY-SA 4.0`);

  const CMDS: [string, number][] = [["back", 1], ["bottom", 2], ["down", 1], ["find", 1], ["go", 1], ["help", 1], ["home", 2], ["list", 1], ["manual", 1], ["quit", 1], ["recall", 1], ["top", 1], ["up", 1]];

  function follow(n: number) {
    const it = doc?.items[n - 1];
    if (!it) { say(L(`Ссылки с номером ${n} в этом документе нет.`, `There is no reference number ${n} in this document.`)); return; }
    if (/^https?:/i.test(it.href)) { window.open(it.href, "_blank", "noopener"); say(L(`${it.href} открыт в настоящем браузере.`, `${it.href} opened in your real browser.`)); return; }
    sim.go(it.href);
  }

  function run(raw: string) {
    print([[{ t: (promptText + raw).slice(0, 400) }]]);
    input = ""; caret = 0;
    const v = raw.trim();
    if (sim.tab?.busy) return;
    if (!v) {
      if (pos < total) chunk(pos, false);
      else say(L("Это конец документа.", "This is the end of the document."));
      return;
    }
    if (/^\d+$/.test(v)) { follow(+v); return; }
    const [w, ...rest] = v.split(/\s+/);
    const arg = rest.join(" ");
    const c = w.toLowerCase();
    const cmd = CMDS.find(([name, min]) => c.length >= min && name.startsWith(c))?.[0];
    switch (cmd) {
      case "back":
        if (sim.canBack) sim.back();
        else say(L("Это первый документ, назад некуда.", "You are at the first document; there is nothing to go back to."));
        break;
      case "down": if (pos < total) chunk(pos, false); else say(L("Это конец документа.", "This is the end of the document.")); break;
      case "up": chunk(Math.max(0, shown - page), shown - page <= 0); break;
      case "top": chunk(0, true); break;
      case "bottom": chunk(Math.max(0, total - page), false); break;
      case "home": sim.home(); break;
      case "go":
        if (arg) sim.go(arg);
        else say(L("Укажите адрес: Go <адрес>", "Give an address: Go <address>"));
        break;
      case "find":
        if (!doc?.search) say(L("Этот документ не поддерживает поиск.", "This document is not a searchable index."));
        else if (!arg) say(L("Укажите слова: Find <слова>", "Give some keywords: Find <keywords>"));
        else sim.go(doc.search + "?q=" + encodeURIComponent(arg));
        break;
      case "list": {
        const its = doc?.items ?? [];
        if (!its.length) { say(L("В этом документе нет ссылок.", "There are no references in this document.")); break; }
        say(L("Ссылки этого документа:", "References from this document:"));
        print(its.map((it, i) => [{ t: `[${i + 1}] `, s: "ref", l: i }, { t: display(it.href, false) }]).flatMap((ln) => (ln[0].t.length + ln[1].t.length > cols ? plain(ln.map((r) => r.t).join(""), cols) : [ln])), gen);
        break;
      }
      case "recall": {
        const h = sim.tab?.h ?? [];
        if (arg && /^\d+$/.test(arg)) {
          const u = h[+arg - 1];
          if (u) sim.go(u);
          else say(L(`Документа с номером ${arg} в списке нет.`, `There is no document number ${arg} in the list.`));
          break;
        }
        say(L("Прочитанные документы:", "Documents visited:"));
        print(h.map((u, i) => {
          const t = sim.visits.find((x) => x.url === u)?.title || display(u, false);
          return [{ t: `  ${String(i + 1).padStart(2)}  ${t}`.slice(0, cols) }];
        }));
        say(L("Наберите Recall <номер>, чтобы вернуться к документу.", "Type Recall <number> to return to a document."));
        break;
      }
      case "help": print(plain(HELP(), cols)); break;
      case "manual": sim.go("wiki.ice/linemode"); break;
      case "quit": sim.exit(); break;
      default:
        say(L(`Команда «${w}» не распознана. Наберите Help, чтобы увидеть список команд.`, `"${w}" is not a command I know. Type Help for a list of commands.`));
    }
  }

  function syncCaret() { caret = field?.selectionStart ?? input.length; }
  function submit(e: SubmitEvent) { e.preventDefault(); run(input); }
  function focus() { field?.focus({ preventScroll: true }); }

  // Keys typed while the prompt is not focused still land in it.
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (typing || e.metaKey || e.ctrlKey || e.altKey) return false;
    if (e.key === "Enter") { run(input); focus(); return true; }
    if (e.key === "Backspace") { input = input.slice(0, -1); caret = input.length; focus(); return true; }
    if (e.key.length === 1) { input += e.key; caret = input.length; focus(); return true; }
    return false;
  };

  $effect(() => {
    if (matchMedia("(hover: hover) and (pointer: fine)").matches) focus();
  });

  function pick(hit: { l?: number }) {
    if (hit.l == null) { focus(); return; }
    input = String(hit.l + 1);
    run(input);
    if (!compact) focus();
  }

  const g = $derived.by(() => {
    const G = grid(rows, cols);
    const promptFull = promptText + input;
    const pr: string[] = [];
    const full = promptFull + " ";
    for (let i = 0; i < full.length; i += cols) pr.push(full.slice(i, i + cols));
    const room = Math.max(0, rows - pr.length);
    const tail = room ? buf.slice(-room) : [];
    tail.forEach((x, i) => putLine(G, i, 0, x.gen === gen ? x.ln : x.ln.map((r) => ({ t: r.t, s: r.s })), (r) => (r.s === "ttl" ? "ttl" : r.l != null ? "ref" : "")));
    const top = tail.length;
    pr.forEach((s, i) => put(G, top + i, 0, s));
    const at = promptText.length + caret;
    const cr = top + Math.floor(at / cols), cc = at % cols;
    if (G[cr]?.[cc]) G[cr][cc] = { ...G[cr][cc], c: "tcur" };
    return G;
  });
  const promptRow = $derived(Math.min(buf.length, Math.max(0, rows - Math.ceil((promptText.length + input.length + 1) / cols))));

  const KEYS: [string, string][] = [["", "RETURN"], ["back", "Back"], ["up", "Up"], ["list", "List"], ["recall", "Recall"], ["help", "Help"], ["quit", "Quit"]];
</script>

<div class="lm" class:compact>
  <div class="screen">
    <TermGrid {g} bind:cols bind:rows onpick={pick} onwheel={(d) => run(d > 0 ? "" : "up")} />
    <form class="cmd" style:top="calc({promptRow} * var(--tm-lh, 16px))" onsubmit={submit}>
      <input bind:this={field} bind:value={input} oninput={syncCaret} onkeyup={syncCaret} onselect={syncCaret} onclick={syncCaret}
        aria-label={L("Команда", "Command")} spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go" />
    </form>
  </div>
  {#if compact}
    <div class="keys" role="toolbar" aria-label={L("Команды", "Commands")}>
      {#each KEYS as [c, label] (label)}
        <button type="button" onclick={() => run(c)}>{label}</button>
      {/each}
    </div>
  {/if}
</div>

<style>
  .lm { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; background: var(--tm-bg, #020c05); color: var(--tm-fg, #39ff6e); }
  .screen { position: relative; flex: 1; min-height: 0; }
  .compact .screen { margin: 8px 6px 0; }
  .cmd { position: absolute; left: 0; right: 0; height: calc(var(--tm-lh, 16px) * 2); margin: 0; }
  .cmd input { width: 100%; height: 100%; opacity: 0; border: 0; padding: 0; font-size: 16px; caret-color: transparent; background: transparent; color: transparent; cursor: text; }
  .lm :global(.ttl) { text-decoration: underline; }
  .lm :global(.ref:hover) { background: var(--tm-fg, #39ff6e); color: var(--tm-bg, #000); text-shadow: none; }
  .keys { flex: none; display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; padding: 6px 6px calc(6px + env(safe-area-inset-bottom)); border-top: 1px solid color-mix(in srgb, var(--tm-fg, #39ff6e) 30%, transparent); }
  .keys button { min-height: 44px; padding: 0 2px; border: 1px solid color-mix(in srgb, var(--tm-fg, #39ff6e) 55%, transparent); border-radius: 4px; background: transparent; color: inherit; font: 13px/1 var(--tm-font, monospace); text-shadow: inherit; cursor: pointer; }
  .keys button:active { background: var(--tm-fg, #39ff6e); color: var(--tm-bg, #000); }
</style>
