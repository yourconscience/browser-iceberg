<!-- Speed Dial of Opera 12: live thumbnails, add, edit and remove, drag to reorder, columns, zoom and background. -->
<script lang="ts">
  import type { Op } from "../opera.svelte";
  import { DIAL_BG } from "../opera.svelte";
  import { normalize, display } from "$lib/sim.svelte";
  import { pageClasses } from "../pageutil";
  import { OP_ICONS } from "../icons-op";

  let { op, compact, oncontext }: { op: Op; compact: boolean; oncontext: (e: MouseEvent, i: number) => void } = $props();
  const sim = $derived(op.sim);
  const t = (ru: string, en: string) => op.sim.t(ru, en);
  let edit = $state<{ i: number; url: string; title: string } | null>(null);
  let conf = $state(false);
  let drag = $state(-1);
  let over = $state(-1);
  let urlEl = $state<HTMLInputElement>();
  export function open(i: number) { const d = op.dials[i]; edit = { i, url: d ? display(d.url, true) : "", title: d?.title ?? "" }; }
  $effect(() => { if (edit && !compact) urlEl?.focus(); });
  function commit(e?: Event) {
    e?.preventDefault();
    if (!edit) return;
    const u = normalize(edit.url);
    if (!u) return;
    const title = edit.title.trim() || sim.visits.find((v) => v.url === u)?.title || display(u, true);
    if (op.dials[edit.i]) op.dials[edit.i] = { url: u, title }; else op.dials.push({ url: u, title });
    op.saveDials(); edit = null;
  }
  const picks = $derived([...new Map([...[...sim.visits].reverse(), ...sim.bookmarks].map((v) => [v.url, v.title])).entries()].filter(([u]) => !op.dials.some((d) => d.url === u)).slice(0, 6));
  const bg = $derived(DIAL_BG.find((x) => x[0] === op.opt.dialBg) ?? DIAL_BG[0]);
  const light = $derived(op.opt.dialBg === "grey");
  let q = $state("");
  let findEl = $state<HTMLInputElement>();
</script>

<div class="sd" class:light class:compact class:editing={conf} style:background={bg[3]}>
  <form class="find" onsubmit={(e) => { e.preventDefault(); if (q.trim()) sim.go("search.ice/?q=" + encodeURIComponent(q.trim())); else findEl?.focus(); }}><input bind:this={findEl} bind:value={q} placeholder={t("Поиск в Ледорубе", "Search with Icepick")} aria-label={t("Поиск", "Search")} /><button aria-label={t("Искать", "Search")}>{@html OP_ICONS.search}</button></form>
  <div class="grid" style:--cols={compact ? 2 : op.opt.dialCols} style:--z={compact ? 1 : op.opt.dialZoom / 100}>
    {#each op.dials as d, i (d.url)}
      <div class="cell" class:over={over === i && drag >= 0 && drag !== i} role="presentation" draggable="true" ondragstart={(e) => { drag = i; e.dataTransfer?.setData("text/plain", d.url); }} ondragover={(e) => { e.preventDefault(); over = i; }} ondragend={() => { drag = over = -1; }}
        ondrop={(e) => { e.preventDefault(); if (drag >= 0 && drag !== i) { const [x] = op.dials.splice(drag, 1); op.dials.splice(i, 0, x); op.saveDials(); } drag = over = -1; }}>
        <button class="tile" title={display(d.url, true)} onclick={() => sim.go(d.url)} oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); oncontext(e, i); }}>
          <span class="th"><span class="mini {pageClasses(sim, 'classic')}" inert>{@html op.shot(d.url)}</span></span><span class="nm">{d.title}</span>
        </button>
        <button class="x" aria-label="{t('Удалить', 'Remove')}: {d.title}" title={t("Удалить", "Remove")} onclick={() => { op.dials.splice(i, 1); op.saveDials(); }}>{@html OP_ICONS.stop}</button>
        <button class="e" aria-label="{t('Изменить', 'Edit')}: {d.title}" title={t("Изменить", "Edit")} onclick={() => open(i)}>{@html OP_ICONS.gear}</button>
      </div>
    {/each}
    <div class="cell"><button class="tile add" aria-label={t("Добавить ячейку", "Add to Speed Dial")} onclick={() => open(op.dials.length)}><span class="th">{@html OP_ICONS.plus}</span><span class="nm">{t("Добавить", "Add")}</span></button></div>
  </div>
  <button class="cfg" aria-expanded={conf} onclick={() => (conf = !conf)}>{@html OP_ICONS.gear}{t("Настроить Экспресс-панель", "Configure Speed Dial")}</button>
  {#if conf}
    <div class="box conf w7">
      <b>{t("Настройка Экспресс-панели", "Configure Speed Dial")}</b>
      <label>{t("Столбцов", "Columns")}: {op.opt.dialCols}<input type="range" min="2" max="6" value={op.opt.dialCols} oninput={(e) => op.set("dialCols", +e.currentTarget.value)} /></label>
      <label>{t("Масштаб", "Zoom")}: {op.opt.dialZoom}%<input type="range" min="60" max="130" step="10" value={op.opt.dialZoom} oninput={(e) => op.set("dialZoom", +e.currentTarget.value)} /></label>
      <span>{t("Фон", "Background")}</span><div class="bgs">{#each DIAL_BG as [id, r, n, css] (id)}<button class:on={op.opt.dialBg === id} style:background={css} aria-label={t(r, n)} title={t(r, n)} aria-pressed={op.opt.dialBg === id} onclick={() => op.set("dialBg", id)}></button>{/each}</div>
      <button class="w7-btn" onclick={() => (conf = false)}>{t("Закрыть", "Close")}</button>
    </div>
  {/if}
  {#if edit}
    <div class="veil" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) edit = null; }}>
      <form class="box ed w7" onsubmit={commit}>
        <b>{op.dials[edit.i] ? t("Изменить ячейку", "Edit Speed Dial") : t("Добавить в Экспресс-панель", "Add to Speed Dial")}</b>
        <label>{t("Адрес", "Address")}<input class="w7-field" bind:this={urlEl} bind:value={edit.url} spellcheck="false" autocapitalize="off" placeholder="news.ice" /></label>
        <label>{t("Название", "Title")}<input class="w7-field" bind:value={edit.title} /></label>
        {#if picks.length}<span>{t("Часто посещаемые", "Suggestions")}</span><div class="picks">{#each picks as [u, ti] (u)}<button type="button" onclick={() => { if (edit) { edit.url = display(u, true); edit.title = ti; } }}><span>{ti || u}</span><small>{display(u, true)}</small></button>{/each}</div>{/if}
        <div class="btns"><button class="w7-btn def" type="submit" disabled={!edit.url.trim()}>OK</button><button type="button" class="w7-btn" onclick={() => (edit = null)}>{t("Отмена", "Cancel")}</button></div>
      </form>
    </div>
  {/if}
</div>

<style>
  .sd { position: relative; height: 100%; overflow: auto; color: #fff; font: 12px/1.35 "Segoe UI", system-ui, sans-serif; padding: 30px 24px 60px; box-sizing: border-box; display: flex; flex-direction: column; align-items: center; gap: 26px; } .light { color: #333; }
  .find { display: flex; width: min(420px, 90%); margin: 0; background: #fff; border-radius: 4px; box-shadow: 0 1px 3px rgba(0, 0, 0, .35); flex: none; } .find input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; padding: 8px 12px; font: 13px/1.2 inherit; color: #222; } .find button { border: 0; background: none; padding: 4px 10px; color: #777; cursor: pointer; }
  .grid { display: grid; grid-template-columns: repeat(var(--cols), calc(212px * var(--z))); gap: calc(18px * var(--z)) calc(22px * var(--z)); justify-content: center; max-width: 100%; } .cell { position: relative; min-width: 0; } .cell.over { outline: 2px dashed currentColor; outline-offset: 4px; border-radius: 6px; }
  .tile { width: 100%; border: 0; background: none; padding: 0; color: inherit; font: inherit; cursor: pointer; display: flex; flex-direction: column; align-items: center; gap: 7px; } .th { display: block; position: relative; width: 100%; aspect-ratio: 212 / 134; overflow: hidden; background: #fff; border-radius: 5px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .25), 0 3px 9px rgba(0, 0, 0, .35); text-align: left; } .tile:hover .th { box-shadow: 0 0 0 2px #fff, 0 0 0 4px #cf2030, 0 4px 14px rgba(0, 0, 0, .45); } .mini { display: block; position: absolute; left: 0; top: 0; width: 848px; min-height: 536px !important; transform: scale(calc(.25 * var(--z))); transform-origin: 0 0; pointer-events: none; }
  .nm { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .add .th { display: grid; place-items: center; background: rgba(255, 255, 255, .12); box-shadow: inset 0 0 0 2px rgba(255, 255, 255, .35); } .light .add .th { background: rgba(255, 255, 255, .4); box-shadow: inset 0 0 0 2px rgba(0, 0, 0, .15); } .add :global(svg) { width: 40px; height: 40px; opacity: .6; }
  .x, .e { position: absolute; top: 4px; width: 22px; height: 22px; padding: 2px; border: 0; border-radius: 3px; background: rgba(30, 30, 30, .78); color: #fff; opacity: 0; cursor: pointer; } .x { right: 4px; } .e { right: 29px; } .cell:hover .x, .cell:hover .e, .x:focus-visible, .e:focus-visible, .editing .x, .editing .e { opacity: 1; } .x:hover { background: #cf2030; } .x :global(svg), .e :global(svg) { display: block; width: 100%; height: 100%; }
  .cfg { position: absolute; right: 14px; bottom: 12px; display: flex; align-items: center; gap: 6px; border: 0; border-radius: 4px; padding: 5px 9px; background: rgba(0, 0, 0, .22); color: #fff; font: inherit; cursor: pointer; } .light .cfg { background: rgba(255, 255, 255, .55); color: #333; } .cfg:hover { background: rgba(0, 0, 0, .4); color: #fff; }
  .box { background: #f0f3f8; color: #1b1b1b; border-radius: 6px; box-shadow: 0 0 0 1px rgba(0, 0, 0, .45), 0 8px 30px rgba(0, 0, 0, .5); padding: 14px; display: flex; flex-direction: column; gap: 10px; text-align: left; } .conf { position: absolute; right: 14px; bottom: 46px; width: 230px; } .box label { display: grid; gap: 4px; } .bgs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; } .bgs button { height: 34px; border: 1px solid #777; border-radius: 3px; cursor: pointer; } .bgs .on { outline: 2px solid #cf2030; outline-offset: 1px; }
  .veil { position: absolute; inset: 0; display: grid; place-items: center; background: rgba(0, 0, 0, .3); z-index: 5; } .ed { width: min(380px, 92%); box-sizing: border-box; margin: 0; } .picks { display: grid; background: #fff; border: 1px solid #abadb3; max-height: 160px; overflow: auto; } .picks button { display: flex; justify-content: space-between; gap: 10px; border: 0; background: none; font: inherit; color: #000; padding: 4px 7px; cursor: default; text-align: left; } .picks button:hover { background: #d5e7fb; } .picks span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .picks small { color: #667; white-space: nowrap; } .btns { display: flex; justify-content: flex-end; gap: 8px; }
  .compact.sd { padding: 18px 12px; } .compact:not(.editing) .x, .compact:not(.editing) .e { display: none; } .compact .cfg { position: static; flex: none; } .compact .conf { position: static; width: auto; align-self: stretch; order: -1; flex: none; } .compact .grid { grid-template-columns: 1fr 1fr; gap: 14px; width: 100%; } .compact .x, .compact .e { width: 32px; height: 32px; padding: 6px; } .compact .e { right: 40px; } .compact .mini { transform: scale(.21); } .compact .cfg { min-height: 40px; } .compact .box input { min-height: 34px; font-size: 16px; } .compact .picks button { min-height: 40px; align-items: center; }
</style>
