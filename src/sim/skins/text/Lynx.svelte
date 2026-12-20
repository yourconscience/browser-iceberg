<!--
  Lynx 2.8 on a Linux console, 1999. The page is paginated to the screen with the title and page
  number on the top line and the status and two help lines at the bottom. Up and Down move the
  highlighted link, Right or Return follows it, Left goes back. g goes to a URL, / searches, o opens
  the forms-based Options Menu whose settings change how Lynx behaves, p prints (to a file or the
  screen), d downloads, a and v handle bookmarks, = shows document info, \ the source, l the list of
  links, Delete the history, k the key map, ? the help, q quits after asking. Colours follow the
  lynx.lss colour style that shipped with Lynx. On a phone the same keys sit under the screen.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Page } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { load } from "$lib/web/web.js";
  import TermGrid from "./TermGrid.svelte";
  import { layout, grid, put, putLine, fill, frame, markHits, hitLines, clip, lineText, translit, type Doc, type Item, type Run } from "./textmode";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();

  const T = (ru: string, en: string) => sim.t(ru, en);
  const VER = $derived(b.sim.ver.replace(/^Lynx\s*/, ""));

  // ---------- options (O)ptions Menu) ----------
  interface LOpts { user: number; search: number; keypad: number; vi: number; charset: number; color: number; cursor: number }
  // svelte-ignore state_referenced_locally
  const DEF: LOpts = { user: 0, search: 0, keypad: 0, vi: 0, charset: sim.lang === "ru" ? 1 : 0, color: 1, cursor: 0 };
  // svelte-ignore state_referenced_locally
  const saved = sim.getState<LOpts | null>("lynx-options", null);
  let opt = $state<LOpts>({ ...DEF, ...(saved ?? {}) });
  let saveToDisk = $state(!!saved);
  const OPTS = () => [
    { key: "user", label: T("Режим пользователя", "User mode"), values: [T("Новичок", "Novice"), T("Средний", "Intermediate"), T("Опытный", "Advanced")] },
    { key: "search", label: T("Тип поиска", "Type of Search"), values: [T("Без учёта регистра", "Case insensitive"), T("С учётом регистра", "Case sensitive")] },
    { key: "keypad", label: T("Режим цифр", "Keypad mode"), values: [T("Цифры как стрелки", "Numbers act as arrows"), T("Ссылки нумеруются", "Links are numbered")] },
    { key: "vi", label: T("Клавиши vi", "VI keys"), values: ["OFF", "ON"] },
    { key: "charset", label: T("Кодировка экрана", "Display character set"), values: ["Western (ISO-8859-1)", "Cyrillic (KOI8-R)"] },
    { key: "color", label: T("Показывать цвет", "Show color"), values: ["OFF", "ON"] },
    { key: "cursor", label: T("Показывать курсор", "Show cursor"), values: ["OFF", "ON"] },
  ] as { key: keyof LOpts; label: string; values: string[] }[];
  const SECTIONS: [string, string, (keyof LOpts)[]][] = [
    ["Общие настройки", "General Preferences", ["user", "search"]],
    ["Клавиатура", "Keyboard Input", ["keypad", "vi"]],
    ["Экран и кодировка", "Display and Character Set", ["charset", "color", "cursor"]],
  ];

  // ---------- state ----------
  let cols = $state(80);
  let rows = $state(25);
  /** Lynx's own screens (options, help, history...) stacked over the document. */
  interface Screen { kind: string; title: string; html: string; sel: number; top: number; values: Record<number, string>; checks: Record<number, boolean>; data?: any }
  let stack = $state<Screen[]>([]);
  let docSel = $state(-1);
  let docTop = $state(0);
  let values = $state<Record<number, string>>({});
  let source = $state(false);
  let query = $state("");
  type Prompt = { label: string; value: string; kind: "text" | "keys"; keys?: Record<string, () => void>; done?: (v: string) => void };
  let prompt = $state<Prompt | null>(null);
  let msg = $state<{ text: string; alert?: boolean } | null>(null);
  let popup = $state<{ item: number; i: number } | null>(null);
  let printout = $state<{ lines: string[]; top: number } | null>(null);
  let caret = $state(0);
  let focused = $state(false);
  /** Typing goes into a form field once the user has moved onto it (not the moment a page loads). */
  let armed = false;
  let lastHit = -1;
  let field: HTMLInputElement;
  const posMem = new Map<string, { sel: number; top: number }>();
  /** Set by "back" and "reload": only then the remembered position comes back; a followed link starts at the top. */
  let returning = false;

  const cur = $derived(stack.length ? stack[stack.length - 1] : null);
  const novice = $derived(opt.user === 0);
  const H = $derived(Math.max(3, rows - 1 - (novice ? 3 : 1)));
  const statusRow = $derived(novice ? rows - 3 : rows - 1);
  const cs = $derived(opt.search === 1);

  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);

  const pageHtml = $derived.by(() => {
    if (cur) return cur.html;
    const p = sim.page;
    if (!p) return "";
    if (source) return `<pre class="tight">${esc(p.html.trim())}</pre>`;
    return p.html;
  });
  const doc: Doc = $derived(layout(pageHtml, {
    mode: "lynx", cols, forms: !!cur || !!sim.caps.forms, tables: true, numbered: opt.keypad === 1 && !cur,
    translit: opt.charset === 0, values: cur ? cur.values : values, checks: cur?.checks, margin: 3,
  }));
  const pages = $derived(Math.max(1, Math.ceil(doc.lines.length / H)));
  const top = $derived.by(() => {
    const t = cur ? cur.top : docTop;
    return Math.max(0, Math.min(Math.floor(t / H) * H, (pages - 1) * H));
  });
  const sel = $derived(cur ? cur.sel : docSel);
  const item: Item | undefined = $derived(sel >= 0 ? doc.items[sel] : undefined);
  const title = $derived.by(() => {
    if (cur) return cur.title;
    const t = sim.page?.title || display(sim.url, false);
    const shown = opt.charset === 0 ? translit(t) : t;
    return source ? T("Исходный текст: ", "Source of: ") + shown : shown;
  });

  function setSel(i: number) { if (cur) cur.sel = i; else docSel = i; }
  function setTop(t: number) { if (cur) cur.top = t; else docTop = t; }
  function setValue(i: number, v: string) { if (cur) cur.values = { ...cur.values, [i]: v }; else values = { ...values, [i]: v }; }
  const valueOf = (i: number) => (cur ? cur.values[i] : values[i]) ?? doc.items[i]?.value ?? "";
  const onPage = (it: Item | undefined, t = top) => !!it && it.line >= t && it.line < t + H;
  function firstOn(t: number) { return doc.items.findIndex((it) => onPage(it, t)); }

  // a new document: restore the position Lynx remembers for it, or start at the top
  let lastPage: Page | null = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === lastPage) return;
    lastPage = p;
    untrack(() => {
      source = false;
      values = {};
      const m = returning ? posMem.get(sim.url) : undefined;
      returning = false;
      field?.blur();
      docTop = m?.top ?? 0;
      docSel = m && m.sel < doc.items.length ? m.sel : firstOn(docTop);
      armed = false;
      if (p.kind === "error") msg = { text: T("Внимание!: Не удаётся открыть документ.", "Alert!: Unable to access document."), alert: true };
    });
  });

  // ---------- navigation ----------
  function go(href: string) {
    if (/^https?:/i.test(href)) { window.open(href, "_blank", "noopener"); msg = { text: T("Открыто в настоящем браузере: ", "Opened in your real browser: ") + href }; return; }
    if (!cur) posMem.set(sim.url, { sel: docSel, top: docTop });
    stack = [];
    sim.go(href);
  }
  function back() {
    if (printout) { printout = null; return; }
    if (stack.length) { stack = stack.slice(0, -1); return; }
    if (source) { source = false; return; }
    if (sim.canBack) { posMem.set(sim.url, { sel: docSel, top: docTop }); returning = true; sim.back(); }
    else msg = { text: T("Вы уже в начале списка истории.", "You are already at the first document") };
  }
  function nextLink() {
    const n = doc.items.findIndex((it, i) => i > sel && it.line >= 0);
    if (n >= 0 && onPage(doc.items[n])) { setSel(n); return; }
    if (top + H < doc.lines.length) { const t = top + H; setTop(t); setSel(n >= 0 && onPage(doc.items[n], t) ? n : firstOn(t)); return; }
    if (n < 0) msg = { text: T("Вы на последней странице.", "You are on the last page of this document.") };
  }
  function prevLink() {
    let p = -1;
    for (let i = sel - 1; i >= 0; i--) if (doc.items[i].line >= 0) { p = i; break; }
    if (p >= 0 && onPage(doc.items[p])) { setSel(p); return; }
    if (top > 0) {
      const t = top - H;
      setTop(t);
      if (p >= 0 && onPage(doc.items[p], t)) setSel(p);
      else { let last = -1; doc.items.forEach((it, i) => { if (onPage(it, t)) last = i; }); setSel(last); }
      return;
    }
    if (p < 0) msg = { text: T("Вы на первой странице.", "You are already at the top of this document.") };
  }
  function pageBy(d: number) {
    const t = top + d * H;
    if (t < 0) { msg = { text: T("Вы на первой странице.", "You are already at the top of this document.") }; return; }
    if (t >= doc.lines.length) { msg = { text: T("Вы на последней странице.", "You are already at the end of this document.") }; return; }
    setTop(t);
    setSel(firstOn(t));
  }
  function edge(end: boolean) {
    const t = end ? (pages - 1) * H : 0;
    setTop(t);
    setSel(firstOn(t));
  }
  function activate(i = sel) {
    const it = doc.items[i];
    if (!it) { msg = { text: T("Здесь нет ссылки.", "No link chosen") }; return; }
    setSel(i);
    if (it.kind === "a") { if (it.href.startsWith("lynx:")) internal(it.href.slice(5)); else go(it.href); return; }
    if (it.kind === "select") { popup = { item: i, i: Math.max(0, it.options.indexOf(valueOf(i))) }; return; }
    if (it.kind === "check") { if (cur) cur.checks = { ...cur.checks, [i]: !(cur.checks[i] ?? it.checked) }; return; }
    submit(it.form);
  }
  function submit(form: number) {
    const f = doc.forms[form];
    if (!f) return;
    if (cur) return;
    const q = new URLSearchParams();
    for (const i of f.items) { const it = doc.items[i]; if (it.kind === "text" && it.name) q.append(it.name, valueOf(i)); }
    const s = q.toString();
    msg = { text: T("Отправка формы...", "Submitting form...") };
    go((f.action || sim.url) + (s ? "?" + s : ""));
  }

  // ---------- prompts on the status line ----------
  function ask(label: string, value: string, done: (v: string) => void) {
    prompt = { label, value, kind: "text", done };
    caret = value.length;
    queueMicrotask(() => { if (field) { field.value = value; field.focus({ preventScroll: true }); field.setSelectionRange(value.length, value.length); } });
  }
  function choose(label: string, keys: Record<string, () => void>) { prompt = { label, value: "", kind: "keys", keys }; }
  function endPrompt(ok: boolean) {
    const p = prompt;
    prompt = null;
    field?.blur();
    if (!p) return;
    if (ok && p.kind === "text") p.done?.(p.value);
    else if (!ok) msg = { text: T("Отменено!", "Cancelled!") };
  }
  function whereis(q: string, after = top - 1) {
    if (!q) return;
    query = q;
    const hits = hitLines(doc.lines, q, cs);
    const next = hits.find((y) => y > after) ?? hits[0];
    if (next == null) { msg = { text: `'${q}' ${T("не найдено!", "not found!")}` }; return; }
    if (next <= after) msg = { text: T("Поиск продолжен с начала документа.", "Search wrapped to the top of the document.") };
    lastHit = next;
    const t = Math.floor(next / H) * H;
    setTop(t);
    const it = doc.items.findIndex((x) => x.line === next);
    setSel(it >= 0 ? it : firstOn(t));
  }

  // ---------- Lynx's own pages ----------
  function open(kind: string, title: string, html: string, data?: any) {
    const s: Screen = { kind, title, html, sel: -1, top: 0, values: {}, checks: {}, data };
    stack = [...stack, s];
    const top = stack[stack.length - 1];
    top.sel = firstOn(0);
  }
  const pad = (s: string, n: number) => esc(s) + "\u00a0".repeat(Math.max(1, n - s.length));
  function optionsHtml(o: LOpts, save: boolean) {
    const all = OPTS();
    const w = Math.max(...all.map((x) => x.label.length)) + 1;
    return `<h1>${esc(T("Меню настроек", "Options Menu"))} (Lynx Version ${esc(VER)})</h1>
<p><a href="lynx:accept">${T("Принять изменения", "Accept Changes")}</a> - <a href="lynx:reset">${T("Сбросить изменения", "Reset Changes")}</a> - ${T("Стрелка влево отменяет изменения", "Left Arrow cancels changes")} - <a href="lynx:help">${T("СПРАВКА!", "HELP!")}</a></p>
<p>${T("Сохранить настройки на диск", "Save options to disk")}: <input type="checkbox" name="save"${save ? " checked" : ""}></p>
${SECTIONS.map(([ru, en, keys]) => `<p><b>${T(ru, en)}</b><br>${keys.map((k) => { const d = all.find((x) => x.key === k)!; return `${pad(d.label, w)}: <select name="${k}">${d.values.map((v, i) => `<option${i === o[k] ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>`; }).join("<br>")}</p>`).join("\n")}`;
  }
  function openOptions() { open("options", T("Меню настроек", "Options Menu"), optionsHtml(opt, saveToDisk)); }
  function acceptOptions() {
    const s = cur!;
    const all = OPTS();
    const next = { ...opt };
    let save = saveToDisk;
    doc.items.forEach((it, i) => {
      if (it.kind === "select") { const d = all.find((x) => x.key === it.name); if (d) next[d.key] = Math.max(0, d.values.indexOf(s.values[i] ?? it.value)); }
      if (it.kind === "check" && it.name === "save") save = s.checks[i] ?? it.checked;
    });
    opt = next;
    saveToDisk = save;
    if (save) sim.setState("lynx-options", next);
    else sim.setState("lynx-options", null);
    stack = stack.slice(0, -1);
    msg = { text: save ? T("Настройки сохранены.", "Options saved!") : T("Настройки приняты.", "Options accepted.") };
  }

  const KEYSTROKES = () => T(
`ДВИЖЕНИЕ:      Стрелка вниз    - Следующая ссылка
               Стрелка вверх   - Предыдущая ссылка
               Стрелка вправо,
               Return, Enter   - Перейти по выбранной ссылке
               Стрелка влево   - Вернуться к предыдущему документу

ПРОКРУТКА:     +, ПРОБЕЛ       - Следующая страница (Page-Down)
               -, b            - Предыдущая страница (Page-Up)
               Home, End       - Начало и конец документа

ВИД:           \\               - Исходный текст и обратно
               =               - Сведения о документе и ссылке

ПРОЧЕЕ:        ? (или h)       - Справка (этот экран)
               a               - Добавить документ или ссылку в закладки
               d               - Скачать ссылку
               g               - Перейти по адресу
               G               - Изменить адрес текущего документа
               k               - Текущая раскладка клавиш
               l               - Список ссылок документа
               m               - Вернуться на главный экран
               o               - Настройки
               p               - Печать в файл или на экран
               q               - Выход (Q: без вопроса)
               /               - Поиск строки в документе
               n               - Следующее совпадение
               v               - Закладки
               <delete>        - Список истории
               ^R              - Перезагрузить документ`,
`MOVEMENT:      Down arrow      - Highlight next topic
               Up arrow        - Highlight previous topic
               Right arrow,
               Return, Enter   - Jump to highlighted topic
               Left arrow      - Return to previous topic

SCROLLING:     +, SPACE        - Scroll down to next page (Page-Down)
               -, b            - Scroll up to previous page (Page-Up)
               Home, End       - Go to the top or bottom of the document

DISPLAY:       \\               - Toggle document source/rendered view
               =               - Show info about current document, URL & link

OTHER:         ? (or h)        - Help (this screen)
               a               - Add the current link or document to bookmarks
               d               - Download the current link
               g               - Goto a user specified URL or file
               G               - Edit the current document's URL and go to it
               k               - Show the current key map
               l               - List references (links) in current document
               m               - Return to main screen
               o               - Set your options
               p               - Print to a file or the screen
               q               - Quit (Capital 'Q' for quick quit)
               /               - Search for a string within the current document
               n               - Go to the next search string
               v               - View the bookmark file
               <delete>        - History list (of previous documents)
               ^R              - Reload current file and refresh the screen`);

  function keymapHtml() {
    const vi = opt.vi === 1;
    const rowsK: [string, string, string, string][] = [
      ["^R", "RELOAD", "перезагрузить документ", "reload the current document"],
      ["SPACE, +", "NEXT_PAGE", "следующая страница документа", "view the next page of the document"],
      ["b, -", "PREV_PAGE", "предыдущая страница документа", "view the previous page of the document"],
      ["/", "WHEREIS", "искать в текущем документе", "search within the current document"],
      ["n", "NEXT", "следующее совпадение", "search for the next occurrence"],
      ["=", "INFO", "сведения о документе и ссылке", "display information on current document and link"],
      ["?" + (vi ? "" : ", h"), "HELP", "справка", "display help on using the browser"],
      ["\\", "SOURCE", "исходный текст или документ", "toggle source/presentation for current document"],
      ["a", "ADD_BOOKMARK", "добавить в закладки", "add current document to bookmark list"],
      ["d", "DOWNLOAD", "скачать текущую ссылку", "download the current link to your computer"],
      ["g", "GOTO", "перейти по адресу", "goto a random URL"],
      ["G", "ECGOTO", "изменить адрес документа", "edit the current document's URL and go to it"],
      [vi ? "K" : "k", "KEYMAP", "показать раскладку", "display the current key map"],
      ["l", "LIST", "список ссылок документа", "list the references (links) in the current document"],
      ["m", "MAIN_MENU", "главный экран", "return to the first screen (home page)"],
      ["o", "OPTIONS", "настройки", "display and change option settings"],
      ["p", "PRINT", "печать документа", "display printer options for the current document"],
      ["q", "QUIT", "выход с вопросом", "quit the browser"],
      ["Q", "ABORT", "выход без вопроса", "quit the browser unconditionally"],
      ["v", "VIEW_BOOKMARK", "закладки", "view the bookmark list"],
      ["Up Arrow" + (vi ? ", k" : ""), "PREV_LINK", "предыдущая ссылка", "make the previous link current"],
      ["Down Arrow" + (vi ? ", j" : ""), "NEXT_LINK", "следующая ссылка", "make the next link current"],
      ["Left Arrow" + (vi ? ", h" : ""), "PREV_DOC", "назад к предыдущему документу", "go back to the previous document"],
      ["Right Arrow" + (vi ? ", l" : ""), "ACTIVATE", "перейти по текущей ссылке", "go to the document given by the current link"],
      ["Delete", "HISTORY", "список истории", "display stack of currently-suspended documents"],
      ["Home, End", "HOME, END", "начало и конец документа", "go to the beginning or end of the current document"],
    ];
    const kw = 14, aw = 14;
    return `<h1>${T("Текущая раскладка клавиш", "Current Key Map")}</h1><pre class="tight">${esc(`  ${"Key".padEnd(kw)}${"Lynx Action".padEnd(aw)}\n  ${"---".padEnd(kw)}${"-----------".padEnd(aw)}\n`)}${rowsK.map(([k, a, ru, en]) => esc(`  ${k.padEnd(kw)}${a.padEnd(aw)}${T(ru, en)}`)).join("\n")}</pre>`;
  }

  function internal(what: string) {
    switch (what) {
      case "accept": acceptOptions(); return;
      case "reset": if (cur) { cur.values = {}; cur.checks = {}; } msg = { text: T("Изменения сброшены.", "Changes reset.") }; return;
      case "help": help(); return;
      case "keystrokes": open("keys", T("Команды клавиатуры", "Keystroke Commands"), `<h1>${T("Команды клавиатуры Lynx", "Lynx Keystroke Commands")}</h1><pre class="tight">${esc(KEYSTROKES())}</pre>`); return;
      case "keymap": open("keymap", T("Текущая раскладка клавиш", "Current Key Map"), keymapHtml()); return;
      case "guide": open("guide", T("Руководство пользователя Lynx", "Lynx Users Guide"), guideHtml()); return;
      case "save-local": printSave(); return;
      case "print-screen": printScreen(); return;
      case "save-disk": downloadSave(); return;
      default:
        if (what.startsWith("rm:")) {
          const u = what.slice(3);
          choose(T("Удалить ссылку из закладок? (y/n) ", "Remove link from bookmark file? (y/n) "), {
            y: () => { if (sim.isBookmarked(u)) sim.toggleBookmark(u); refreshBookmarks(); msg = { text: T("Готово!", "Done!") }; },
            n: () => (msg = { text: T("Отменено!", "Cancelled!") }),
          });
        }
    }
  }
  function help() {
    open("help", T("Справка Lynx", "Lynx Help Menu"), `<h1>${T("Справка Lynx", "Lynx Help Menu")}</h1>
<p>${T(`Вы пользуетесь Lynx ${esc(VER)}.`, `You are using Lynx Version ${esc(VER)}.`)}</p>
<p>${T("Справка есть по таким темам:", "On-line help is available for the following subjects:")}</p>
<ul><li><a href="lynx:keystrokes">${T("Команды клавиатуры", "Key-stroke Commands")}</a></li>
<li><a href="lynx:keymap">${T("Текущая раскладка клавиш", "Current Key Map")}</a></li>
<li><a href="lynx:guide">${T("Руководство пользователя Lynx", "Lynx Users Guide")}</a></li>
<li><a href="wiki.ice/lynx">${T("О программе Lynx", "About Lynx")}</a></li></ul>
<p>${T("Стрелка влево возвращает к документу.", "Press the Left Arrow to return to your document.")}</p>
<p>${T("Экранный шрифт", "Screen font")}: PxPlus IBM VGA 8x16 by VileR, int10h.org, CC BY-SA 4.0</p>`);
  }
  function guideHtml() {
    return `<h1>${T("Руководство пользователя Lynx", "Lynx Users Guide")} ${esc(VER)}</h1>
<p>${T("Lynx: полноэкранный браузер для текстовых терминалов. Он показывает документ страницами по размеру экрана, а ссылки выделены цветом.", "Lynx is a full-screen browser for character-cell terminals. It shows a document a screenful at a time, with the links highlighted.")}</p>
<h2>${T("Как ходить по ссылкам", "Navigating")}</h2>
<p>${T("Стрелки вверх и вниз переносят выделение по ссылкам, стрелка вправо или Return открывает выделенную, стрелка влево возвращает назад. Пробел и b листают страницы.", "Up and Down arrows move the highlight between links, Right arrow or Return follows the highlighted one, Left arrow goes back. Space and b page through the document.")}</p>
<h2>${T("Формы", "Forms")}</h2>
<p>${T("В текстовое поле можно сразу печатать. Return отправляет форму, стрелки вверх и вниз уводят из поля.", "Type straight into a text field. Return submits the form; the Up and Down arrows move off the field.")}</p>
<h2>${T("Настройки", "Options")}</h2>
<p>${T("Клавиша o открывает меню настроек. В режиме новичка внизу видны две строки подсказки, в опытном режиме вместо них показан адрес выбранной ссылки.", "The o key opens the Options Menu. In Novice mode two lines of help sit at the bottom of the screen; in Advanced mode the status line shows the address of the selected link instead.")}</p>
<p><a href="lynx:keystrokes">${T("Команды клавиатуры", "Key-stroke Commands")}</a> | <a href="wiki.ice/lynx">${T("О программе Lynx", "About Lynx")}</a></p>`;
  }
  function info() {
    const p = sim.page;
    const it = !cur ? item : undefined;
    const lines = doc.lines.length;
    const row = (k: string, v: string) => `${"\u00a0".repeat(Math.max(0, 14 - k.length))}${esc(k)}: ${esc(v)}<br>`;
    open("info", T("Сведения о документе", "Information about the current document"), `<h1>${T("ВЫ НА СТРАНИЦЕ СВЕДЕНИЙ", "YOU HAVE REACHED THE INFORMATION PAGE")}</h1>
<p>Lynx Version ${esc(VER)}</p>
<p><b>${T("Документ, который вы смотрите", "File that you are currently viewing")}</b><br>
${row("Linkname", p?.title ?? "")}${row("URL", display(sim.url, false))}${row("Charset", opt.charset === 1 ? "koi8-r" : "iso-8859-1 (assumed)")}${row("Server", "IceServer/1.0")}${row(T("размер", "size"), `${lines} ${T("строк", "lines")}`)}${row(T("режим", "mode"), source ? "source" : "normal")}</p>
${it ? `<p><b>${T("Выбранная ссылка", "Link that you currently have selected")}</b><br>${row("Linkname", it.text || it.value)}${it.kind === "a" ? row("URL", display(it.href, false)) : row(T("Поле формы", "Form field"), it.name)}</p>` : `<p>${T("Ссылка не выбрана.", "No link is selected.")}</p>`}`);
  }
  function historyPage() {
    const h = sim.tab?.h ?? [];
    const title = (u: string) => sim.visits.find((v) => v.url === u)?.title || display(u, false);
    open("history", T("История Lynx", "Lynx History Page"), `<h1>${T("История Lynx", "Lynx History Page")}</h1>
<p>${T("Вы выбирали:", "You selected:")}</p>
<p>${[...h].map((u, i) => ({ u, i })).reverse().map(({ u, i }) => `${i}. <a href="${esc(u)}">${esc(title(u))}</a>${i === sim.tab.i ? T(" (текущий)", " (current)") : ""}`).join("<br>")}</p>`);
  }
  function listPage() {
    const its = doc.items.filter((x) => x.kind === "a");
    if (!its.length) { msg = { text: T("В документе нет ссылок.", "Document has no links.") }; return; }
    open("list", T("Ссылки", "References"), `<h1>${T("Ссылки", "References")}</h1><p>${T("Видимые ссылки:", "Visible links:")}</p><p>${its.map((x, i) => `${String(i + 1).padStart(3, "\u00a0")}. <a href="${esc(x.href)}">${esc(/^https?:/.test(x.href) ? x.href : display(x.href, false))}</a>`).join("<br>")}</p>`);
  }
  function bookmarksHtml() {
    return `<h1>${T("Файл закладок", "Bookmark file")}</h1>
<p>${T("Удалять ссылки можно командой удаления закладки, обычно это клавиша R. Файл можно править и обычным текстовым редактором.", "You can delete links using the remove bookmark command. It is usually the 'R' key but may have been remapped by you or your system administrator. This file may also be edited with a standard text editor.")}</p>
${sim.bookmarks.length ? `<ol>${sim.bookmarks.map((x) => `<li><a href="${esc(x.url)}">${esc(x.title)}</a></li>`).join("")}</ol>` : `<p>${T("Закладок пока нет.", "There are no bookmarks yet.")}</p>`}`;
  }
  function refreshBookmarks() { const s = stack.find((x) => x.kind === "bookmarks"); if (s) { s.html = bookmarksHtml(); s.sel = Math.min(s.sel, sim.bookmarks.length - 1); } }
  function fileName(u: string, ext: string) { return (u.replace(/^view-source:/, "").replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "lynx") + ext; }
  function printMenu() {
    const n = doc.lines.length;
    open("print", T("Печать Lynx", "Lynx Printing Options"), `<h1>${T("Печать Lynx", "Lynx Printing Options")}</h1>
<p>${T("Документ", "Document")}: ${esc(sim.page?.title ?? "")}<br>${T("Строк", "Number of lines")}: ${n}<br>${T("Страниц", "Number of pages")}: ${Math.max(1, Math.ceil(n / 66))} (${T("примерно", "approximately")})<br>${T("В странице 66 строк.", "Pages are 66 lines long.")}</p>
<p>${T("Обычные способы печати:", "Standard print options:")}</p>
<ul><li><a href="lynx:save-local">${T("Сохранить в локальный файл", "Save to a local file")}</a></li><li><a href="lynx:print-screen">${T("Печать на экран", "Print to the screen")}</a></li></ul>`);
  }
  // The rendered text as Lynx would dump it.
  function dumpText() {
    const d = layout(sim.page?.html ?? "", { mode: "lynx", cols: 78, forms: !!sim.caps.forms, tables: true, numbered: true, translit: opt.charset === 0, margin: 3 });
    const refs = d.items.filter((x) => x.kind === "a");
    return [...d.lines.map((l) => lineText(l).trimEnd()), "", T("Ссылки", "References"), "", ...refs.map((x, i) => `${String(i + 1).padStart(4)}. ${/^https?:/.test(x.href) ? x.href : display(x.href, false)}`)].join("\n");
  }
  function saveBlob(name: string, data: string, type: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function printSave() {
    ask(T("Введите имя файла: ", "Please enter a file name: "), fileName(sim.url, ".txt"), (v) => {
      if (!v.trim()) return;
      saveBlob(v.trim(), dumpText(), "text/plain");
      stack = stack.slice(0, -1);
      msg = { text: T(`Сохранено в ${v.trim()}`, `Saved to ${v.trim()}`) };
    });
  }
  function printScreen() { stack = stack.slice(0, -1); printout = { lines: dumpText().split("\n"), top: 0 }; }
  function downloadMenu() {
    const it = !cur ? item : undefined;
    if (!it || it.kind !== "a" || it.href.startsWith("lynx:")) { msg = { text: T("Здесь нечего скачивать.", "Nothing to download.") }; return; }
    if (/^https?:/.test(it.href)) { go(it.href); return; }
    open("download", T("Скачивание Lynx", "Lynx Download Options"), `<h1>${T("Скачивание Lynx", "Lynx Download Options")}</h1>
<p>${T("Ссылка", "Downloaded link")}: ${esc(display(it.href, false))}<br>${T("Предлагаемое имя файла", "Suggested file name")}: ${esc(fileName(it.href, ".html"))}</p>
<p>${T("Способы скачивания:", "Standard download options:")}</p><ul><li><a href="lynx:save-disk">${T("Сохранить на диск", "Save to disk")}</a></li></ul>`, it.href);
  }
  function downloadSave() {
    const href = cur?.data as string;
    ask(T("Введите имя файла: ", "Enter a filename: "), fileName(href, ".html"), (v) => {
      const name = v.trim();
      if (!name) return;
      const u = href.replace(/^http:\/\//, "");
      const pg = load(u, { b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: b.sim }) as Page;
      saveBlob(name, `<!doctype html><meta charset="utf-8"><title>${esc(pg.title)}</title>\n${pg.html}`, "text/html");
      stack = stack.slice(0, -1);
      msg = { text: T(`Сохранено в ${name}`, `Saved to ${name}`) };
    });
  }
  function addBookmark() {
    const it = !cur ? item : undefined;
    const doDoc = () => {
      if (!sim.url || sim.isBookmarked()) { msg = { text: T("Документ уже в закладках.", "Document is already in the bookmark file.") }; return; }
      sim.toggleBookmark(); msg = { text: T("Готово!", "Done!") }; refreshBookmarks();
    };
    const doLink = () => {
      if (!it || it.kind !== "a" || /^(https?|lynx):/.test(it.href)) { msg = { text: T("Нет ссылки.", "No link chosen") }; return; }
      if (!sim.isBookmarked(it.href)) sim.toggleBookmark(it.href, it.text || it.href);
      msg = { text: T("Готово!", "Done!") }; refreshBookmarks();
    };
    choose(T("Сохранить Д)окумент или С)сылку в закладки, или О)тмена? (d,l,c): ", "Save D)ocument or L)ink to bookmark file or C)ancel? (d,l,c): "), {
      d: doDoc, l: doLink, c: () => (msg = { text: T("Отменено!", "Cancelled!") }),
    });
  }

  // ---------- keys ----------
  const fieldActive = $derived(!!item && item.kind === "text" && !prompt && !popup && !printout);
  const editing = $derived(!!prompt && prompt.kind === "text" || fieldActive);
  $effect(() => {
    // keep the hidden input in step with whatever is being edited
    if (!field) return;
    if (prompt?.kind === "text") return;
    if (fieldActive && item) {
      const v = valueOf(sel);
      if (field.value !== v) { field.value = v; caret = v.length; }
      if (armed && matchMedia("(hover: hover) and (pointer: fine)").matches && document.activeElement !== field) field.focus({ preventScroll: true });
    } else if (document.activeElement === field) field.blur();
  });
  function oninput() {
    const v = field.value;
    caret = field.selectionStart ?? v.length;
    if (prompt?.kind === "text") prompt.value = v;
    else if (fieldActive) setValue(sel, v);
  }

  function press(k: string, e?: KeyboardEvent): boolean {
    if (prompt) {
      if (prompt.kind === "keys") {
        const fn = prompt.keys?.[k.toLowerCase()] ?? (k === "Enter" ? prompt.keys?.y : undefined);
        if (fn) { prompt = null; fn(); return true; }
        if (k === "Escape") { endPrompt(false); return true; }
        return true;
      }
      if (k === "Enter") { endPrompt(true); return true; }
      if (k === "Escape") { endPrompt(false); return true; }
      return false;
    }
    if (popup) {
      const it = doc.items[popup.item];
      if (k === "ArrowDown") popup.i = Math.min(it.options.length - 1, popup.i + 1);
      else if (k === "ArrowUp") popup.i = Math.max(0, popup.i - 1);
      else if (k === "Enter" || k === "ArrowRight") { setValue(popup.item, it.options[popup.i]); popup = null; }
      else if (k === "Escape" || k === "ArrowLeft") popup = null;
      return true;
    }
    if (printout) {
      const ph = rows - 2;
      if (k === "Enter" || k === "Escape" || k === "ArrowLeft") printout = null;
      else if (k === " " || k === "PageDown" || k === "+") { if (printout.top + ph < printout.lines.length) printout.top += ph; }
      else if (k === "b" || k === "PageUp" || k === "-") printout.top = Math.max(0, printout.top - ph);
      return true;
    }
    msg = null;
    armed = true;
    const vi = opt.vi === 1;
    if (opt.keypad === 1 && !cur && /^[0-9]$/.test(k)) {
      ask(T("Перейти по ссылке номер: ", "Follow link (or goto link or page) number: "), k, (v) => {
        const n = parseInt(v, 10);
        if (n >= 1 && n <= doc.items.length) activate(n - 1);
        else msg = { text: T("Нет ссылки с таким номером.", "Link number out of range.") };
      });
      return true;
    }
    if (vi) {
      if (k === "j") { nextLink(); return true; }
      if (k === "k") { prevLink(); return true; }
      if (k === "h") { back(); return true; }
      if (k === "l") { activate(); return true; }
      if (k === "K") { internal("keymap"); return true; }
    }
    switch (k) {
      case "ArrowDown": case "Tab": nextLink(); return true;
      case "ArrowUp": prevLink(); return true;
      case "ArrowRight": case "Enter": activate(); return true;
      case "ArrowLeft": case "Backspace": if (k === "Backspace" && !e?.repeat && !cur) { historyPage(); return true; } back(); return true;
      case "Delete": historyPage(); return true;
      case " ": case "PageDown": case "+": pageBy(1); return true;
      case "b": case "PageUp": case "-": pageBy(-1); return true;
      case "Home": edge(false); return true;
      case "End": edge(true); return true;
      case "g": ask(T("Открыть URL: ", "URL to open: "), "", (v) => { if (v.trim()) go(v.trim()); }); return true;
      case "G": ask(T("Изменить URL: ", "URL to open: "), display(sim.url, false), (v) => { if (v.trim()) go(v.trim()); }); return true;
      case "/": ask(T("Что искать: ", "Enter a whereis query: "), query, (v) => whereis(v.trim())); return true;
      case "n": if (query) whereis(query, lastHit >= top && lastHit < top + H ? lastHit : top - 1); else msg = { text: T("Сначала задайте поиск клавишей /", "No previous search; use / first.") }; return true;
      case "o": case "O": if (cur?.kind !== "options") openOptions(); return true;
      case "p": case "P": printMenu(); return true;
      case "d": case "D": downloadMenu(); return true;
      case "k": internal("keymap"); return true;
      case "?": case "h": case "H": help(); return true;
      case "=": info(); return true;
      case "\\": if (cur) return true; source = !source; docTop = 0; docSel = -1; queueMicrotask(() => (docSel = firstOn(0))); return true;
      case "l": case "L": listPage(); return true;
      case "a": case "A": addBookmark(); return true;
      case "v": case "V": open("bookmarks", T("Файл закладок", "Bookmark file"), bookmarksHtml()); return true;
      case "R": if (cur?.kind === "bookmarks" && item?.kind === "a") internal("rm:" + item.href); return true;
      case "m": case "M": stack = []; source = false; go(sim.homeUrl); return true;
      case "z": if (sim.tab?.busy) { sim.stop(); msg = { text: T("Прервано.", "Interrupted!") }; } return true;
      case "q": choose(T("Вы действительно хотите выйти? (y) ", "Are you sure you want to quit? (y) "), { y: () => sim.exit(), n: () => (msg = { text: T("Отменено!", "Cancelled!") }) }); return true;
      case "Q": sim.exit(); return true;
    }
    return false;
  }

  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (e.metaKey || e.altKey) return false;
    if (e.ctrlKey) {
      if (e.key === "r" || e.key === "R") { posMem.set(sim.url, { sel: docSel, top: docTop }); returning = true; sim.reload(); return true; }
      if (e.key === "g" || e.key === "G") { if (prompt) endPrompt(false); else if (sim.tab?.busy) sim.stop(); return true; }
      return false;
    }
    if (typing) {
      if (prompt) return press(e.key, e);
      if (fieldActive) {
        if (e.key === "ArrowDown" || e.key === "Tab") { field.blur(); nextLink(); return true; }
        if (e.key === "ArrowUp") { field.blur(); prevLink(); return true; }
        if (e.key === "Enter") { submit(item!.form); return true; }
        if (e.key === "Escape") { field.blur(); return true; }
      }
      return false;
    }
    return press(e.key, e);
  };

  // ---------- touch and mouse ----------
  function pick(hit: { l?: number; a?: string }) {
    if (hit.a === "status" && editing) { field?.focus(); return; }
    if (hit.a?.startsWith("pop:") && popup) { setValue(popup.item, doc.items[popup.item].options[+hit.a.slice(4)]); popup = null; return; }
    if (hit.a?.startsWith("key:") && prompt?.kind === "keys") { press(hit.a.slice(4)); return; }
    if (hit.l == null || prompt || popup) return;
    const it = doc.items[hit.l];
    if (!it) return;
    if (it.kind === "text") { setSel(hit.l); field.value = valueOf(hit.l); field.focus({ preventScroll: true }); return; }
    activate(hit.l);
  }
  function key(k: string) {
    if (k === "g" || k === "/" || k === "G") { press(k); field?.focus({ preventScroll: true }); return; }
    if (prompt?.kind === "text" && k === "Enter") { endPrompt(true); return; }
    press(k);
  }

  // ---------- the screen ----------
  const CLS: Record<string, string> = { a: "a", h1: "h1", h: "hx", b: "b", strong: "strong", em: "em", code: "code", hr: "hr", li: "li", bul: "bul", img: "img", field: "fld", btn: "a", num: "num", frame: "", hit: "hit" };
  const STATUS = $derived.by(() => {
    if (sim.tab?.busy && !cur) {
      const p = sim.tab.progress, host = display(sim.url, false).split("/")[2] || sim.url;
      if (p < 0.25) return T(`Поиск ${host}.`, `Looking up ${host}.`);
      if (p < 0.5) return T(`Соединение с ${host}.`, `Making HTTP connection to ${host}.`);
      if (p < 0.65) return T("Отправка запроса HTTP.", "Sending HTTP request.");
      if (p < 0.85) return T("Запрос HTTP отправлен; ждём ответа.", "HTTP request sent; waiting for response.");
      return T(`Получено ${Math.max(1, Math.round((sim.page?.html.length ?? 2048) / 1024 * p))} КБ данных.`, `Read ${Math.max(1, Math.round((sim.page?.html.length ?? 2048) / 1024 * p))} KB of data.`);
    }
    if (item && onPage(item)) {
      if (item.kind === "text") return T("(Текстовое поле) Печатайте текст. Стрелки вверх и вниз или Tab уводят из поля.", "(Text entry field) Enter text. Use UP or DOWN arrows or tab to move off.");
      if (item.kind === "submit") return T("(Кнопка отправки) Стрелка вправо или Return отправляет форму.", "(Form submit button) Use right-arrow or <return> to submit.");
      if (item.kind === "select") return T("(Список) Нажмите Return и выберите вариант стрелками.", "(Option list) Hit return and use arrow keys and return to select option.");
      if (item.kind === "check") return T("(Флажок) Стрелка вправо или Return переключает.", "(Checkbox Field) Use right-arrow or <return> to toggle.");
      if (opt.user === 2 && item.kind === "a") return item.href.startsWith("lynx:") ? "" : /^https?:/.test(item.href) ? item.href : display(item.href, false);
    }
    if (top + H < doc.lines.length) return T("-- пробел: следующая страница --", "-- press space for next page --");
    return novice ? T("Команды: стрелки для движения, '?' справка, 'q' выход, '<-' назад.", "Commands: Use arrow keys to move, '?' for help, 'q' to quit, '<-' to go back.") : "";
  });

  const g = $derived.by(() => {
    const G = grid(rows, cols);
    if (printout) {
      const ph = rows - 2;
      printout.lines.slice(printout.top, printout.top + ph).forEach((l, y) => put(G, y, 0, clip(l, cols)));
      const more = printout.top + ph < printout.lines.length;
      put(G, rows - 1, 0, clip(more ? T("-- пробел: дальше; Return: вернуться в Lynx --", "-- press space for more, <return> to return to Lynx --") : T("Нажмите Return, чтобы вернуться в Lynx.", "Press <return> to return to Lynx."), cols), "status", { a: "status" });
      return G;
    }
    // title line
    const pg = pages > 1 ? ` (p${Math.floor(top / H) + 1} ${T("из", "of")} ${pages})` : "";
    const head = clip(title, Math.max(4, cols - pg.length - 1)) + pg;
    put(G, 0, Math.max(0, cols - head.length - 1), head, "ttl");
    // the page
    const selVisible = item && onPage(item);
    for (let y = 0; y < H; y++) {
      const ln = doc.lines[top + y];
      if (!ln) break;
      const shown = query ? markHits(ln, query, cs) : ln;
      putLine(G, 1 + y, 0, shown, (r: Run) => (r.s === "hit" ? "hit" : r.l != null && r.l === sel ? "alink" : CLS[r.s ?? ""] ?? ""));
    }
    // the cursor: on the edited field, or on the current link when Show cursor is ON
    if (fieldActive && selVisible && focused) {
      const x = item!.col + Math.min(caret, item!.size - 1), y = 1 + item!.line - top;
      if (G[y]?.[x]) G[y][x] = { ...G[y][x], c: G[y][x].c + " tcur" };
    } else if (opt.cursor === 1 && selVisible && !prompt) {
      const y = 1 + item!.line - top, x = item!.col;
      if (G[y]?.[x]) G[y][x] = { ...G[y][x], c: G[y][x].c + " tcur" };
    }
    // status line
    if (prompt) {
      const x = put(G, statusRow, 0, prompt.label, "", { a: "status" });
      if (prompt.kind === "text") {
        const avail = cols - x - 1;
        const v = prompt.value;
        const from = Math.max(0, caret - avail);
        put(G, statusRow, x, v.slice(from, from + avail), "", { a: "status" });
        const cx = x + caret - from;
        if (G[statusRow]?.[cx]) G[statusRow][cx] = { ...G[statusRow][cx], c: "tcur", a: "status" };
      } else {
        let kx = x;
        for (const k of Object.keys(prompt.keys ?? {})) kx = put(G, statusRow, kx, ` ${k} `, "pk", { a: "key:" + k }) + 1;
      }
    } else if (msg) put(G, statusRow, 0, clip(msg.text, cols), msg.alert ? "alert" : "status");
    else if (STATUS) put(G, statusRow, 0, clip(STATUS, cols), sim.tab?.busy || STATUS.startsWith("--") || STATUS.startsWith("(") ? "status" : "");
    // two lines of help for novices
    if (novice) {
      const l1 = T("  Стрелки: вверх и вниз по ссылкам. Вправо: открыть; влево: назад.", "  Arrow keys: Up and Down to move.  Right to follow a link; Left to go back.");
      const l2 = T(" H)Справка O)Настройки P)Печать G)Адрес M)Главная Q)Выход /=поиск [del]=история", " H)elp O)ptions P)rint G)o M)ain screen Q)uit /=search [delete]=history list ");
      put(G, rows - 2, 0, clip(l1, cols), "help");
      put(G, rows - 1, 0, clip(l2, cols), "help");
    }
    // select pop-up
    if (popup) {
      const it = doc.items[popup.item];
      const w = Math.min(cols - 2, Math.max(...it.options.map((o) => o.length)) + 4);
      const h = it.options.length + 2;
      const y0 = Math.max(1, Math.min(rows - h - 1, 1 + it.line - top + 1));
      const x0 = Math.max(0, Math.min(cols - w - 1, it.col));
      for (let y = 0; y < h; y++) fill(G, y0 + y, x0, w, "mbg");
      frame(G, y0, x0, h, w, "single", "mbg");
      it.options.forEach((o, i) => put(G, y0 + 1 + i, x0 + 1, (" " + o).padEnd(w - 2), i === popup!.i ? "mact" : "ment", { a: "pop:" + i }));
    }
    return G;
  });

  const KEYS1: [string, string][] = [["ArrowUp", "↑"], ["ArrowDown", "↓"], ["ArrowLeft", "←"], ["ArrowRight", "→"], [" ", "PgDn"], ["b", "PgUp"], ["/", "/"], ["Enter", "⏎"]];
  const KEYS2: [string, string][] = [["g", "g"], ["o", "o"], ["p", "p"], ["d", "d"], ["a", "a"], ["k", "k"], ["?", "?"], ["q", "q"]];
</script>

<div class="lynx" class:mono={opt.color === 0} class:compact>
  <div class="screen">
    <TermGrid {g} bind:cols bind:rows onpick={pick} onwheel={(d) => (printout ? press(d > 0 ? " " : "b") : pageBy(d))} />
    <input class="kbd" style:top="calc({prompt ? statusRow : Math.max(1, item && onPage(item) ? 1 + item.line - top : statusRow)} * var(--tm-lh, 16px))"
      bind:this={field} {oninput} onfocus={() => (focused = true)} onblur={() => (focused = false)} onkeyup={() => (caret = field.selectionStart ?? caret)} onclick={() => (caret = field.selectionStart ?? caret)}
      aria-label={prompt?.label ?? T("Поле формы", "Form field")} spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go" tabindex="-1" />
  </div>
  {#if compact}
    <div class="keys" role="toolbar" aria-label={T("Клавиши Lynx", "Lynx keys")}>
      {#if prompt?.kind === "keys"}
        {#each Object.keys(prompt.keys ?? {}) as k (k)}<button type="button" class="wide" onclick={() => press(k)}>{k}</button>{/each}
        <button type="button" class="wide" onclick={() => press("Escape")}>Esc</button>
      {:else if prompt}
        <button type="button" class="wide" onclick={() => endPrompt(true)}>⏎ Enter</button>
        <button type="button" class="wide" onclick={() => endPrompt(false)}>Esc</button>
      {:else}
        {#each KEYS1 as [k, label] (k)}<button type="button" onclick={() => key(k)} aria-label={k}>{label}</button>{/each}
        {#each KEYS2 as [k, label] (k)}<button type="button" onclick={() => key(k)}>{label}</button>{/each}
      {/if}
    </div>
  {/if}
</div>

<style>
  .lynx { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; background: #000; color: #aaa; }
  .screen { position: relative; flex: 1; min-height: 0; }
  .compact .screen { margin: 6px 3px 0; }
  .kbd { position: absolute; left: 0; width: 100%; height: var(--tm-lh, 16px); opacity: 0; border: 0; padding: 0; font-size: 16px; background: transparent; color: transparent; caret-color: transparent; pointer-events: none; }
  /* lynx.lss */
  .lynx :global(.ttl) { color: #aaa; }
  .lynx :global(.a) { color: #55ff55; }
  .lynx :global(.alink) { color: #ffff55; }
  .lynx :global(.h1) { color: #ffff55; background: #0000aa; }
  .lynx :global(.hx) { color: #fff; }
  .lynx :global(.b) { color: #ff5555; }
  .lynx :global(.strong) { color: #ff5555; }
  .lynx :global(.em) { color: #5555ff; }
  .lynx :global(.code) { color: #00aaaa; }
  .lynx :global(.hr) { color: #ffff55; }
  .lynx :global(.li) { color: #aa00aa; }
  .lynx :global(.bul) { color: #aa5500; }
  .lynx :global(.img) { color: #aa5500; }
  .lynx :global(.fld) { color: #55ff55; }
  .lynx :global(.hit) { color: #aa00aa; background: #00aaaa; }
  .lynx :global(.status) { color: #ffff55; background: #0000aa; }
  .lynx :global(.alert) { color: #ffff55; background: #aa0000; }
  .lynx :global(.help) { color: #aaa; }
  .lynx :global(.pk) { color: #000; background: #aaa; }
  .lynx :global(.mbg) { color: #000; background: #aaa; }
  .lynx :global(.ment) { color: #aaa; background: #000; }
  .lynx :global(.mact) { color: #ffff55; background: #000; }
  .lynx :global(.a:hover), .lynx :global(.fld:hover) { color: #ffff55; }
  /* Show color: OFF */
  .mono :global(.tr span) { color: #aaa; background: #000; }
  .mono :global(.tr .a), .mono :global(.tr .fld), .mono :global(.tr .h1), .mono :global(.tr .hx), .mono :global(.tr .b), .mono :global(.tr .strong) { color: #fff; }
  .mono :global(.tr .alink), .mono :global(.tr .status), .mono :global(.tr .alert), .mono :global(.tr .hit), .mono :global(.tr .pk), .mono :global(.tr .mbg), .mono :global(.tr .mact) { color: #000; background: #aaa; }
  .keys { flex: none; display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; padding: 6px 4px calc(6px + env(safe-area-inset-bottom)); background: #111; border-top: 1px solid #333; }
  .keys button { min-height: 42px; border: 1px solid #555; border-bottom-width: 3px; border-radius: 5px; background: #2a2a2a; color: #ddd; font: 15px/1 var(--tm-font, monospace); cursor: pointer; padding: 0; }
  .keys button:active { background: #aaa; color: #000; }
  .keys .wide { grid-column: span 2; }
</style>
