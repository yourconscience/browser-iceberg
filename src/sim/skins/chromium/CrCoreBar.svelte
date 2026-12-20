<!-- The strip over a page rendered by the IE kernel: which version it plays, and the way back. -->
<script lang="ts">
  import type { Cr } from "./kit.svelte";
  import { IE_VERSIONS, DEFAULT_RULES, type Cores } from "./core.svelte";
  let { cr, core }: { cr: Cr; core: Cores } = $props();
  const t = (ru: string, en: string) => cr.t(ru, en);
  const own = $derived(DEFAULT_RULES.some((r) => r.host === core.host()));
</script>

<div class="cb" role="status">
  <b>e</b><span>{own ? t("Этот старый сайт открыт в режиме совместимости", "This old site opened in compatibility mode") : t("Страница открыта в режиме совместимости", "The page is open in compatibility mode")}</span>
  <label>{t("Документ:", "Document mode:")} <select value={String(core.ie)} onchange={(e) => core.setIe(+(e.target as HTMLSelectElement).value)}>{#each IE_VERSIONS as v (v)}<option value={String(v)}>IE {v}</option>{/each}</select></label>
  <button onclick={() => core.use("blink")}>{t("Быстрый режим", "Speed mode")}</button>
</div>

<style>
  .cb { flex: none; display: flex; align-items: center; gap: 6px 12px; flex-wrap: wrap; min-height: 34px; padding: 3px 14px; background: #fff8e1; color: #5b4300; border-bottom: 1px solid #f0dfa8; font: 13px/1.3 var(--cr-font, system-ui); }
  b { font: italic 800 19px/1 Georgia, serif; color: #0a64c2; } span { flex: 1 1 200px; } select { height: 26px; border: 1px solid #d9c380; border-radius: 6px; background: #fff; color: #222; font: inherit; }
  button { height: 26px; padding: 0 12px; border: 0; border-radius: 6px; background: var(--cr-accent, #1e6fff); color: #fff; font: inherit; cursor: default; } button:hover { filter: brightness(1.08); }
  @media (pointer: coarse) { button, select { height: 40px; } }
</style>
