<!-- Notepad: documents really save to My Documents and can be downloaded; word wrap, time and date, find. -->
<script lang="ts">
  import type { WinShell } from "../win.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, type Menu } from "$sim/parts/menus";
  import { os, simNow, clock, dateShort, type Aux } from "../os.svelte";

  let { win, w }: { win: WinShell; w: Aux } = $props();
  const t = (ru: string, en: string) => win.t(ru, en);
  // svelte-ignore state_referenced_locally
  let text = $state<string>(w.data?.text ?? "");
  // svelte-ignore state_referenced_locally
  let name = $state<string>(w.data?.name ?? "");
  // svelte-ignore state_referenced_locally
  let saved = $state(text);
  let wrap = $state(true);
  let ta: HTMLTextAreaElement;
  let bar = $state<"" | "save" | "open" | "find">("");
  let q = $state("");
  let note = $state("");
  const dirty = $derived(text !== saved);
  const retitle = () => { const x = os.win(w.id); if (x) x.title = `${name || t("Безымянный", "Untitled")} - ${t("Блокнот", "Notepad")}`; };
  function write(as: string) {
    const n = /\.[a-z]+$/i.test(as.trim()) ? as.trim() : as.trim() + ".txt";
    if (!as.trim()) return;
    const d = win.docs.find((x) => x.name === n);
    if (d) d.text = text; else win.docs.push({ name: n, text });
    win.saveDocs(); name = n; saved = text; bar = ""; retitle();
  }
  function save() { if (name) write(name); else { q = t("Заметка", "Note"); bar = "save"; } }
  function insert(s: string) { const a = ta.selectionStart, b = ta.selectionEnd; text = text.slice(0, a) + s + text.slice(b); queueMicrotask(() => { ta.focus(); ta.selectionStart = ta.selectionEnd = a + s.length; }); }
  function load(n: string) { const d = win.docs.find((x) => x.name === n); if (!d) return; text = saved = d.text; name = n; bar = ""; retitle(); }
  function find() {
    if (!q) return;
    const from = ta.selectionEnd, low = text.toLowerCase(), i = low.indexOf(q.toLowerCase(), from), j = i < 0 ? low.indexOf(q.toLowerCase()) : i;
    note = j < 0 ? t(`Не удаётся найти «${q}»`, `Cannot find "${q}"`) : "";
    if (j >= 0) { ta.focus(); ta.setSelectionRange(j, j + q.length); }
  }
  const menus = $derived<Menu[]>([
    { label: t("Файл", "File"), items: [
      { label: t("Создать", "New"), act: () => { text = saved = ""; name = ""; retitle(); } },
      { label: t("Открыть...", "Open..."), act: () => (bar = "open"), disabled: !win.docs.length },
      { label: t("Сохранить", "Save"), key: "Ctrl+S", act: save, disabled: !dirty && !!name },
      { label: t("Сохранить как...", "Save As..."), act: () => { q = name || t("Заметка", "Note"); bar = "save"; } }, SEP,
      { label: t("Выход", "Exit"), act: () => os.close(w.id) },
    ] },
    { label: t("Правка", "Edit"), items: [
      { label: t("Выделить всё", "Select All"), act: () => ta.select() },
      { label: t("Время и дата", "Time/Date"), key: "F5", act: () => { const n = simNow(win.sim.year); insert(`${clock(n)} ${dateShort(n)}`); } }, SEP,
      { label: t("Найти...", "Find..."), act: () => { q = ""; note = ""; bar = "find"; } }, SEP,
      { label: t("Перенос по словам", "Word Wrap"), checked: wrap, act: () => (wrap = !wrap) },
    ] },
    { label: t("Справка", "Help"), items: [{ label: t("О программе", "About Notepad"), act: () => win.open("about", { what: t("Блокнот", "Notepad") }) }] },
  ]);
</script>

<div class="np">
  <MenuBar {menus} />
  {#if bar === "open"}
    <div class="bar"><span>{t("Открыть:", "Open:")}</span>{#each win.docs as d (d.name)}<button class="{win.kind}-btn" onclick={() => load(d.name)}>{d.name}</button>{/each}<button class="{win.kind}-btn" onclick={() => (bar = "")}>{t("Отмена", "Cancel")}</button></div>
  {:else if bar}
    <form class="bar" onsubmit={(e) => { e.preventDefault(); if (bar === "save") write(q); else find(); }}>
      <label>{bar === "save" ? t("Имя файла:", "File name:") : t("Что:", "Find what:")} <input class="{win.kind}-field" bind:value={q} /></label>
      <button class="{win.kind}-btn" type="submit">{bar === "save" ? t("Сохранить", "Save") : t("Найти далее", "Find Next")}</button><button type="button" class="{win.kind}-btn" onclick={() => (bar = "")}>{t("Отмена", "Cancel")}</button>
      {#if note}<span>{note}</span>{/if}
    </form>
  {/if}
  <textarea class="{win.kind}-field {win.kind}-sb" class:nowrap={!wrap} bind:this={ta} bind:value={text} spellcheck="false" aria-label={t("Текст", "Text")} onkeydown={(e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") { e.preventDefault(); e.stopPropagation(); save(); } }}></textarea>
</div>

<style>
  .np { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  textarea { flex: 1; min-height: 0; resize: none; font: 14px/1.350 "Lucida Console", "Andale Mono", "Courier New", monospace !important; }
  .nowrap { white-space: pre; overflow-x: auto; }
  .bar { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; padding: 5px 6px; margin: 0; }
  .bar label { display: flex; align-items: center; gap: 6px; flex: 1; min-width: 160px; } .bar input { flex: 1; min-width: 0; }
</style>
