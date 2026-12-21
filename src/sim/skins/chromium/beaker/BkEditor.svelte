<!--
  Beaker's editor, attached as a pane beside the page (Cmd+B or "Edit Source"): a toolbar (Save,
  Rename, Delete, more, Metadata, View file, close), the drive's files on the left, the source on
  the right and a status bar. Saving writes the file into the drive and the page reloads.
  Other people's drives open read-only, with Fork as the way to edit.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Cr } from "../kit.svelte";
  import type { Drives } from "./drives.svelte";
  import { HOST, short } from "./drives.svelte";

  interface Props { cr: Cr; drives: Drives; dkey: string; file: string | null; compact?: boolean; onfile: (f: string | null) => void; onclose: () => void; onfork: () => void }
  let { cr, drives, dkey, file, compact = false, onfile, onclose, onfork }: Props = $props();
  const sim = $derived(cr.sim);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const d = $derived(drives.get(dkey));
  const files = $derived(d ? Object.keys(d.files).sort() : []);
  let text = $state("");
  let dirty = $state(false);
  let list = $state(true);
  let more = $state(false);
  let meta = $state(false);
  $effect(() => { const f = file, x = d; text = f && x ? (x.files[f] ?? "") : ""; dirty = false; more = false; meta = false; });

  function save() {
    if (!d || !file || !d.own) return;
    drives.write(d.key, file, text);
    dirty = false;
    cr.flash(t("Сохранено", "Saved"));
    if (sim.url.startsWith(`${HOST}/${d.key}/`)) sim.reload();
  }
  function newFile() {
    if (!d?.own) return;
    sim.prompt(t("Имя файла", "File name"), "about.md", (v) => {
      const name = v.trim().replace(/^\/+/, "");
      if (!name) return;
      const p = "/" + name;
      if (!(p in d.files)) drives.write(d.key, p, name.endsWith(".md") ? `# ${name.replace(/\.md$/, "")}\n` : "");
      onfile(p);
    }, { title: t("Новый файл", "New file") });
  }
  function rename() {
    if (!d?.own || !file) return;
    const old = file;
    sim.prompt(t("Новое имя", "New name"), old.slice(1), (v) => {
      const to = "/" + v.trim().replace(/^\/+/, "");
      if (to === "/" || to === old || to in d.files) return;
      drives.rename(d.key, old, to);
      onfile(to);
    }, { title: t("Переименовать", "Rename") });
  }
  function del() {
    if (!d?.own || !file) return;
    const f = file;
    sim.confirm(t(`Удалить ${f}?`, `Delete ${f}?`), () => { drives.remove(d.key, f); onfile(null); if (sim.url.startsWith(`${HOST}/${d.key}/`)) sim.reload(); }, { title: t("Удаление", "Delete") });
  }
  function keydown(e: KeyboardEvent) {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") { e.preventDefault(); e.stopPropagation(); save(); }
    if (e.key === "Tab" && !e.shiftKey && !e.altKey) { e.preventDefault(); const el = e.target as HTMLTextAreaElement, s = el.selectionStart; text = text.slice(0, s) + "  " + text.slice(el.selectionEnd); queueMicrotask(() => el.setSelectionRange(s + 2, s + 2)); dirty = true; }
  }
</script>

<div class="ed" class:compact>
  <div class="tb" role="toolbar" aria-label={t("Редактор", "Editor")}>
    <button class="ic" class:on={list} onclick={() => (list = !list)} aria-label={t("Список файлов", "Files")} title={t("Список файлов", "Files")}><Icon name="sidebar-simple" size="14px" /></button>
    <span class="sp"></span>
    <button onclick={save} disabled={!d?.own || !file || !dirty}><Icon name="floppy-disk" size="13px" />{t("Сохранить", "Save")}</button>
    <button onclick={rename} disabled={!d?.own || !file}><Icon name="text-t" size="13px" />{t("Переименовать", "Rename")}</button>
    <button onclick={del} disabled={!d?.own || !file}><Icon name="trash-simple" size="13px" />{t("Удалить", "Delete")}</button>
    <div class="mw">
      <button class="ic" class:on={more} onclick={() => { more = !more; meta = false; }} aria-label={t("Ещё", "More")} aria-expanded={more}><Icon name="dots-three" size="14px" /></button>
      {#if more}
        <div class="pm">
          <button onclick={() => { more = false; newFile(); }} disabled={!d?.own}>{t("Новый файл", "New file")}</button>
          <button onclick={() => { more = false; if (d) sim.newTab(`${HOST}/${d.key}${file ?? "/"}`); }}>{t("Открыть в новой вкладке", "Open in new tab")}</button>
        </div>
      {/if}
    </div>
    <span class="sp"></span>
    <div class="mw">
      <button onclick={() => { meta = !meta; more = false; }} disabled={!file} aria-expanded={meta}>{t("Метаданные", "Metadata")}<Icon name="caret-down" size="11px" /></button>
      {#if meta && file && d}
        <div class="pm info">
          <div><span>{t("Путь", "Path")}</span><b>{file}</b></div>
          <div><span>{t("Размер", "Size")}</span><b>{new Blob([d.files[file] ?? ""]).size} B</b></div>
          <div><span>{t("Строк", "Lines")}</span><b>{(d.files[file] ?? "").split("\n").length}</b></div>
          <div><span>{t("Драйв", "Drive")}</span><b>{short(d.key)}</b></div>
        </div>
      {/if}
    </div>
    <span class="sp"></span>
    <button onclick={() => { if (d) sim.go(`${HOST}/${d.key}${file ?? "/"}`); }}><Icon name="browser" size="13px" />{t("Открыть файл", "View file")}</button>
    <span class="grow"></span>
    <button class="ic" onclick={onclose} aria-label={t("Закрыть редактор", "Close editor")} title={t("Закрыть редактор", "Close editor")}><Icon name="x" size="14px" /></button>
  </div>
  <div class="body">
    {#if list}
      <div class="files">
        <div class="dir"><Icon name="folder" size="13px" />/</div>
        {#each files as f (f)}
          <button class="f" class:on={f === file} onclick={() => onfile(f)}><Icon name={f.endsWith(".md") || f.endsWith(".html") ? "file-text" : "file"} size="13px" /><span>{f.slice(1)}</span></button>
        {/each}
        {#if d?.own}<button class="f add" onclick={newFile}><Icon name="plus" size="13px" />{t("Новый файл", "New file")}</button>{/if}
      </div>
    {/if}
    <div class="src">
      {#if !d}
        <p class="empty">{t("Этот адрес не гипердрайв.", "This address is not a hyperdrive.")}</p>
      {:else if !file}
        <p class="empty"><button class="lk" onclick={() => files[0] && onfile(files[0])}>{t("Выберите файл", "Select a file")}</button> {t("или", "or")} <button class="lk" onclick={newFile} disabled={!d.own}>{t("создайте файл", "Create a file")}</button></p>
      {:else}
        {#if !d.own}<div class="ro"><span>{t("Только для чтения: это чужой драйв.", "Read-only: this drive is someone else's.")}</span><button onclick={onfork}>{t("Форкнуть", "Fork")}</button></div>{/if}
        <textarea bind:value={text} oninput={() => (dirty = true)} onkeydown={keydown} readonly={!d.own} spellcheck="false" aria-label={file}></textarea>
      {/if}
    </div>
  </div>
</div>

<style>
  .ed { flex: 0 0 min(48%, 560px); min-width: 0; display: flex; flex-direction: column; background: #1f1f1f; color: #ddd; font: 12px/1.35 -apple-system, BlinkMacSystemFont, system-ui, sans-serif; border-right: 1px solid var(--bk-pane-border, #ccc); }
  .ed.compact { position: absolute; inset: 0; z-index: 30; flex: none; border: 0; }
  .tb { flex: none; position: relative; z-index: 5; display: flex; align-items: center; flex-wrap: wrap; gap: 2px; min-height: 28px; padding: 0 4px; background: #2c2c2c; border-bottom: 1px solid #111; }
  .tb button { display: flex; align-items: center; gap: 4px; height: 22px; padding: 0 7px; border: 0; border-radius: 3px; background: transparent; color: #bbb; font: inherit; white-space: nowrap; cursor: default; }
  .tb button:hover:not(:disabled), .tb button.on { background: #3b3b3b; color: #fff; }
  .tb button:disabled { opacity: .4; }
  .tb .ic { padding: 0 5px; }
  .sp { width: 1px; height: 16px; background: #444; margin: 0 3px; flex: none; }
  .grow { flex: 1; }
  .mw { position: relative; }
  .pm { position: absolute; z-index: 90; left: 0; top: calc(100% + 3px); min-width: 170px; padding: 4px 0; border-radius: 4px; background: #2c2c2c; box-shadow: 0 6px 18px rgba(0, 0, 0, .5); }
  .pm button { display: block; width: 100%; height: 28px; padding: 0 12px; border: 0; background: transparent; color: #ddd; font: inherit; text-align: left; cursor: default; }
  .pm button:hover:not(:disabled) { background: #3d5fb8; color: #fff; } .pm button:disabled { opacity: .4; }
  .pm.info { padding: 8px 12px; display: grid; gap: 4px; } .pm.info div { display: flex; justify-content: space-between; gap: 14px; } .pm.info span { color: #999; } .pm.info b { font-weight: 500; }
  .body { flex: 1; min-height: 0; display: flex; }
  .files { flex: 0 0 38%; max-width: 200px; overflow: auto; background: #2a2a2a; padding: 2px 0; }
  .dir { display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 8px; color: #ccc; background: #333; }
  .f { width: 100%; display: flex; align-items: center; gap: 6px; height: 24px; padding: 0 8px 0 10px; border: 0; background: transparent; color: #ddd; font: inherit; text-align: left; cursor: default; }
  .f span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .f:hover { background: #333; } .f.on { background: #3a3a3a; color: #fff; }
  .f.add { color: #999; }
  .src { flex: 1; min-width: 0; display: flex; flex-direction: column; position: relative; }
  textarea { flex: 1; width: 100%; box-sizing: border-box; border: 0; outline: 0; resize: none; padding: 8px 10px; background: #1e1e1e; color: #e6e6e6; font: 12px/1.5 ui-monospace, Menlo, Consolas, monospace; tab-size: 2; }
  .empty { margin: 14px 16px; color: #999; font-style: italic; }
  .lk { border: 0; padding: 0; background: none; color: #bbb; font: inherit; font-style: italic; text-decoration: underline; cursor: pointer; }
  .lk:disabled { opacity: .5; }
  .ro { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 6px 10px; background: #3a3220; color: #f0d58a; }
  .ro button { min-height: 24px; padding: 0 10px; border: 0; border-radius: 3px; background: #4d82e4; color: #fff; font: inherit; cursor: default; }
  @media (pointer: coarse) { .tb { min-height: 44px; } .tb button { height: 38px; } .f { height: 40px; } .pm button { height: 40px; } .ro button { min-height: 36px; } }
</style>
