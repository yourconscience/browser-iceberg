<!-- Composer: the page editor of the suite. Normal, HTML Tags, Source and Preview show the same page;
     what comes from the source tab is cleaned to plain formatting before it is drawn. -->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Suite, SWin } from "../sm.svelte";
  import { clean, iceLink } from "../sm.svelte";
  import { SM } from "../sm-icons";
  import { isWeb } from "../gecko.svelte";
  import SmWin from "./SmWin.svelte";
  let { suite, w }: { suite: Suite; w: SWin } = $props();
  const T = (ru: string, en: string) => suite.gk.t(ru, en);
  const sim = untrack(() => suite.gk.sim);
  let mode = $state<"normal" | "tags" | "source" | "preview">("normal"), note = $state(""), src = $state(""), block = $state("p"), on = $state<Record<string, boolean>>({});
  let ed = $state<HTMLDivElement>(), range: Range | null = null, shown = "";
  // The edited page goes into the editor when it changes elsewhere (Edit Page, New, the source tab).
  $effect(() => { const p = suite.page; if (ed && p !== shown) { ed.innerHTML = clean(p); shown = p; } });
  $effect(() => { if (ed) return () => { shown = ""; }; });
  function typed() { if (!ed) return; shown = ed.innerHTML; suite.page = shown; suite.savePage(); look(); }
  function look() {
    const s = getSelection(); if (!s?.rangeCount || !ed?.contains(s.anchorNode)) return;
    range = s.getRangeAt(0).cloneRange();
    try { on = Object.fromEntries(["bold", "italic", "underline", "insertUnorderedList", "insertOrderedList", "justifyCenter"].map((c) => [c, document.queryCommandState(c)])); block = document.queryCommandValue("formatBlock") || "p"; } catch { /* the caret is outside */ }
  }
  function cmd(c: string, v?: string) {
    if (!ed) return;
    ed.focus();
    const s = getSelection()!;
    if (range && ed.contains(range.startContainer)) { s.removeAllRanges(); s.addRange(range); } else { s.selectAllChildren(ed); s.collapseToEnd(); }
    document.execCommand(c, false, v); typed();
  }
  function show(m: typeof mode) { if (mode === "source") { suite.page = clean(src); suite.savePage(); } mode = m; if (m === "source") src = suite.page.replace(/(<\/(?:h\d|p|li|ul|ol|tr|table|div|blockquote)>|<hr>|<br>)(?!\n)/g, "$1\n"); }
  function link() { sim.prompt(T("Адрес ссылки", "Link location"), "penguin.ice", (v) => { const u = v.trim(); if (!u) return; const a = document.createElement("a"); a.href = /^https?:/.test(u) ? u : "http://" + u; a.textContent = range && !range.collapsed ? range.toString() : u; cmd("insertHTML", a.outerHTML); }, { title: T("Свойства ссылки", "Link Properties") }); }
  const pic = (b: string) => `<img width="96" height="72" src="data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 72">${b}</svg>`)}">`;
  const PICS = $derived([[T("Айсберг", "Iceberg"), pic(`<rect width="96" height="72" fill="#bfe2fb"/><rect y="34" width="96" height="38" fill="#1d6f9f"/><path d="M18 34 40 8l12 10 8-6 18 22z" fill="#fff"/><path d="M18 34h60L62 64H34z" fill="#8fc7e0"/>`)], [T("Пингвин", "Penguin"), pic(`<rect width="96" height="72" fill="#dff1fb"/><ellipse cx="48" cy="44" rx="17" ry="24" fill="#151a24"/><ellipse cx="48" cy="48" rx="11" ry="18" fill="#fff"/><circle cx="48" cy="22" r="11" fill="#151a24"/><circle cx="44" cy="20" r="2.500" fill="#fff"/><circle cx="52" cy="20" r="2.500" fill="#fff"/><path d="M44 25h8l-4 5z" fill="#ff9d2e"/>`)]]);
  function picture(e: MouseEvent) { suite.gk.openMenu(e, PICS.map(([l, h]) => ({ label: l, act: () => cmd("insertHTML", h) }))); }
  function save() { const h = `<!doctype html>\n<meta charset="utf-8">\n<title>${T("Моя страница", "My page")}</title>\n${clean(suite.page)}\n`; suite.gk.saveFile("page.html", new Blob([h], { type: "text/html" }), "page.html"); note = T("Страница сохранена: page.html", "Page saved: page.html"); }
  function follow(e: MouseEvent) { const a = (e.target as Element).closest("a"); if (!a) return; e.preventDefault(); const u = iceLink(a.getAttribute("href") ?? ""); if (u) suite.visit(u); else note = T("Этой страницы нет в сети .ice", "That page is not on the .ice web"); }
  const FMT = $derived([["bold", "<b>B</b>", T("Полужирный", "Bold")], ["italic", "<i>I</i>", T("Курсив", "Italic")], ["underline", "<u>U</u>", T("Подчёркнутый", "Underline")], ["insertUnorderedList", "•≡", T("Список", "Bulleted list")], ["insertOrderedList", "1≡", T("Нумерованный список", "Numbered list")], ["justifyCenter", "↔", T("По центру", "Align centre")]] as const);
  const MODES = $derived([["normal", T("Обычный", "Normal")], ["tags", T("Теги HTML", "HTML Tags")], ["source", "<HTML> " + T("Исходник", "Source")], ["preview", T("Просмотр", "Preview")]] as const);
  const edit = $derived(mode === "normal" || mode === "tags");
</script>

<SmWin {suite} {w} title="{T('Моя страница', 'My page')} - Composer" status={note}>
  <div class="row"><div class="tbs sp">
    <button class="tb" onclick={() => sim.confirm(T("Начать новую страницу? Текущая сотрётся.", "Start a new page? The current one will be cleared."), () => { suite.page = "<p><br></p>"; suite.savePage(); mode = "normal"; })}>{@html SM.newpage}<span>{T("Создать", "New")}</span></button>
    <button class="tb" onclick={save}>{@html SM.save}<span>{T("Сохранить", "Save")}</span></button>
    <button class="tb" disabled={!isWeb(sim.url)} title={T("Взять страницу, открытую в браузере", "Edit the page open in the browser")} onclick={() => { mode = "normal"; suite.editPage(); }}>{@html SM.c_nav}<span>{T("Из браузера", "Edit Page")}</span></button><i class="vs"></i>
    <button class="tb" disabled={!edit} onclick={link}>{@html SM.link}<span>{T("Ссылка", "Link")}</span></button>
    <button class="tb" disabled={!edit} onclick={picture}>{@html SM.image}<span>{T("Картинка", "Image")}</span></button>
    <button class="tb" disabled={!edit} onclick={() => cmd("insertHTML", `<table border="1" width="60%"><tbody>${"<tr><td>&nbsp;</td><td>&nbsp;</td></tr>".repeat(2)}</tbody></table><p><br></p>`)}>{@html SM.table}<span>{T("Таблица", "Table")}</span></button>
    <button class="tb" disabled={!edit} onclick={() => cmd("insertHorizontalRule")}>{@html SM.rule}<span>{T("Линия", "H. Line")}</span></button>
  </div></div>
  <div class="row fmt"><select class="tf" disabled={!edit} value={block} onchange={(e) => cmd("formatBlock", e.currentTarget.value)} aria-label={T("Стиль абзаца", "Paragraph format")}><option value="p">{T("Абзац", "Paragraph")}</option>{#each [1, 2, 3] as n (n)}<option value="h{n}">{T("Заголовок", "Heading")} {n}</option>{/each}<option value="pre">{T("Как есть", "Preformat")}</option></select>
    {#each FMT as [c, l, t] (c)}<button class:on={on[c]} disabled={!edit} title={t} aria-label={t} onpointerdown={(e) => e.preventDefault()} onclick={() => cmd(c === "justifyCenter" && on[c] ? "justifyLeft" : c)}>{@html l}</button>{/each}</div>
  {#if edit}<div class="pg" class:tags={mode === "tags"} bind:this={ed} contenteditable="true" role="textbox" tabindex="0" aria-multiline="true" aria-label={T("Страница", "Page")} spellcheck="false" oninput={typed} onkeyup={look} onpointerup={look}></div>
  {:else if mode === "source"}<textarea bind:value={src} spellcheck="false" aria-label="HTML"></textarea>
  {:else}<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions --><div class="pg" onclick={follow}>{@html clean(suite.page)}</div>{/if}
  <div class="md" role="tablist">{#each MODES as [m, l] (m)}<button role="tab" aria-selected={mode === m} class:on={mode === m} onclick={() => show(m)}>{l}</button>{/each}</div>
</SmWin>

<style>
  .fmt { align-items: center; gap: 2px; padding: 3px 8px; overflow-x: auto; } .fmt .tf { margin-right: 8px; flex: none; } .fmt button { flex: none; width: 28px; height: 24px; padding: 0; border: 1px solid transparent; background: transparent; font-size: 14px; color: #1d2f66; } .fmt button:hover:not(:disabled), .fmt button.on { background: var(--sm-hi); border-color: var(--sm-hi-line); } .fmt button:disabled { opacity: .4; } :global(.sm.compact) .fmt button { width: 42px; height: 42px; }
  .pg, textarea { flex: 1; min-height: 0; overflow: auto; padding: 12px; background: #fff; color: #000; border: 0; outline: 0; user-select: text; -webkit-user-select: text; } .pg { font: 16px/1.4 "Times New Roman", "Liberation Serif", serif; } .pg :global(h1) { margin: .4em 0; font-size: 2em; } .pg :global(h2) { font-size: 1.5em; } .pg :global(p) { margin: .6em 0; } .pg :global(a) { color: #0000ee; text-decoration: underline; } .pg :global(img) { max-width: 100%; } .pg :global(td) { padding: 3px; } .pg :global(ul), .pg :global(ol) { padding-left: 2em; list-style: revert; } textarea { resize: none; font: 13px/1.5 "JetBrains Mono", Consolas, monospace; }
  .tags :global(:is(h1, h2, h3, p, ul, ol, li, table, td, a, b, i, u, pre, div, strong, em)) { outline: 1px dotted #d99; outline-offset: 1px; } .tags :global(:is(h1, h2, h3, p, ul, ol, table, pre))::before { display: inline-block; margin-right: 5px; padding: 0 3px; background: #ffef9c; border: 1px solid #b99a2a; font: 10px/13px var(--gk-font); color: #000; vertical-align: middle; } .tags :global(h1)::before { content: "H1"; } .tags :global(h2)::before { content: "H2"; } .tags :global(h3)::before { content: "H3"; } .tags :global(p)::before { content: "P"; } .tags :global(ul)::before { content: "UL"; } .tags :global(ol)::before { content: "OL"; } .tags :global(pre)::before { content: "PRE"; }
  .md { flex: none; display: flex; background: var(--sm-st); border-top: 1px solid var(--sm-line); } .md button { padding: 3px 14px 4px; border: 1px solid var(--sm-line); border-top: 0; background: var(--sm-st); } .md button.on { background: #fff; border-bottom: 2px solid #2a5db0; } :global(.sm.compact) .md button { flex: 1; min-height: 42px; padding: 2px; }
</style>
