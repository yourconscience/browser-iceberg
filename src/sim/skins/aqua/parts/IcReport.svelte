<!--
  iCab's Error Report: the page's address at the top of a tree, the number of problems, then every
  HTML error (red) and warning (orange) with line and column. Double-click a line to see it in the
  source. The pop-up at the bottom picks the HTML version the page is checked against.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import type { Rect } from "$sim/skins/retro/os.svelte";
  import { IC, smiley, type Flavour, type Problem } from "../icab";
  import AquaPanel from "./AquaPanel.svelte";

  interface Props { sim: Sim; url: string; problems: Problem[]; flavour: Flavour; compact: boolean; rect: Rect; onflavour: (f: Flavour) => void; onsource: (line: number) => void; onclose: () => void }
  let { sim, url, problems, flavour, compact, rect, onflavour, onsource, onclose }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let open = $state(true);
  let sel = $state(-1);
  const errors = $derived(problems.filter((p) => p.kind === "error").length);
</script>

<AquaPanel title={T("iCab: отчёт об ошибках", "iCab: Error report")} {rect} {compact} z={350} done={T("Готово", "Done")} {onclose}>
  <div class="rep aq-sb" role="tree" aria-label={T("Отчёт об ошибках", "Error report")}>
    <button class="root" role="treeitem" aria-selected={sel === -1} aria-expanded={open} onclick={() => (open = !open)}><span class="tw" class:op={open}>▶</span><span class="sm">{@html smiley(!errors)}</span>{display(url, false)}</button>
    {#if open}
      <div class="sum"><svg viewBox="0 0 14 14" aria-hidden="true"><path d="M5.6 1.5h2.8l-.5 8H6.1z" fill="#2a63c8"/><circle cx="7" cy="11.6" r="1.4" fill="#2a63c8"/></svg>{problems.length ? T(`Всего найдено проблем: ${problems.length}, из них ошибок: ${errors}.`, `Altogether ${problems.length} ${problems.length === 1 ? "problem" : "problems"} found, ${errors} of them ${errors === 1 ? "an error" : "errors"}.`) : T("Ошибок не найдено. iCab улыбается.", "No errors found. iCab smiles.")}</div>
      {#each problems as p, i (i)}
        <button class="ln {p.kind}" role="treeitem" aria-selected={sel === i} class:sel={sel === i} onclick={() => (sel = i)} ondblclick={() => onsource(p.line)} title={T("Двойной щелчок покажет место в исходном коде", "Double-click to show it in the source")}>
          <span class="ic">{@html p.kind === "error" ? IC.err : IC.warn}</span>{p.kind === "error" ? T("Ошибка HTML", "HTML error") : T("Предупреждение HTML", "HTML warning")} ({p.line}/{p.col}): {sim.lang === "ru" ? p.ru : p.en}
        </button>
      {/each}
    {/if}
  </div>
  <div class="ft">
    <label>{T("Проверять по:", "Check against:")} <select class="aq-pop" value={flavour} onchange={(e) => onflavour(e.currentTarget.value as Flavour)}><option value="transitional">HTML 4.01 Transitional</option><option value="strict">HTML 4.01 Strict</option></select></label>
    <button class="aq-btn" disabled={sel < 0} onclick={() => onsource(problems[sel].line)}>{T("Показать в коде", "Show Source")}</button>
  </div>
</AquaPanel>

<style>
  .rep { flex: 1; overflow: auto; background: #fff; border-top: 1px solid #9a9a9a; padding: 2px 0; }
  .rep button { width: 100%; display: flex; align-items: center; gap: 5px; min-height: 18px; padding: 1px 8px; border: 0; background: none; text-align: left; font: 12px/1.35 var(--aq-font); white-space: nowrap; cursor: default; color: #000; }
  .root { font-weight: 700; }
  .tw { font-size: 9px; transition: transform .1s; } .tw.op { transform: rotate(90deg); }
  .sm { width: 16px; height: 16px; flex: none; } .sm :global(svg) { width: 16px; height: 16px; display: block; }
  .sum { display: flex; gap: 5px; align-items: center; padding: 1px 8px 1px 30px; font-size: 12px; } .sum :global(svg) { width: 13px; height: 13px; flex: none; }
  .ln { padding-left: 30px !important; }
  .ln.error { color: #c0170a; } .ln.warning { color: #c58300; }
  .ln.sel { background: var(--aq-sel-flat); color: #fff; }
  .ic { width: 13px; height: 13px; flex: none; } .ic :global(svg) { width: 13px; height: 13px; display: block; }
  .ft { flex: none; display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; padding: 6px 10px; }
  .ft label { display: flex; align-items: center; gap: 6px; font-size: 12px; }
  @media (pointer: coarse) { .rep button { min-height: 40px; white-space: normal; } }
</style>
