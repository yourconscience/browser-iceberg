<!--
  A pop-up menu of Mac OS X 10.4 (context menus, the Back button's history, the search engines):
  white, a little translucent, blue selection. Placed at x, y inside the nearest positioned parent;
  closes on a click elsewhere or Escape.
-->
<script lang="ts">
  import type { MenuItem } from "$sim/parts/menus";
  import "../aqua.css";

  interface Props { items: MenuItem[]; x: number; y: number; onclose: () => void }
  let { items, x, y, onclose }: Props = $props();
  let el = $state<HTMLDivElement>();
  let sub = $state(-1);
  let pos = $state({ x: 0, y: 0 });
  $effect(() => {
    // Keep the menu inside its container.
    const box = el?.offsetParent as HTMLElement | null;
    const w = el?.offsetWidth ?? 0, h = el?.offsetHeight ?? 0;
    pos = { x: box ? Math.max(0, Math.min(x, box.clientWidth - w - 2)) : x, y: box ? Math.max(0, Math.min(y, box.clientHeight - h - 2)) : y };
  });
  $effect(() => {
    const away = (e: PointerEvent) => { if (!el?.contains(e.target as Node)) onclose(); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); onclose(); } };
    const t = setTimeout(() => document.addEventListener("pointerdown", away, true));
    document.addEventListener("keydown", esc, true);
    return () => { clearTimeout(t); document.removeEventListener("pointerdown", away, true); document.removeEventListener("keydown", esc, true); };
  });
  function run(it: MenuItem) { if (it.disabled || it.sep) return; if (it.items) return; onclose(); it.act?.(); }
</script>

<div class="am aq" role="menu" bind:this={el} style:left="{pos.x}px" style:top="{pos.y}px">
  {#each items as it, i (i)}
    {#if it.sep}<div class="sep" role="separator"></div>
    {:else}
      <div class="r">
        <button role="menuitem" disabled={it.disabled} onpointerenter={() => (sub = it.items ? i : -1)} onclick={() => (it.items ? (sub = i) : run(it))}>
          <span class="ck">{it.checked ? "✓" : ""}</span><span class="tx">{it.label}</span><span class="k">{it.items ? "▸" : it.key ?? ""}</span>
        </button>
        {#if it.items && sub === i}
          <div class="am aq subm" role="menu">
            {#each it.items as s, k (k)}{#if s.sep}<div class="sep"></div>{:else}<button role="menuitem" disabled={s.disabled} onclick={() => run(s)}><span class="ck">{s.checked ? "✓" : ""}</span><span class="tx">{s.label}</span><span class="k">{s.key ?? ""}</span></button>{/if}{/each}
          </div>
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .am { position: absolute; z-index: 400; min-width: 180px; max-width: min(360px, 94%); max-height: 80%; overflow: visible; padding: 4px 0; background: rgba(255, 255, 255, .96); border-radius: 5px; box-shadow: 0 5px 16px rgba(0, 0, 0, .38), 0 0 0 1px rgba(0, 0, 0, .14); }
  .r { position: relative; }
  .subm { left: 100%; top: -4px; }
  button { width: 100%; display: grid; grid-template-columns: 16px 1fr auto; align-items: center; gap: 2px; min-height: 19px; padding: 1px 16px 1px 4px; border: 0; background: none; color: #000; font: 13px/1.25 var(--aq-font); text-align: left; cursor: default; white-space: nowrap; }
  .tx { overflow: hidden; text-overflow: ellipsis; }
  button:hover:not(:disabled) { background: var(--aq-sel); color: #fff; }
  button:disabled { color: #a2a2a2; }
  .k { padding-left: 18px; }
  .sep { height: 1px; margin: 5px 0; background: #dadada; }
  @media (pointer: coarse) { button { min-height: 40px; } }
</style>
