<!-- Quick Commands (F2): type to find a tab, a command, a bookmark or a page, Enter runs it. -->
<script lang="ts" module>
  export interface Cmd { icon: string; label?: string; key?: string; act: () => void }
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  let { sim, cmds, onclose }: { sim: Sim; cmds: Cmd[]; onclose: () => void } = $props();
  let q = $state("");
  let i = $state(0);
  const s = $derived(q.trim().toLowerCase());
  const hits = $derived.by(() => {
    const words = s.split(/\s+/).filter(Boolean);
    const found = cmds.filter((c) => words.every((w) => `${c.label} ${c.key ?? ""}`.toLowerCase().includes(w))).slice(0, 40);
    return s ? [...found, { icon: "magnifying-glass", label: sim.t(`Искать «${q.trim()}»`, `Search for “${q.trim()}”`), act: () => sim.go("search.ice/?q=" + encodeURIComponent(q.trim())) }] : found;
  });
  function run(c: Cmd) { onclose(); c.act(); }
</script>

<div class="qs" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="qc" role="dialog" aria-label={sim.t("Быстрые команды", "Quick Commands")}>
    <input bind:value={q} placeholder={sim.t("Команда, вкладка, закладка или запрос", "Command, tab, bookmark or search")} aria-label={sim.t("Быстрые команды", "Quick Commands")} oninput={() => (i = 0)} {@attach (el) => (el as HTMLInputElement).focus()}
      onkeydown={(e) => { if (e.key === "ArrowDown") { e.preventDefault(); i = (i + 1) % hits.length; } else if (e.key === "ArrowUp") { e.preventDefault(); i = (i - 1 + hits.length) % hits.length; } else if (e.key === "Enter" && hits[i]) { e.preventDefault(); run(hits[i]); } else if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onclose(); } }} />
    <ul role="listbox">{#each hits as c, k (k)}<li role="option" aria-selected={k === i}><button class:on={k === i} onclick={() => run(c)} {@attach (el) => { if (k === i) el.scrollIntoView({ block: "nearest" }); }}><Icon name={c.icon} /><span>{c.label}</span>{#if c.key}<kbd>{c.key}</kbd>{/if}</button></li>{/each}</ul>
  </div>
</div>

<style>
  .qs { position: absolute; inset: 0; z-index: 88; display: flex; justify-content: center; align-items: flex-start; padding: 12vh 12px 12px; background: rgba(0, 0, 0, .22); } .qc { width: min(620px, 100%); max-height: 62vh; display: flex; flex-direction: column; border-radius: var(--k-r-lg); background: var(--k-pop); color: var(--k-ink); box-shadow: var(--k-shadow); overflow: hidden; animation: dx-pop .12s; }
  input { flex: none; height: 52px; padding: 0 18px; border: 0; border-bottom: 1px solid var(--k-line); outline: 0; background: transparent; color: inherit; font: inherit; font-size: 17px; } ul { flex: 1; min-height: 0; overflow: auto; list-style: none; margin: 0; padding: 6px; } button { width: 100%; display: flex; align-items: center; gap: 12px; min-height: 36px; padding: 0 12px; border: 0; border-radius: var(--k-r); background: transparent; text-align: left; font-size: 14px; cursor: pointer; } button:hover { background: var(--k-hi); } button.on { background: var(--k-acc); color: #fff; }
  span { flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } kbd { font: 12px var(--dx-win); opacity: .7; } @media (pointer: coarse) { button { min-height: 46px; } }
</style>
