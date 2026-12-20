<!--
  Every menu of a desktop browser on a phone: one sheet where menus open into each other instead of
  flying out to the side. Styled by the same --wkm-* variables as WkMenu.
-->
<script lang="ts">
  import type { Menu, MenuItem } from "$sim/parts/menus";
  interface Props { menus: Menu[]; title: string; back: string; onclose: () => void; variant?: "kde" | "ro" | "plain" | "gnome" | "egui"; style?: string }
  let { menus, title, back, onclose, variant = "plain", style = "" }: Props = $props();
  let path = $state<number[]>([]);
  const at = $derived.by(() => {
    let label = title, items: MenuItem[] = menus.map((m) => ({ label: m.label, items: m.items }));
    for (const i of path) { const it = items[i]; if (!it?.items) break; label = it.label; items = it.items; }
    return { label, items };
  });
  function run(it: MenuItem, i: number) {
    if (it.items) { path = [...path, i]; return; }
    onclose();
    it.act?.();
  }
</script>

<div class="ws-scrim" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="ws wkm-{variant} ws-{variant}" role="menu" aria-label={at.label} {style}>
    <div class="ws-h">
      {#if path.length}<button class="ws-bk" onclick={() => (path = path.slice(0, -1))}>‹ {back}</button>{/if}
      <b>{at.label}</b>
      <button class="ws-x" onclick={onclose} aria-label="×">×</button>
    </div>
    <div class="ws-l">
      {#each at.items as it, i (i)}
        {#if it.sep}<div class="ws-sep"></div>{:else}
          <button class="ws-i" role="menuitem" disabled={it.disabled} onclick={() => run(it, i)}><span class="ws-ck">{it.checked ? "✓" : ""}</span><span class="ws-tx">{it.label}</span><span class="ws-k">{it.items ? "›" : ""}</span></button>
        {/if}
      {/each}
    </div>
  </div>
</div>

<style>
  .ws-scrim { position: absolute; inset: 0; z-index: 70; display: flex; align-items: flex-end; background: rgba(0, 0, 0, .28); }
  .ws { --b: #fff; --i: #111; --d: #999; --s: #ddd; --h: #eee; --hi: #e6e6e6; width: 100%; max-height: 78%; display: flex; flex-direction: column; background: var(--b); color: var(--i); font: 15px/1.25 system-ui, sans-serif; border-top: 1px solid var(--s); box-shadow: 0 -10px 30px rgba(0, 0, 0, .25); }
  .ws-h { flex: none; display: flex; align-items: center; min-height: 44px; background: var(--h); border-bottom: 1px solid var(--s); }
  .ws-h b { flex: 1; min-width: 0; padding: 0 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ws-bk, .ws-x { min-height: 44px; min-width: 44px; padding: 0 12px; border: 0; background: none; color: inherit; font: inherit; }
  .ws-x { font-size: 22px; }
  .ws-l { overflow: auto; padding-bottom: env(safe-area-inset-bottom); }
  .ws-i { width: 100%; min-height: 44px; display: grid; grid-template-columns: 26px 1fr auto; align-items: center; padding: 0 14px 0 8px; border: 0; background: none; color: inherit; font: inherit; text-align: left; }
  .ws-i:active { background: var(--hi); }
  .ws-i:disabled { color: var(--d); }
  .ws-ck { text-align: center; }
  .ws-tx { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ws-sep { height: 1px; background: var(--s); }
  .ws-kde { --b: #f6f6f5; --h: #678db2; --s: #b9c1ca; --hi: #cddbe9; font-family: "DejaVu Sans", "Bitstream Vera Sans", Verdana, "Wk Noto Sans", sans-serif; font-size: 14px; }
  .ws-kde .ws-h { color: #fff; }
  .ws-ro { --b: #fff; --h: #bbb; --s: #000; --hi: #ddd; font-family: "Arimo", Helvetica, Arial, sans-serif; }
  .ws-ro .ws-sep { height: 0; background: none; border-top: 2px dotted #000; }
  .ws-egui { --b: #f8f8f8; --h: #e6e6e6; --s: #bebebe; --hi: #dcdcdc; font-family: "Wk Open Sans", sans-serif; }
  :global([data-dark="true"]) .ws-egui { --b: #1b1b1b; --i: #d8d8d8; --h: #2c2c2c; --s: #3c3c3c; --hi: #373737; --d: #777; }
</style>
