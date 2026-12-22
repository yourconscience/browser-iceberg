<!-- A macOS-style context menu for Arc: tab rows, favorites, the space header, the "+" button. -->
<script lang="ts" module>
  export interface AItem { label?: string; icon?: string; act?: () => void; sep?: boolean; disabled?: boolean; danger?: boolean; checked?: boolean; sub?: AItem[] }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  let { items, x, y, onclose }: { items: AItem[]; x: number; y: number; onclose: () => void } = $props();
  let el = $state<HTMLDivElement>();
  let sub = $state(-1);
  let pos = $state({ x: 0, y: 0 });
  let side = $state<"" | "flip" | "below">("");
  $effect(() => {
    const r = el?.getBoundingClientRect(), p = el?.offsetParent?.getBoundingClientRect();
    if (!r || !p) { pos = { x, y }; return; }
    // Reading pos here would make the effect depend on what it writes, and it would never stop.
    const left = Math.max(6, Math.min(x, p.width - r.width - 6));
    pos = { x: left, y: Math.max(6, Math.min(y, p.height - r.height - 6)) };
    side = p.width < 520 ? "below" : left + r.width * 2 > p.width ? "flip" : "";
  });
  $effect(() => {
    const away = (e: PointerEvent) => { if (el && !el.contains(e.target as Node)) onclose(); };
    const t = setTimeout(() => document.addEventListener("pointerdown", away, true));
    return () => { clearTimeout(t); document.removeEventListener("pointerdown", away, true); };
  });
  function run(it: AItem) { if (it.disabled || it.sub) return; onclose(); it.act?.(); }
</script>

<div class="am" class:stack={side === "below"} bind:this={el} style:left="{pos.x}px" style:top="{pos.y}px" role="menu">
  {#each items as it, i (i)}
    {#if it.sep}<div class="am-sep"></div>
    {:else}
      <div class="am-row" role="none" onpointerenter={(e) => { if (e.pointerType === "mouse") sub = it.sub ? i : -1; }}>
        <button class="am-it" class:danger={it.danger} role="menuitem" disabled={it.disabled} onclick={() => (it.sub ? (sub = side === "below" && sub === i ? -1 : i) : run(it))}>
          <span class="am-ic">{#if it.checked}<Icon name="check" />{:else if it.icon}<Icon name={it.icon} />{/if}</span>
          <span class="am-l">{it.label}</span>
          {#if it.sub}<Icon name="caret-right" />{/if}
        </button>
        {#if it.sub && sub === i}
          <div class="am am-sub {side}" role="menu">
            {#each it.sub as s, k (k)}
              {#if s.sep}<div class="am-sep"></div>{:else}
                <button class="am-it" role="menuitem" disabled={s.disabled} onclick={() => run(s)}><span class="am-ic">{#if s.checked}<Icon name="check" />{:else if s.icon}<Icon name={s.icon} />{/if}</span><span class="am-l">{s.label}</span></button>
              {/if}
            {/each}
          </div>
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .am { position: absolute; z-index: 80; min-width: 210px; max-width: calc(100% - 12px); max-height: calc(100% - 12px); padding: 5px; border-radius: 10px; background: var(--am-bg, rgba(246, 246, 246, .92)); color: var(--am-ink, #1d1d1f); backdrop-filter: blur(24px) saturate(1.6);
    box-shadow: 0 0 0 .5px rgba(0, 0, 0, .18), 0 12px 32px -8px rgba(0, 0, 0, .35); font: 13px/1.2 -apple-system, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif; }
  .am-sub { left: calc(100% - 4px); top: -5px; }
  .am.stack { overflow-y: auto; }
  .am-sub.flip { left: auto; right: calc(100% - 4px); }
  .am-sub.below { position: static; box-shadow: none; backdrop-filter: none; background: rgba(127, 127, 127, .12); margin: 2px 4px 4px; min-width: 0; }
  .am-row { position: relative; }
  .am-it { width: 100%; display: flex; align-items: center; gap: 8px; padding: 5px 8px; border: 0; border-radius: 5px; background: none; color: inherit; font: inherit; text-align: left; cursor: default; min-height: 26px; }
  .am-it:hover:not(:disabled) { background: var(--am-hi, #0a64d8); color: #fff; }
  .am-it:disabled { opacity: .4; }
  .am-it.danger:not(:hover) { color: #d70015; }
  .am-ic { width: 16px; display: grid; place-items: center; opacity: .85; }
  .am-l { flex: 1; white-space: nowrap; }
  .am-sep { height: 1px; margin: 4px 8px; background: rgba(0, 0, 0, .12); }
  @media (pointer: coarse) { .am-it { min-height: 40px; font-size: 15px; } }
</style>
