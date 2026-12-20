<!-- Suggestion rows under an address field or a prompt: what typing this would do, then matches. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import AiFavicon from "./AiFavicon.svelte";
  import type { Row } from "./base.svelte";
  let { rows, sel = -1, onrun }: { rows: Row[]; sel?: number; onrun: (r: Row) => void } = $props();
</script>

<div class="ar" role="listbox" aria-label="suggestions">
  {#each rows as r, i (i)}
    {#if r.group && r.group !== rows[i - 1]?.group}<div class="ar-g">{r.group}</div>{/if}
    <button type="button" class="ar-r" class:on={i === sel} role="option" aria-selected={i === sel} onpointerdown={(e) => e.preventDefault()} onclick={() => onrun(r)}>
      {#if r.icon}<span class="ar-ic"><Icon name={r.icon} size="16px" /></span>{:else}<AiFavicon url={r.url ?? ""} size={18} />{/if}
      <span class="ar-t">{r.title}</span>{#if r.sub}<span class="ar-s">{r.sub}</span>{/if}{#if r.hint}<span class="ar-h">{r.hint}</span>{/if}
    </button>
  {/each}
</div>

<style>
  .ar { display: flex; flex-direction: column; gap: 1px; text-align: left; }
  .ar-g { padding: 8px 10px 3px; font-size: 11.5px; font-weight: 600; color: var(--ai-muted, #777); }
  .ar-r { display: flex; align-items: center; gap: 11px; min-height: var(--ar-h, 36px); padding: 0 10px; border: 0; border-radius: var(--ar-r, 9px); background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; min-width: 0; }
  .ar-r:hover { background: var(--ai-hov, rgba(127, 127, 127, .1)); }
  .ar-r.on { background: var(--ar-on, var(--ai-hov, rgba(127, 127, 127, .16))); }
  .ar-ic { width: 18px; display: grid; place-items: center; flex: none; color: var(--ai-muted, #777); }
  .ar-t { flex: 0 1 auto; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-weight: 500; }
  .ar-s { flex: 1 1 0; min-width: 40px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ai-muted, #777); font-size: .93em; }
  .ar-h { margin-left: auto; flex: none; color: var(--ai-muted, #777); font-size: .85em; }
  @media (pointer: coarse) { .ar-r { min-height: 44px; } }
</style>
