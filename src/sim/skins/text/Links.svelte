<!--
  Links 2 in text mode on a Linux console, 2003. The title sits on the top line and the status bar
  with the address of the selected link at the bottom. Esc (or a click on the top line) opens the
  menu bar: File, View, Link, Downloads, Setup and Help, every item working, with Links' grey
  pull-downs and double-framed dialogs drawn in characters. Tables are laid out as text tables with
  box-drawing frames. Up and Down move between links, Right or Enter follows, Left goes back.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim, Page } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { load } from "$lib/web/web.js";
  import TermGrid from "./TermGrid.svelte";
  import { layout, grid, put, putLine, fill, frame, separator, markHits, hitLines, clip, lineText, translit, type Doc, type Item, type Run, type Grid } from "./textmode";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  const VER = $derived(b.sim.ver.replace(/^Links\s*/, ""));

  // ---------- options ----------
  interface LOpts { lang: "en" | "ru"; charset: number; frames: number; colors: boolean; tables: boolean; numbered: boolean }
  // svelte-ignore state_referenced_locally
  const savedOpts = sim.getState<Partial<LOpts> | null>("links-options", null);
  // svelte-ignore state_referenced_locally
  let opt = $state<LOpts>({ lang: sim.lang, charset: sim.lang === "ru" ? 2 : 3, frames: 2, colors: true, tables: true, numbered: false, ...(savedOpts ?? {}) });
  const CHARSETS = ["7-bit ASCII", "ISO 8859-1", "KOI8-R", "Unicode UTF-8"];
  const T = (ru: string, en: string) => (opt.lang === "ru" ? ru : en);

  // ---------- state ----------
  let cols = $state(80);
  let rows = $state(25);
  let docSel = $state(-1);
  let docTop = $state(0);
  let values = $state<Record<number, string>>({});
  let source = $state(false);
  let manual = $state(false);
  let query = $state("");
  let lastHit = -1;
  let numBuf = $state("");
  let msg = $state("");
  let caret = $state(0);
  let focused = $state(false);
  /** Typing goes into a form field only once the user has moved onto it. */
  let armed = false;
  let field: HTMLInputElement;
  const posMem = new Map<string, { sel: number; top: number }>();
  /** Set by "back" and "reload": only then the remembered position comes back; a followed link starts at the top. */
  let returning = false;

  interface MItem { label: string; key?: string; act?: () => void; sub?: () => MItem[]; sep?: boolean; dead?: boolean }
  let menu = $state<{ m: number; i: number; open: boolean; sub: number; si: number } | null>(null);

  interface DField { label: string; value: string }
  interface DCheck { label: string; on: boolean; group?: number }
  interface DButton { label: string; act?: (d: Dlg) => void }
  interface Dlg { title: string; text?: string; fields?: DField[]; checks?: DCheck[]; list?: { items: string[]; sel: number }; buttons: DButton[]; focus: number; meter?: () => number }
  let dlg = $state<Dlg | null>(null);

  interface Dl { name: string; url: string; size: number; got: number; t0: number; data: string; type: string }
  let downloads = $state<Dl[]>([]);
  let shell = $state<{ lines: string[]; input: string } | null>(null);

  const H = $derived(Math.max(3, rows - 2));
  const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
  const fileName = (u: string, ext: string) => (u.replace(/^view-source:/, "").replace(/^http:\/\//, "").replace(/[^a-z0-9.]+/gi, "_").replace(/_+$/, "") || "links") + ext;

  const manualHtml = $derived(`<h1>${T("Руководство пользователя Links", "Links User's Manual")}</h1>
<p>${T("Links управляется с клавиатуры и мышью. Меню открывается клавишей Esc или щелчком по верхней строке.", "Links is driven by the keyboard and the mouse. Esc or a click on the top line opens the menu.")}</p>
<h2>${T("Перемещение", "Moving around")}</h2>
<p>${T("Стрелки вверх и вниз выбирают ссылку, стрелка вправо или Enter открывает её, стрелка влево возвращает назад. Пробел и PgDn листают вперёд, b и PgUp назад, Home и End ведут к началу и концу.", "Up and Down select a link, Right or Enter follows it, Left goes back. Space and PgDn page forward, b and PgUp back, Home and End go to the start and the end.")}</p>
<h2>${T("Таблицы", "Tables")}</h2>
<p>${T("Links рисует таблицы рамками из псевдографики. Вид рамок выбирается в Настройки > Параметры терминала, а отключить таблицы можно в Вид > Параметры HTML.", "Links draws tables with box-drawing frames. Choose the frame style in Setup > Terminal options, or turn tables off in View > Html options.")}</p>
<h2>${T("Клавиши", "Keys")}</h2>
<p>g ${T("адрес", "go to URL")}, G ${T("адрес текущей страницы", "go to URL based on the current one")}, / ${T("поиск", "search")}, ? ${T("поиск назад", "search back")}, n/N ${T("следующее и предыдущее", "find next and previous")}, = ${T("сведения о документе", "document info")}, \\ ${T("исходный текст", "document source")}, d ${T("скачать", "download")}, s ${T("закладки", "bookmarks")}, q ${T("выход", "quit")}.</p>
<p><a href="wiki.ice/links">${T("Links в энциклопедии", "Links in the encyclopedia")}</a></p>`);

  const pageHtml = $derived.by(() => {
    if (manual) return manualHtml;
    const p = sim.page;
    if (!p) return "";
    if (source) return `<pre class="tight">${esc(p.html.trim())}</pre>`;
    return p.html;
  });
  const doc: Doc = $derived(layout(pageHtml, {
    mode: "links", cols, forms: !!sim.caps.forms, tables: opt.tables, frames: opt.frames === 0 ? "ascii" : "box",
    numbered: opt.numbered, translit: opt.charset < 2, values, margin: 3,
  }));
  const maxTop = $derived(Math.max(0, doc.lines.length - H));
  const top = $derived(Math.min(docTop, maxTop));
  const sel = $derived(docSel);
  const item: Item | undefined = $derived(sel >= 0 ? doc.items[sel] : undefined);
  const visible = (it: Item | undefined, t = top) => !!it && it.line >= t && it.line < t + H;
  const firstOn = (t: number) => doc.items.findIndex((it) => visible(it, t));
  const valueOf = (i: number) => values[i] ?? doc.items[i]?.value ?? "";
  const title = $derived.by(() => {
    if (manual) return T("Руководство пользователя Links", "Links User's Manual");
    const t = sim.page?.title || display(sim.url, false);
    return opt.charset < 2 ? translit(t) : t;
  });

  let lastPage: Page | null = null;
  $effect(() => {
    const p = sim.page;
    if (!p || p === lastPage) return;
    lastPage = p;
    untrack(() => {
      source = false; manual = false; values = {};
      const m = returning ? posMem.get(sim.url) : undefined;
      returning = false;
      field?.blur();
      docTop = m?.top ?? 0;
      docSel = m && m.sel < doc.items.length ? m.sel : -1;
      armed = false;
    });
  });

  // ---------- browsing ----------
  function go(href: string) {
    if (/^https?:/i.test(href)) { window.open(href, "_blank", "noopener"); msg = T("Открыто в настоящем браузере", "Opened in your real browser"); return; }
    posMem.set(sim.url, { sel: docSel, top: docTop });
    sim.go(href);
  }
  function back() {
    if (manual || source) { manual = false; source = false; return; }
    if (sim.canBack) { posMem.set(sim.url, { sel: docSel, top: docTop }); returning = true; sim.back(); }
  }
  function scrollTo(t: number) { docTop = Math.max(0, Math.min(t, maxTop)); if (!visible(item, docTop)) docSel = firstOn(docTop); }
  function nextLink(d: 1 | -1) {
    let n = -1;
    for (let i = sel + d; i >= 0 && i < doc.items.length; i += d) if (doc.items[i].line >= 0) { n = i; break; }
    if (n >= 0) {
      const it = doc.items[n];
      if (!visible(it)) {
        if (Math.abs(it.line - (d > 0 ? top + H - 1 : top)) > H) { scrollTo(top + d * Math.floor(H / 2)); return; }
        docTop = Math.max(0, Math.min(maxTop, d > 0 ? it.line - H + 1 + Math.floor(H / 3) : it.line - Math.floor(H / 3)));
      }
      docSel = n;
      return;
    }
    scrollTo(top + d * Math.floor(H / 2));
  }
  function activate(i = sel) {
    const it = doc.items[i];
    if (!it) return;
    docSel = i;
    if (it.kind === "a") go(it.href);
    else if (it.kind === "text") { field.value = valueOf(i); field.focus({ preventScroll: true }); }
    else submit(it.form);
  }
  function submit(form: number) {
    const f = doc.forms[form];
    if (!f) return;
    const q = new URLSearchParams();
    for (const i of f.items) { const it = doc.items[i]; if (it.kind === "text" && it.name) q.append(it.name, valueOf(i)); }
    const s = q.toString();
    go((f.action || sim.url) + (s ? "?" + s : ""));
  }
  function find(q: string, d: 1 | -1, after?: number) {
    if (!q) return;
    query = q;
    const hits = hitLines(doc.lines, q, false);
    if (!hits.length) { dialog({ title: T("Поиск", "Search"), text: T(`Строка не найдена: ${q}`, `Search string not found: ${q}`), buttons: [{ label: "OK" }] }); return; }
    const from = after ?? (d > 0 ? top - 1 : top + H);
    const hit = d > 0 ? hits.find((y) => y > from) ?? hits[0] : [...hits].reverse().find((y) => y < from) ?? hits[hits.length - 1];
    lastHit = hit;
    if (hit < top || hit >= top + H) docTop = Math.max(0, Math.min(maxTop, hit - Math.floor(H / 3)));
    const it = doc.items.findIndex((x) => x.line === hit);
    if (it >= 0) docSel = it;
    else if (!visible(item)) docSel = firstOn(docTop);
  }

  // ---------- dialogs ----------
  function dialog(d: Omit<Dlg, "focus"> & { focus?: number }) {
    menu = null;
    dlg = { focus: 0, ...d };
    queueMicrotask(syncField);
  }
  const focusables = (d: Dlg) => (d.fields?.length ?? 0) + (d.list ? 1 : 0) + (d.checks?.length ?? 0) + d.buttons.length;
  function focusKind(d: Dlg, f = d.focus): { k: "field" | "list" | "check" | "button"; i: number } {
    const nf = d.fields?.length ?? 0, nl = d.list ? 1 : 0, nc = d.checks?.length ?? 0;
    if (f < nf) return { k: "field", i: f };
    if (f < nf + nl) return { k: "list", i: 0 };
    if (f < nf + nl + nc) return { k: "check", i: f - nf - nl };
    return { k: "button", i: f - nf - nl - nc };
  }
  function syncField() {
    if (!field) return;
    if (dlg) {
      const fk = focusKind(dlg);
      if (fk.k === "field") {
        const v = dlg.fields![fk.i].value;
        field.value = v;
        caret = v.length;
        field.focus({ preventScroll: true });
        field.setSelectionRange(v.length, v.length);
        return;
      }
    }
    if (document.activeElement === field && !(item?.kind === "text" && !dlg && !menu)) field.blur();
  }
  function closeDlg() { dlg = null; queueMicrotask(syncField); }
  function press(d: Dlg, i: number) {
    const bt = d.buttons[i];
    closeDlg();
    bt?.act?.(d);
  }
  function dlgKey(k: string): boolean {
    const d = dlg!;
    const n = focusables(d);
    const fk = focusKind(d);
    if (k === "Escape") { closeDlg(); return true; }
    if (k === "Tab" || (k === "ArrowDown" && fk.k !== "list") || (k === "ArrowRight" && fk.k === "button")) { d.focus = (d.focus + 1) % n; syncField(); return true; }
    if ((k === "ArrowUp" && fk.k !== "list") || (k === "ArrowLeft" && fk.k === "button")) { d.focus = (d.focus - 1 + n) % n; syncField(); return true; }
    if (fk.k === "list" && d.list) {
      if (k === "ArrowDown") { d.list.sel = Math.min(d.list.items.length - 1, d.list.sel + 1); return true; }
      if (k === "ArrowUp") { if (d.list.sel <= 0) { d.focus = (d.focus - 1 + n) % n; syncField(); } else d.list.sel--; return true; }
      if (k === "Enter") { press(d, 0); return true; }
      return true;
    }
    if (fk.k === "check" && (k === " " || k === "Enter")) {
      const c = d.checks![fk.i];
      if (c.group != null) d.checks!.forEach((x) => { if (x.group === c.group) x.on = x === c; });
      else c.on = !c.on;
      return true;
    }
    if (k === "Enter") { press(d, fk.k === "button" ? fk.i : 0); return true; }
    return fk.k !== "field";
  }

  // ---------- menus ----------
  function history(): MItem[] {
    const seen = [...sim.visits].reverse().slice(0, 14);
    if (!seen.length) return [{ label: T("Пусто", "Empty"), dead: true }];
    return seen.map((v) => ({ label: clip(opt.charset < 2 ? translit(v.title || v.url) : v.title || v.url, 40), act: () => go(v.url) }));
  }
  const MENUS = $derived.by((): { label: string; items: () => MItem[] }[] => [
    { label: T("Файл", "File"), items: () => [
      { label: T("~Перейти по адресу", "~Go to URL"), key: "g", act: gotoDlg },
      { label: T("~Назад", "Go ~back"), key: "z", act: back },
      { label: T("~История", "~History"), sub: history },
      { label: T("О~бновить", "~Reload"), key: "Ctrl-R", act: () => sim.reload() },
      { label: T("~Закладки", "Book~marks"), key: "s", act: bookmarksDlg },
      { label: T("~Добавить закладку", "~Add bookmark"), key: "a", act: addBookmarkDlg },
      { label: "", sep: true },
      { label: T("Сохранить ~как", "~Save as"), act: () => saveDlg(fileName(sim.url, ".html"), (n) => saveBlob(n, htmlOf(sim.page), "text/html")) },
      { label: T("Сохранить ~URL как", "Save ~URL as"), act: saveUrlDlg },
      { label: T("Сохранить ~форматированный документ", "Save ~formatted document"), act: () => saveDlg(fileName(sim.url, ".txt"), (n) => saveBlob(n, dumpText(), "text/plain")) },
      { label: "", sep: true },
      ...(downloads.length ? [{ label: T("~Прервать фоновые соединения", "~Kill background connections"), act: () => { downloads = []; msg = T("Фоновые соединения закрыты", "Background connections killed"); } }] : []),
      { label: T("~Очистить все кэши", "~Flush all caches"), act: () => { posMem.clear(); sim.reload(); msg = T("Кэш очищен", "Caches flushed"); } },
      { label: T("Сведения о ~ресурсах", "Resource ~info"), act: resourceDlg },
      { label: "", sep: true },
      { label: T("~Командная оболочка", "~OS shell"), act: () => { menu = null; shell = { lines: [T("Наберите exit, чтобы вернуться в Links.", "Type exit to return to Links."), ""], input: "" }; queueMicrotask(() => field?.focus()); } },
      { label: "", sep: true },
      { label: T("В~ыход", "E~xit"), key: "q", act: exitDlg },
    ] },
    { label: T("Вид", "View"), items: () => [
      { label: T("~Поиск", "~Search"), key: "/", act: () => searchDlg(1) },
      { label: T("Поиск ~назад", "Search ~backward"), key: "?", act: () => searchDlg(-1) },
      { label: T("Найти ~следующее", "Find ~next"), key: "n", act: () => findNext(1) },
      { label: T("Найти пр~едыдущее", "Find ~previous"), key: "N", act: () => findNext(-1) },
      { label: "", sep: true },
      { label: T("~HTML или текст", "~Toggle html/plain"), key: "\\", act: () => { source = !source; docTop = 0; docSel = -1; queueMicrotask(() => (docSel = firstOn(0))); } },
      { label: T("Сведения о ~документе", "Document ~info"), key: "=", act: infoDlg },
      { label: T("За~головки", "~Header info"), key: "|", act: headerDlg },
      { label: "", sep: true },
      { label: T("Параметры H~TML", "Html ~options"), act: htmlDlg },
      { label: T("Со~хранить параметры HTML", "S~ave html options"), act: saveOptions },
    ] },
    { label: T("Ссылка", "Link"), items: () => {
      if (!item || !visible(item)) return [{ label: T("Ссылка не выбрана", "No link selected"), dead: true }];
      if (item.kind === "a") return [
        { label: T("~Перейти по ссылке", "~Follow link"), key: "Enter", act: () => activate() },
        { label: T("~Скачать ссылку", "~Download link"), key: "d", act: downloadDlg },
      ];
      if (item.kind === "text") return [{ label: T("~Ввести текст", "~Edit field"), key: "Enter", act: () => activate() }, { label: T("~Отправить форму", "~Submit form"), act: () => submit(item!.form) }];
      return [{ label: T("~Отправить форму", "~Submit form"), key: "Enter", act: () => activate() }];
    } },
    { label: T("Загрузки", "Downloads"), items: () => downloads.length
      ? downloads.map((x) => ({ label: `${clip(x.name, 28)} ${String(Math.floor((x.got / x.size) * 100)).padStart(3)}%`, act: () => downloadInfo(x) }))
      : [{ label: T("Загрузок нет", "No downloads"), dead: true }] },
    { label: T("Настройки", "Setup"), items: () => [
      { label: T("~Язык", "~Language"), sub: () => [
        { label: (opt.lang === "en" ? "* " : "  ") + "English", act: () => (opt.lang = "en") },
        { label: (opt.lang === "ru" ? "* " : "  ") + "Русский", act: () => (opt.lang = "ru") },
      ] },
      { label: T("~Кодировка", "~Character set"), sub: () => CHARSETS.map((c, i) => ({ label: (opt.charset === i ? "* " : "  ") + c, act: () => (opt.charset = i) })) },
      { label: T("~Параметры терминала", "~Terminal options"), act: termDlg },
      { label: "", sep: true },
      { label: T("~Сохранить настройки", "~Save options"), act: saveOptions },
    ] },
    { label: T("Помощь", "Help"), items: () => [
      { label: T("~О программе", "~About"), act: () => dialog({ title: T("О программе", "About"), text: `Links ${VER}\n\n${T("Текстовый WWW-браузер", "Text WWW browser")}\n\n${T("Экранный шрифт", "Screen font")}:\nPxPlus IBM VGA 8x16 by VileR, int10h.org, CC BY-SA 4.0`, buttons: [{ label: "OK" }] }) },
      { label: T("~Клавиши", "~Keys"), act: keysDlg },
      { label: T("~Руководство пользователя", "~User's manual"), act: () => { manual = true; docTop = 0; docSel = -1; queueMicrotask(() => (docSel = firstOn(0))); } },
      { label: T("~Домашняя страница", "~Homepage"), act: () => go("wiki.ice/links") },
      { label: T("~Лицензия", "~Copying"), act: () => dialog({ title: T("Лицензия", "Copying"), text: `Links ${VER}\n\n(C) Mikuláš Patočka, Martin Pergel, Petr Kulhavý, Karel Kulhavý\n\n${T("Это свободная программа; её можно распространять и изменять на условиях GNU General Public License версии 2 или (по вашему выбору) любой более поздней версии.", "This program is free software; you can redistribute it and/or modify it under the terms of the GNU General Public License as published by the Free Software Foundation; either version 2 of the License, or (at your option) any later version.")}`, buttons: [{ label: "OK" }] }) },
    ] },
  ]);
  const menuItems = $derived(menu ? MENUS[menu.m].items() : []);
  const subItems = $derived(menu && menu.sub >= 0 && menuItems[menu.sub]?.sub ? menuItems[menu.sub].sub!() : null);

  function openMenu(m = 0, open = true) { menu = { m, i: firstLive(MENUS[m].items(), 0, 1), open, sub: -1, si: 0 }; }
  function firstLive(items: MItem[], from: number, d: 1 | -1) {
    for (let k = 0, i = from; k < items.length; k++, i = (i + d + items.length) % items.length) if (!items[i].sep) return i;
    return 0;
  }
  function runItem(it: MItem, idx: number) {
    if (it.dead || it.sep) return;
    if (it.sub) { menu!.sub = idx; menu!.i = idx; return; }
    menu = null;
    it.act?.();
  }
  function menuKey(k: string): boolean {
    const m = menu!;
    if (m.sub >= 0 && subItems) {
      const list = subItems;
      if (k === "Escape" || k === "ArrowLeft") { m.sub = -1; return true; }
      if (k === "ArrowDown" || k === "ArrowUp") { m.si = firstLive(list, (m.si + (k === "ArrowDown" ? 1 : -1) + list.length) % list.length, k === "ArrowDown" ? 1 : -1); return true; }
      if (k === "Enter" || k === " ") { const it = list[m.si]; if (it && !it.dead) { menu = null; it.act?.(); } return true; }
      return true;
    }
    if (k === "Escape") { if (m.open) m.open = false; else menu = null; return true; }
    if (k === "ArrowRight" && m.open && menuItems[m.i]?.sub) { m.sub = m.i; m.si = 0; return true; }
    if (k === "ArrowRight" || k === "ArrowLeft") { const n = (m.m + (k === "ArrowRight" ? 1 : -1) + MENUS.length) % MENUS.length; openMenu(n, m.open); return true; }
    if (!m.open) {
      if (k === "Enter" || k === "ArrowDown" || k === " ") { m.open = true; m.i = firstLive(menuItems, 0, 1); }
      else if (k.length === 1) { const n = MENUS.findIndex((x) => x.label[0].toLowerCase() === k.toLowerCase()); if (n >= 0) openMenu(n, true); }
      return true;
    }
    if (k === "ArrowDown") { m.i = firstLive(menuItems, (m.i + 1) % menuItems.length, 1); return true; }
    if (k === "ArrowUp") { m.i = firstLive(menuItems, (m.i - 1 + menuItems.length) % menuItems.length, -1); return true; }
    if (k === "Enter" || k === " ") { const it = menuItems[m.i]; if (it) { if (it.sub) { m.sub = m.i; m.si = 0; } else runItem(it, m.i); } return true; }
    if (k.length === 1) {
      const idx = menuItems.findIndex((it) => !it.sep && hotkey(it.label).toLowerCase() === k.toLowerCase());
      if (idx >= 0) { const it = menuItems[idx]; if (it.sub) { m.i = idx; m.sub = idx; m.si = 0; } else runItem(it, idx); }
      return true;
    }
    return true;
  }
  const hotkey = (label: string) => { const i = label.indexOf("~"); return i >= 0 ? label[i + 1] : ""; };
  const plainLabel = (label: string) => label.replace("~", "");

  // ---------- the File, View, Setup actions ----------
  function gotoDlg(prefill = "") {
    dialog({ title: T("Перейти по адресу", "Go to URL"), text: T("Введите адрес", "Enter URL"), fields: [{ label: "", value: prefill }], buttons: [
      { label: "OK", act: (d) => { const v = d.fields![0].value.trim(); if (v) go(v); } }, { label: T("Отмена", "Cancel") }] });
  }
  function searchDlg(d: 1 | -1) {
    dialog({ title: d > 0 ? T("Поиск", "Search") : T("Поиск назад", "Search backward"), text: T("Искать текст", "Search for text"), fields: [{ label: "", value: query }], buttons: [
      { label: "OK", act: (x) => find(x.fields![0].value, d) }, { label: T("Отмена", "Cancel") }] });
  }
  function findNext(d: 1 | -1) {
    if (!query) { searchDlg(d); return; }
    find(query, d, lastHit >= 0 ? lastHit : undefined);
  }
  function saveDlg(name: string, done: (n: string) => void) {
    dialog({ title: T("Сохранить в файл", "Save to file"), text: T("Имя файла", "File name"), fields: [{ label: "", value: name }], buttons: [
      { label: "OK", act: (d) => { const n = d.fields![0].value.trim(); if (n) { done(n); msg = T(`Сохранено: ${n}`, `Saved: ${n}`); } } }, { label: T("Отмена", "Cancel") }] });
  }
  function saveUrlDlg() {
    dialog({ title: T("Сохранить URL", "Save URL"), text: T("Введите адрес", "Enter URL"), fields: [{ label: "", value: item?.kind === "a" ? display(item.href, false) : "" }], buttons: [
      { label: "OK", act: (d) => { const u = d.fields![0].value.trim(); if (u) queueMicrotask(() => startDownload(u)); } }, { label: T("Отмена", "Cancel") }] });
  }
  function htmlOf(p: { title: string; html: string } | null) { return `<!doctype html><meta charset="utf-8"><title>${esc(p?.title ?? "")}</title>\n${p?.html ?? ""}`; }
  function saveBlob(name: string, data: string, type: string) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([data], { type }));
    a.download = name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function dumpText() { return doc.lines.map((l) => lineText(l).trimEnd()).join("\n"); }
  function bookmarksDlg() {
    const list = sim.bookmarks.map((x) => x.title);
    if (!list.length) { dialog({ title: T("Закладки", "Bookmarks"), text: T("Закладок нет.", "No bookmarks."), buttons: [{ label: T("Добавить", "Add"), act: () => queueMicrotask(addBookmarkDlg) }, { label: T("Закрыть", "Close") }] }); return; }
    dialog({ title: T("Менеджер закладок", "Bookmark manager"), list: { items: list, sel: 0 }, focus: 0, buttons: [
      { label: T("Перейти", "Goto"), act: (d) => { const bm = sim.bookmarks[d.list!.sel]; if (bm) go(bm.url); } },
      { label: T("Удалить", "Delete"), act: (d) => { const bm = sim.bookmarks[d.list!.sel]; if (bm) sim.toggleBookmark(bm.url); queueMicrotask(bookmarksDlg); } },
      { label: T("Добавить", "Add"), act: () => queueMicrotask(addBookmarkDlg) },
      { label: T("Закрыть", "Close") }] });
  }
  function addBookmarkDlg() {
    dialog({ title: T("Добавить закладку", "Add bookmark"), fields: [{ label: T("Название", "Name"), value: sim.page?.title ?? "" }, { label: "URL", value: display(sim.url, false) }], buttons: [
      { label: "OK", act: (d) => { const u = d.fields![1].value.trim().replace(/^http:\/\//, ""); if (u && !sim.isBookmarked(u)) sim.toggleBookmark(u, d.fields![0].value.trim() || u); msg = T("Закладка добавлена", "Bookmark added"); } },
      { label: T("Отмена", "Cancel") }] });
  }
  function resourceDlg() {
    const bytes = sim.visits.length * 1800 + (sim.page?.html.length ?? 0);
    dialog({ title: T("Ресурсы", "Resources"), text: T(
      `Ресурсы: ${5 + downloads.length} дескрипторов, ${2 + downloads.length} таймеров.\nСоединения: ${downloads.length} работают, ${downloads.length} передают, 0 ожидают.\nКэш в памяти: ${bytes} байт, ${sim.visits.length} файлов, 0 заблокировано, 0 загружается.\nКэш форматированных документов: ${Math.min(sim.visits.length, 5)} документов, 1 заблокирован.`,
      `Resources: ${5 + downloads.length} handles, ${2 + downloads.length} timers.\nConnections: ${downloads.length} running, ${downloads.length} transferring, 0 keepalive.\nMemory cache: ${bytes} bytes, ${sim.visits.length} files, 0 locked, 0 loading.\nFormatted document cache: ${Math.min(sim.visits.length, 5)} documents, 1 locked.`), buttons: [{ label: "OK" }] });
  }
  function exitDlg() {
    dialog({ title: T("Выход из Links", "Exit Links"), text: downloads.length ? T("Идут фоновые загрузки. Всё равно выйти?", "Background downloads are running. Exit anyway?") : T("Вы действительно хотите выйти из Links?", "Do you really want to exit Links?"), buttons: [
      { label: T("Да", "Yes"), act: () => sim.exit() }, { label: T("Нет", "No") }] });
  }
  function infoDlg() {
    const p = sim.page;
    const lines = [`URL: ${display(sim.url, false)}`, `${T("Размер", "Size")}: ${p?.html.length ?? 0} ${T("байт", "bytes")}`, `${T("Кодировка", "Codepage")}: ${CHARSETS[opt.charset]}`, `${T("Заголовок", "Title")}: ${p?.title ?? ""}`];
    if (item && item.kind === "a") lines.push("", `${T("Ссылка", "Link")}: ${/^https?:/.test(item.href) ? item.href : display(item.href, false)}`);
    dialog({ title: T("Сведения", "Info"), text: lines.join("\n"), buttons: [{ label: "OK" }] });
  }
  function headerDlg() {
    dialog({ title: T("Заголовки", "Header info"), text: `HTTP/1.0 200 OK\nServer: IceServer/1.0\nContent-Type: text/html\nContent-Length: ${sim.page?.html.length ?? 0}\nConnection: close`, buttons: [{ label: "OK" }] });
  }
  function htmlDlg() {
    dialog({ title: T("Параметры HTML", "HTML options"), checks: [{ label: T("Показывать таблицы", "Display tables"), on: opt.tables }, { label: T("Нумеровать ссылки", "Number links"), on: opt.numbered }], buttons: [
      { label: "OK", act: (d) => { opt.tables = d.checks![0].on; opt.numbered = d.checks![1].on; } }, { label: T("Отмена", "Cancel") }] });
  }
  function termDlg() {
    const F = [T("Без рамок", "No frames"), T("Рамки VT 100", "VT 100 frames"), T("Рамки Linux или OS/2", "Linux or OS/2 frames")];
    dialog({ title: T("Параметры терминала", "Terminal options"), checks: [...F.map((label, i) => ({ label, on: opt.frames === i, group: 1 })), { label: T("Использовать цвет", "Use colors"), on: opt.colors }], buttons: [
      { label: "OK", act: (d) => { opt.frames = Math.max(0, d.checks!.findIndex((c) => c.group === 1 && c.on)); opt.colors = d.checks![3].on; } }, { label: T("Отмена", "Cancel") }] });
  }
  function keysDlg() {
    dialog({ title: T("Клавиши", "Keys"), text: T(
      "ESC       меню\n^C, q    выход\n^P, ^N   прокрутка вверх, вниз\nвверх, вниз выбор ссылки\n->        перейти по ссылке\n<-        назад\ng         перейти по адресу\nG         адрес на основе текущего\n/         поиск\n?         поиск назад\nn         найти следующее\nN         найти предыдущее\n=         сведения о документе\n\\         исходный текст\nd         скачать",
      "ESC       display menu\n^C, q     quit\n^P, ^N    scroll up, down\nup, down  select link\n->        follow link\n<-        go back\ng         go to url\nG         go to url based on current url\n/         search\n?         search back\nn         find next\nN         find previous\n=         document info\n\\         document source\nd         download"), buttons: [{ label: "OK" }] });
  }
  function saveOptions() {
    sim.setState("links-options", { ...opt });
    msg = T("Настройки сохранены", "Options saved");
  }
  function downloadDlg() {
    if (!item || item.kind !== "a") return;
    if (/^https?:/.test(item.href)) { go(item.href); return; }
    startDownload(item.href);
  }
  function startDownload(href: string) {
    const u = href.replace(/^http:\/\//, "");
    saveDlg(fileName(u, ".html"), (name) => {
      const pg = load(u, { b, lang: sim.pageLang ?? sim.lang, caps: sim.caps, sim: b.sim }) as Page;
      const data = htmlOf(pg);
      downloads = [...downloads, { name, url: u, size: data.length, got: 0, t0: performance.now(), data, type: "text/html" }];
      msg = T(`Загрузка ${name} в фоне`, `Downloading ${name} in the background`);
    });
  }
  function downloadInfo(x: Dl) {
    dialog({ title: T("Загрузка", "Download"), text: `${display(x.url, false)}\n${T("Файл", "File")}: ${x.name}`, meter: () => { const d = downloads.find((y) => y.name === x.name); return d ? d.got / d.size : 1; }, buttons: [
      { label: T("В фон", "Background") },
      { label: T("Прервать", "Abort"), act: () => (downloads = downloads.filter((y) => y !== x && y.name !== x.name)) }] });
  }
  $effect(() => {
    if (!downloads.length) return;
    const id = setInterval(() => {
      const done: Dl[] = [];
      downloads = downloads.map((d) => {
        const got = Math.min(d.size, d.got + Math.max(400, d.size / 9));
        if (got >= d.size) done.push(d);
        return { ...d, got };
      }).filter((d) => d.got < d.size);
      for (const d of done) { saveBlob(d.name, d.data, d.type); msg = T(`Загрузка завершена: ${d.name}`, `Download complete: ${d.name}`); }
    }, 300);
    return () => clearInterval(id);
  });

  // ---------- OS shell ----------
  function shellRun(cmd: string) {
    const s = shell!;
    const ps = "penguin@floe:~$ ";
    const out = [...s.lines, ps + cmd];
    const [c, ...args] = cmd.trim().split(/\s+/);
    if (c === "exit" || c === "logout") { shell = null; field?.blur(); return; }
    if (!c) {}
    else if (c === "ls") out.push(["links.cfg", "bookmarks.html", ...downloads.map((d) => d.name)].join("  "));
    else if (c === "pwd") out.push("/home/penguin");
    else if (c === "whoami") out.push("penguin");
    else if (c === "echo") out.push(args.join(" "));
    else if (c === "clear") { shell = { lines: [], input: "" }; return; }
    else if (c === "links" || c === "lynx") out.push(T("Links уже запущен: наберите exit.", "Links is already running: type exit."));
    else out.push(`bash: ${c}: ${T("команда не найдена", "command not found")}`);
    shell = { lines: out.slice(-200), input: "" };
  }

  // ---------- keys ----------
  const fieldActive = $derived(!dlg && !menu && !shell && !!item && item.kind === "text");
  function oninput() {
    const v = field.value;
    caret = field.selectionStart ?? v.length;
    if (shell) { shell.input = v; return; }
    if (dlg) { const fk = focusKind(dlg); if (fk.k === "field") dlg.fields![fk.i].value = v; return; }
    if (fieldActive) values = { ...values, [sel]: v };
  }
  function key(k: string, e?: KeyboardEvent): boolean {
    if (shell) {
      if (k === "Enter") { shellRun(shell.input); field.value = ""; return true; }
      return false;
    }
    if (dlg) return dlgKey(k);
    if (menu) return menuKey(k);
    msg = "";
    armed = true;
    if (opt.numbered && /^[0-9]$/.test(k)) { numBuf += k; return true; }
    if (numBuf && k === "Enter") { const n = parseInt(numBuf, 10); numBuf = ""; if (doc.items[n - 1]) { const it = doc.items[n - 1]; docTop = Math.max(0, Math.min(maxTop, it.line - Math.floor(H / 3))); activate(n - 1); } return true; }
    if (numBuf && k === "Escape") { numBuf = ""; return true; }
    switch (k) {
      case "Escape": case "F9": openMenu(0, false); return true;
      case "F10": openMenu(0, true); return true;
      case "ArrowDown": case "Tab": nextLink(1); return true;
      case "ArrowUp": nextLink(-1); return true;
      case "ArrowRight": case "Enter": activate(); return true;
      case "ArrowLeft": case "z": case "Backspace": back(); return true;
      case " ": case "PageDown": scrollTo(top + H); return true;
      case "b": case "PageUp": scrollTo(top - H); return true;
      case "Home": scrollTo(0); return true;
      case "End": scrollTo(maxTop); return true;
      case "g": gotoDlg(); return true;
      case "G": gotoDlg(display(sim.url, false)); return true;
      case "/": searchDlg(1); return true;
      case "?": searchDlg(-1); return true;
      case "n": findNext(1); return true;
      case "N": findNext(-1); return true;
      case "=": infoDlg(); return true;
      case "|": headerDlg(); return true;
      case "\\": source = !source; docTop = 0; docSel = -1; queueMicrotask(() => (docSel = firstOn(0))); return true;
      case "d": if (item?.kind === "a") downloadDlg(); return true;
      case "s": bookmarksDlg(); return true;
      case "a": addBookmarkDlg(); return true;
      case "q": exitDlg(); return true;
      case "Q": sim.exit(); return true;
    }
    return false;
  }
  // svelte-ignore state_referenced_locally
  sim.onKey = (e, typing) => {
    if (e.metaKey || e.altKey) return false;
    if (e.ctrlKey) {
      const k = e.key.toLowerCase();
      if (k === "r") { posMem.set(sim.url, { sel: docSel, top: docTop }); returning = true; sim.reload(); return true; }
      if (k === "n") { scrollTo(top + 1); return true; }
      if (k === "p") { scrollTo(top - 1); return true; }
      if (k === "c") { exitDlg(); return true; }
      return false;
    }
    if (typing) {
      if (shell) return key(e.key, e);
      if (dlg) {
        const fk = focusKind(dlg);
        if (fk.k === "field" && !["Enter", "Escape", "Tab", "ArrowUp", "ArrowDown"].includes(e.key)) return false;
        return dlgKey(e.key);
      }
      if (fieldActive) {
        if (e.key === "ArrowDown" || e.key === "Tab") { field.blur(); nextLink(1); return true; }
        if (e.key === "ArrowUp") { field.blur(); nextLink(-1); return true; }
        if (e.key === "Enter") { submit(item!.form); return true; }
        if (e.key === "Escape") { field.blur(); return true; }
      }
      return false;
    }
    if (shell) { if (e.key.length === 1) { field.focus(); return false; } return key(e.key, e); }
    return key(e.key, e);
  };
  $effect(() => {
    if (!field || dlg || menu || shell) return;
    if (fieldActive) {
      const v = valueOf(sel);
      if (field.value !== v) { field.value = v; caret = v.length; }
      if (armed && matchMedia("(hover: hover) and (pointer: fine)").matches && document.activeElement !== field) field.focus({ preventScroll: true });
    } else if (document.activeElement === field) field.blur();
  });

  // ---------- drawing ----------
  const CLS: Record<string, string> = { a: "a", btn: "a", field: "a", h1: "b", h: "b", b: "b", strong: "b", num: "num", frame: "fr", hit: "hit", hr: "fr" };
  const MB_GAP = 4;
  const barPos = $derived.by(() => { let x = 2; return MENUS.map((m) => { const p = x; x += m.label.length + MB_GAP; return p; }); });

  function drawDialog(G: Grid, d: Dlg) {
    const maxW = Math.max(24, cols - 2);
    const textLines: string[] = [];
    const inner = Math.min(maxW - 8, Math.max(26, d.title.length + 6, ...(d.text ?? "").split("\n").map((l) => l.length), ...(d.checks ?? []).map((c) => c.label.length + 4), ...(d.list?.items ?? []).map((x) => Math.min(48, x.length + 2)), d.buttons.reduce((a, x) => a + x.label.length + 5, 0)));
    for (const raw of (d.text ?? "").split("\n")) {
      if (!d.text) break;
      if (raw.length <= inner) { textLines.push(raw); continue; }
      let line = "";
      for (const w of raw.split(" ")) { if ((line + " " + w).trim().length > inner) { textLines.push(line); line = w; } else line = (line + " " + w).trim(); }
      if (line) textLines.push(line);
    }
    const fields = d.fields ?? [], checks = d.checks ?? [];
    const listH = d.list ? Math.min(d.list.items.length, Math.max(3, rows - 12)) : 0;
    const bodyH = textLines.length + (textLines.length && (fields.length || checks.length || listH) ? 1 : 0) + fields.reduce((a, f) => a + (f.label ? 2 : 1), 0) + listH + checks.length + 1 + 1;
    const W = inner + 8, Hh = bodyH + 4;
    const x0 = Math.max(0, Math.floor((cols - W) / 2)), y0 = Math.max(0, Math.floor((rows - Hh) / 2));
    for (let y = 0; y < Hh; y++) fill(G, y0 + y, x0, W, "dl");
    frame(G, y0 + 1, x0 + 2, Hh - 2, W - 4, opt.frames === 0 ? "ascii" : "double", "dl");
    const tt = ` ${d.title} `;
    put(G, y0 + 1, x0 + Math.floor((W - tt.length) / 2), tt, "dt");
    let y = y0 + 2;
    const cx = x0 + 4;
    for (const l of textLines) put(G, y++, cx, l, "dl");
    if (textLines.length && (fields.length || checks.length || listH)) y++;
    let fi = 0;
    const fk = focusKind(d);
    for (const f of fields) {
      if (f.label) put(G, y++, cx, f.label, "dl");
      const w = inner;
      fill(G, y, cx, w, "df", " ", { a: "dfield:" + fi });
      const from = Math.max(0, f.value.length - w + 1);
      put(G, y, cx, f.value.slice(from), "df", { a: "dfield:" + fi });
      if (fk.k === "field" && fk.i === fi) {
        const c = cx + Math.min(w - 1, (focused ? caret : f.value.length) - from);
        if (G[y]?.[c]) G[y][c] = { ...G[y][c], c: "df tcur" };
      }
      y++; fi++;
    }
    if (d.list) {
      const L = d.list;
      const start = Math.max(0, Math.min(L.sel - listH + 1, L.items.length - listH));
      for (let k = 0; k < listH; k++) {
        const idx = start + k;
        const on = idx === L.sel;
        put(G, y, cx, clip(L.items[idx] ?? "", inner).padEnd(inner), on ? (fk.k === "list" ? "dbs" : "dls") : "dl", { a: "dlist:" + idx });
        y++;
      }
    }
    checks.forEach((c, i) => {
      const mark = c.group != null ? (c.on ? "(*)" : "( )") : c.on ? "[X]" : "[ ]";
      const on = fk.k === "check" && fk.i === i;
      put(G, y, cx, mark, "dl", { a: "dcheck:" + i });
      put(G, y, cx + 4, c.label, "dl", { a: "dcheck:" + i });
      if (on && G[y]?.[cx + 1]) G[y][cx + 1] = { ...G[y][cx + 1], c: "dl tcur" };
      y++;
    });
    if (d.meter) {
      const r = d.meter();
      const w = inner;
      const filled = Math.round(w * r);
      put(G, y, cx, " ".repeat(filled), "dm");
      put(G, y, cx + filled, " ".repeat(w - filled), "df");
      const pct = `${Math.round(r * 100)}%`;
      put(G, y, cx + Math.floor((w - pct.length) / 2), pct, r > 0.5 ? "dm" : "df");
    }
    y++;
    const bw = d.buttons.reduce((a, x) => a + x.label.length + 4, 0) + (d.buttons.length - 1) * 2;
    let bx = x0 + Math.floor((W - bw) / 2);
    d.buttons.forEach((bt, i) => {
      const on = fk.k === "button" && fk.i === i;
      bx = put(G, y, bx, `[ ${bt.label} ]`, on ? "dbs" : "db", { a: "dbtn:" + i }) + 2;
    });
  }

  const g = $derived.by(() => {
    const G = grid(rows, cols);
    if (shell) {
      const ps = "penguin@floe:~$ ";
      const all = [...shell.lines, ps + shell.input];
      const tail = all.slice(-rows);
      tail.forEach((l, y) => put(G, y, 0, clip(l, cols)));
      const y = tail.length - 1, x = Math.min(cols - 1, ps.length + caret);
      if (G[y]?.[x]) G[y][x] = { ...G[y][x], c: "tcur" };
      return G;
    }
    // title or the menu bar
    if (menu) {
      fill(G, 0, 0, cols, "mb");
      MENUS.forEach((m, i) => {
        const x = barPos[i];
        if (i === menu!.m) fill(G, 0, x - 2, m.label.length + 4, "mbs", " ", { a: "bar:" + i });
        put(G, 0, x, m.label, i === menu!.m ? "mbs" : "mb", { a: "bar:" + i });
        if (i !== menu!.m) { fill(G, 0, x - 2, 2, "mb", " ", { a: "bar:" + i }); fill(G, 0, x + m.label.length, 2, "mb", " ", { a: "bar:" + i }); }
      });
    } else {
      const t = clip(title, cols - 1);
      put(G, 0, Math.max(0, cols - 1 - t.length), t, "ttl");
    }
    // page
    const sv = !!item && visible(item);
    for (let y = 0; y < H; y++) {
      const ln = doc.lines[top + y];
      if (!ln) break;
      const shown = query ? markHits(ln, query, false) : ln;
      putLine(G, 1 + y, 0, shown, (r: Run) => (r.s === "hit" ? "hit" : r.l != null && r.l === sel ? "alink" : CLS[r.s ?? ""] ?? ""));
    }
    if (sv && !menu && !dlg) {
      const it = item!;
      const x = it.kind === "text" && focused ? it.col + Math.min(caret, it.size - 1) : it.col;
      const y = 1 + it.line - top;
      if (G[y]?.[x]) G[y][x] = { ...G[y][x], c: G[y][x].c + " tcur" };
    }
    // status bar
    let st = msg;
    if (!st && numBuf) st = numBuf;
    if (!st && sim.tab?.busy) {
      const p = sim.tab.progress;
      st = p < 0.3 ? T("Поиск хоста", "Looking up host") : p < 0.5 ? T("Соединение", "Making connection") : p < 0.7 ? T("Запрос отправлен", "Request sent") : p < 0.85 ? T("Получение заголовков", "Getting headers") : T(`Получено ${Math.round((p * (sim.page?.html.length ?? 3000)) / 102.4) / 10} КБ`, `Received ${Math.round((p * (sim.page?.html.length ?? 3000)) / 102.4) / 10} KB`);
    }
    if (!st && sv) st = item!.kind === "a" ? (/^https?:/.test(item!.href) ? item!.href : display(item!.href, false)) : item!.kind === "text" ? T("Текстовое поле", "Text field") : T("Кнопка отправки формы", "Submit form");
    if (st) put(G, rows - 1, 0, clip(st, cols), "st");
    // pull-down
    if (menu?.open) {
      const items = menuItems;
      const w = Math.min(cols, Math.max(...items.map((it) => plainLabel(it.label).length + (it.key ? it.key.length + 3 : 0) + (it.sub ? 3 : 0))) + 4);
      const h = items.length + 2;
      const x0 = Math.max(0, Math.min(cols - w, barPos[menu.m] - 2));
      const kind = opt.frames === 0 ? "ascii" : "single";
      for (let y = 0; y < h; y++) fill(G, 1 + y, x0, w, "mn");
      frame(G, 1, x0, h, w, kind, "mn");
      items.forEach((it, i) => {
        const y = 2 + i;
        if (it.sep) { separator(G, y, x0, w, kind, "mn"); return; }
        const on = i === menu!.i;
        const cls = on ? "mns" : "mn";
        fill(G, y, x0 + 1, w - 2, cls, " ", { a: "mi:" + i });
        const label = plainLabel(it.label);
        put(G, y, x0 + 2, label, it.dead ? cls + " dead" : cls, { a: "mi:" + i });
        const hk = it.label.indexOf("~");
        if (hk >= 0 && !it.dead) { const cx = x0 + 2 + hk; G[y][cx] = { ...G[y][cx], c: on ? "mhs" : "mhk" }; }
        const right = it.sub ? ">" : it.key ?? "";
        if (right) put(G, y, x0 + w - 2 - right.length, right, cls, { a: "mi:" + i });
      });
      if (subItems && menu.sub >= 0) {
        const si = menu.si;
        const sw = Math.min(cols, Math.max(...subItems.map((it) => plainLabel(it.label).length)) + 4);
        const sh = subItems.length + 2;
        const sx = Math.min(cols - sw, x0 + w - 2), sy = Math.min(Math.max(1, rows - sh - 1), 2 + menu.sub);
        for (let y = 0; y < sh; y++) fill(G, sy + y, sx, sw, "mn");
        frame(G, sy, sx, sh, sw, kind, "mn");
        subItems.forEach((it, i) => {
          const cls = i === si ? "mns" : "mn";
          fill(G, sy + 1 + i, sx + 1, sw - 2, cls, " ", { a: "si:" + i });
          put(G, sy + 1 + i, sx + 2, plainLabel(it.label), it.dead ? cls + " dead" : cls, { a: "si:" + i });
        });
      }
    }
    if (dlg) drawDialog(G, dlg);
    return G;
  });

  function pick(hit: { l?: number; a?: string; r: number }) {
    const a = hit.a;
    if (shell) { field?.focus(); return; }
    if (dlg) {
      const d = dlg;
      if (!a) return;
      const [k, n] = a.split(":");
      const nf = d.fields?.length ?? 0, nl = d.list ? 1 : 0;
      if (k === "dbtn") press(d, +n);
      else if (k === "dfield") { d.focus = +n; syncField(); }
      else if (k === "dlist") { d.focus = nf; if (d.list!.sel === +n) press(d, 0); else d.list!.sel = +n; }
      else if (k === "dcheck") { d.focus = nf + nl + +n; dlgKey(" "); }
      return;
    }
    if (menu) {
      if (a?.startsWith("bar:")) { const m = +a.slice(4); if (menu.m === m && menu.open) menu = null; else openMenu(m, true); return; }
      if (a?.startsWith("mi:")) { const i = +a.slice(3); const it = menuItems[i]; if (it.sub) { menu.i = i; menu.sub = menu.sub === i ? -1 : i; menu.si = 0; } else runItem(it, i); return; }
      if (a?.startsWith("si:")) { const it = subItems?.[+a.slice(3)]; if (it && !it.dead) { menu = null; it.act?.(); } return; }
      menu = null;
      return;
    }
    if (hit.r === 0) { openMenu(0, true); return; }
    if (hit.l != null) activate(hit.l);
  }
  function tap(k: string) {
    if (k === "menu") { if (menu) menu = null; else openMenu(0, true); return; }
    key(k);
    if (dlg?.fields?.length) field.focus({ preventScroll: true });
  }
  const KEYS: [string, string][] = [["menu", "Esc"], ["ArrowUp", "↑"], ["ArrowDown", "↓"], ["ArrowLeft", "←"], ["ArrowRight", "→"], ["PageUp", "PgUp"], ["PageDown", "PgDn"], ["g", "g"]];
</script>

<div class="links" class:mono={!opt.colors} class:compact>
  <div class="screen">
    <TermGrid {g} bind:cols bind:rows onpick={pick} onwheel={(d) => { if (!menu && !dlg && !shell) scrollTo(top + d * 3); }} />
    <input class="kbd" bind:this={field} {oninput} onfocus={() => (focused = true)} onblur={() => (focused = false)}
      onkeyup={() => (caret = field.selectionStart ?? caret)} aria-label={T("Поле ввода", "Input field")}
      spellcheck="false" autocomplete="off" autocapitalize="off" enterkeyhint="go" tabindex="-1" />
  </div>
  {#if compact}
    <div class="keys" role="toolbar" aria-label={T("Клавиши Links", "Links keys")}>
      {#if dlg || shell}
        <button type="button" class="wide" onclick={() => (shell ? key("Enter") : dlgKey("Tab"))}>{shell ? "⏎ Enter" : "Tab"}</button>
        <button type="button" class="wide" onclick={() => (shell ? shellRun("exit") : dlgKey("Enter"))}>{shell ? "exit" : "⏎ Enter"}</button>
        <button type="button" class="wide" onclick={() => (shell ? null : dlgKey("Escape"))} disabled={!!shell}>Esc</button>
        <button type="button" class="wide" onclick={() => field.focus()}>⌨</button>
      {:else}
        {#each KEYS as [k, label] (k)}<button type="button" onclick={() => tap(k)} aria-label={k}>{label}</button>{/each}
      {/if}
    </div>
  {/if}
</div>

<style>
  .links { position: relative; width: 100%; height: 100%; display: flex; flex-direction: column; background: #000; color: #aaa; }
  .screen { position: relative; flex: 1; min-height: 0; }
  .compact .screen { margin: 6px 3px 0; }
  .kbd { position: absolute; left: 0; bottom: 0; width: 100%; height: var(--tm-lh, 16px); opacity: 0; border: 0; padding: 0; font-size: 16px; background: transparent; color: transparent; caret-color: transparent; pointer-events: none; }
  .links :global(.ttl) { color: #aaa; }
  .links :global(.a) { color: #00aaaa; }
  .links :global(.alink) { color: #000; background: #00aaaa; }
  .links :global(.b) { color: #fff; }
  .links :global(.fr) { color: #aaa; }
  .links :global(.num) { color: #aaa; }
  .links :global(.hit) { color: #000; background: #aaa; }
  .links :global(.st) { color: #000; background: #aaa; }
  .links :global(.mb), .links :global(.mn), .links :global(.dl) { color: #000; background: #aaa; }
  .links :global(.mbs), .links :global(.mns), .links :global(.dt), .links :global(.df), .links :global(.dls) { color: #aaa; background: #000; }
  .links :global(.mhk) { color: #aaa; background: #000; }
  .links :global(.mhs) { color: #000; background: #aaa; }
  .links :global(.dead) { color: #555; }
  .links :global(.mns.dead) { color: #555; }
  .links :global(.db) { color: #000; background: #aaa; }
  .links :global(.dbs) { color: #fff; background: #000; }
  .links :global(.dm) { color: #000; background: #00aaaa; }
  .links :global(.a:hover) { color: #55ffff; }
  .mono :global(.tr .a), .mono :global(.tr .b) { color: #fff; }
  .mono :global(.tr .alink) { color: #000; background: #aaa; }
  .mono :global(.tr .dm) { background: #fff; }
  .keys { flex: none; display: grid; grid-template-columns: repeat(8, 1fr); gap: 4px; padding: 6px 4px calc(6px + env(safe-area-inset-bottom)); background: #111; border-top: 1px solid #333; }
  .keys button { min-height: 44px; border: 1px solid #555; border-bottom-width: 3px; border-radius: 5px; background: #2a2a2a; color: #ddd; font: 14px/1 var(--tm-font, monospace); cursor: pointer; padding: 0; }
  .keys button:active { background: #aaa; color: #000; }
  .keys button:disabled { opacity: .4; }
  .keys .wide { grid-column: span 2; }
</style>
