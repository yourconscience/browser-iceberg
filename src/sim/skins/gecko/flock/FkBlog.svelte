<!--
  Flock's blog editor: a title, a rich text body with bold, italic, links and quotes, pieces from
  the Web Clipboard dropped or inserted, tags, Save Draft and Publish to the blog on floeblog.ice.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { type Fk, dragged, carries, clipHtml } from "./api";
  let { fk, compact, onclose }: { fk: Fk; compact: boolean; onclose: () => void } = $props();
  const T = (ru: string, en: string) => fk.sim.t(ru, en);
  const so = $derived(fk.so);
  let body = $state<HTMLDivElement>();
  let over = $state(false);
  let clipMenu = $state(false);
  // The format buttons show the style at the caret, as editors do.
  let on = $state<Record<string, boolean>>({});
  function sync() { try { on = { bold: document.queryCommandState("bold"), italic: document.queryCommandState("italic"), underline: document.queryCommandState("underline"), list: document.queryCommandState("insertUnorderedList"), quote: /blockquote/i.test(document.queryCommandValue("formatBlock")) }; } catch { on = {}; } }
  function cmd(c: string, v?: string) { body?.focus(); document.execCommand(c, false, v); if (body) so.draft.html = body.innerHTML; sync(); }
  function insert(html: string) {
    body?.focus();
    const sel = getSelection();
    if (body && sel && sel.rangeCount && body.contains(sel.anchorNode)) document.execCommand("insertHTML", false, html);
    else so.draft.html += html;
    if (body) so.draft.html = body.innerHTML;
  }
  function link() { const s = getSelection()?.toString() ?? ""; fk.sim.prompt(T("Адрес ссылки", "Link address"), "", (v) => { if (!v.trim()) return; if (s) cmd("createLink", v.trim()); else insert(`<a href="${v.trim().replace(/"/g, "")}">${v.trim().replace(/</g, "&lt;")}</a>`); }, { title: T("Вставить ссылку", "Insert Link") }); }
  const empty = $derived(!so.draft.title.trim() && !so.draft.html.replace(/<[^>]*>|&nbsp;/g, "").trim() && !/<img/.test(so.draft.html));
  function publish() {
    const p = so.publish(so.draft.title.trim(), so.draft.html, so.draft.tags.trim());
    fk.toast(T(`Запись «${p.title}» опубликована`, `Post "${p.title}" published`));
    onclose();
    fk.open("floeblog.ice/", true);
  }
</script>

<div class="be" class:compact>
  <div class="acct"><span class="bd">F</span><span>{T("Блог:", "Blog:")} <b>{T("Блог Моржа", "Walrus's blog")}</b> · floeblog.ice</span></div>
  <label class="ln">{T("Заголовок:", "Title:")} <input class="xp-field" bind:value={so.draft.title} /></label>
  <div class="tb" role="toolbar" aria-label={T("Форматирование", "Formatting")}>
    <button class:on={on.bold} aria-pressed={!!on.bold} onclick={() => cmd("bold")} title={T("Жирный", "Bold")} aria-label={T("Жирный", "Bold")}><Icon name="text-b" size="14px" /></button>
    <button class:on={on.italic} aria-pressed={!!on.italic} onclick={() => cmd("italic")} title={T("Курсив", "Italic")} aria-label={T("Курсив", "Italic")}><Icon name="text-italic" size="14px" /></button>
    <button class:on={on.underline} aria-pressed={!!on.underline} onclick={() => cmd("underline")} title={T("Подчёркнутый", "Underline")} aria-label={T("Подчёркнутый", "Underline")}><Icon name="text-underline" size="14px" /></button>
    <span class="vs"></span>
    <button onclick={link} title={T("Ссылка", "Link")} aria-label={T("Ссылка", "Link")}><Icon name="link" size="14px" /></button>
    <button class:on={on.quote} aria-pressed={!!on.quote} onclick={() => cmd("formatBlock", on.quote ? "p" : "blockquote")} title={T("Цитата", "Quote")} aria-label={T("Цитата", "Quote")}><b class="q">“</b></button>
    <button class:on={on.list} aria-pressed={!!on.list} onclick={() => cmd("insertUnorderedList")} title={T("Список", "List")} aria-label={T("Список", "List")}><Icon name="list" size="14px" /></button>
    <span class="vs"></span>
    <span class="dd"><button class="wide" aria-expanded={clipMenu} onclick={() => (clipMenu = !clipMenu)}><Icon name="clipboard-text" size="14px" />{T("Из веб-буфера", "From Web Clipboard")}<Icon name="caret-down" size="9px" /></button>
      {#if clipMenu}<div class="menu" role="menu">{#each so.clips as c (c.id)}<button role="menuitem" onclick={() => { clipMenu = false; insert(clipHtml(c)); }}>{c.title}</button>{:else}<span class="mut">{T("Веб-буфер пуст", "The Web Clipboard is empty")}</span>{/each}</div>{/if}
    </span>
  </div>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="body" class:over contenteditable="true" role="textbox" aria-multiline="true" tabindex="0" aria-label={T("Текст записи", "Post text")} bind:this={body} bind:innerHTML={so.draft.html} onkeyup={sync} onmouseup={sync} onfocus={sync}
    ondragover={(e) => { if (carries(e)) { e.preventDefault(); over = true; } }} ondragleave={() => (over = false)} ondrop={(e) => { e.preventDefault(); over = false; const c = dragged(e); if (c) insert(clipHtml(c)); }}></div>
  <label class="ln">{T("Метки:", "Tags:")} <input class="xp-field" bind:value={so.draft.tags} placeholder={T("через запятую", "separated by commas")} /></label>
  <div class="ft">
    <span class="mut">{so.posts.length ? T(`Опубликовано записей: ${so.posts.length}`, `Published posts: ${so.posts.length}`) : ""}</span>
    <button class="xp-btn" disabled={empty} onclick={() => { so.save(); fk.toast(T("Черновик сохранён", "Draft saved")); }}>{T("Сохранить черновик", "Save Draft")}</button>
    <button class="xp-btn def" disabled={empty} onclick={publish}>{T("Опубликовать", "Publish")}</button>
  </div>
</div>

<style>
  .be { flex: 1; min-height: 0; display: flex; flex-direction: column; gap: 6px; padding: 8px; background: #ece9d8; font: 11px/1.3 Tahoma, sans-serif; }
  .acct { display: flex; align-items: center; gap: 6px; } .bd { width: 18px; height: 18px; display: grid; place-items: center; border-radius: 4px; background: #5b6f2a; color: #fff; font: 700 11px/1 Georgia, serif; }
  .ln { display: flex; align-items: center; gap: 6px; } .ln input { flex: 1; min-width: 0; }
  .tb { display: flex; align-items: center; gap: 2px; flex-wrap: wrap; }
  .tb button { min-width: 24px; height: 23px; display: inline-flex; align-items: center; justify-content: center; gap: 4px; padding: 0 4px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; cursor: default; }
  .tb button.on { border-color: #7d9cc8; background: linear-gradient(#cfe0f7, #e8f0fb); }
  .tb button:hover { border-color: #9fb3cc; background: linear-gradient(#fff, #e3ebf5); } .q { font: 700 18px/1 Georgia, serif; }
  .vs { width: 1px; height: 18px; margin: 0 3px; background: #aca899; }
  .dd { position: relative; } .menu { position: absolute; left: 0; top: 100%; z-index: 5; min-width: 220px; max-width: 320px; display: flex; flex-direction: column; padding: 2px; background: #fff; border: 1px solid #7a7a7a; box-shadow: 2px 3px 6px rgba(0, 0, 0, .3); }
  .menu button { justify-content: flex-start; height: auto; min-height: 22px; padding: 3px 8px; text-align: left; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; display: block; } .menu button:hover { background: #316ac5; color: #fff; border-color: transparent; }
  .body { flex: 1; min-height: 120px; overflow: auto; padding: 8px 10px; background: #fff; border: 1px solid #7f9db9; font: 13px/1.45 Georgia, "Times New Roman", serif; outline: 0; }
  .body.over { box-shadow: inset 0 0 0 2px #2f6fd0; }
  .body :global(blockquote) { margin: 6px 0 6px 10px; padding-left: 10px; border-left: 3px solid #9fb3cc; color: #333; } .body :global(img) { max-width: 100%; height: auto; }
  .ft { display: flex; align-items: center; gap: 6px; justify-content: flex-end; flex-wrap: wrap; } .ft .mut { flex: 1; }
  .mut { color: #6b7480; padding: 4px 8px; }
  .compact .tb button { min-width: 40px; height: 40px; } .compact .xp-btn, .compact .xp-field { min-height: 40px; } .compact .menu button { min-height: 40px; }
</style>
