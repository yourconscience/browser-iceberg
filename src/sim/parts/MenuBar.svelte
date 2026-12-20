<!--
  A classic menu bar with drop-down menus. Open one by click; while one is open, hovering another
  label switches to it, like real menu bars. Arrow keys move, Enter runs, Escape closes.
  Look it up per OS with CSS variables on any ancestor:
  --mb-bg --mb-ink --mb-font --mb-hi --mb-hi-ink --mb-dd-bg --mb-dd-ink --mb-dd-border --mb-dd-shadow --mb-dd-radius --mb-dis
-->
<script lang="ts">
  import type { Menu, MenuItem } from "./menus";

  interface Props { menus: Menu[]; class?: string; onplay?: () => void }
  let { menus, class: cls = "", onplay }: Props = $props();

  let open = $state(-1);
  let hi = $state(-1);
  let sub = $state(-1);
  let bar: HTMLDivElement;

  function toggle(i: number) { open = open === i ? -1 : i; hi = -1; sub = -1; onplay?.(); }
  function run(it: MenuItem) {
    if (it.disabled || it.sep || it.items) return;
    open = -1; sub = -1;
    onplay?.();
    it.act?.();
  }
  function onkeydown(e: KeyboardEvent) {
    if (open < 0) return;
    const items = menus[open].items;
    const step = (d: number) => {
      let j = hi;
      for (let k = 0; k < items.length; k++) { j = (j + d + items.length) % items.length; if (!items[j].sep && !items[j].disabled) break; }
      hi = j;
    };
    if (e.key === "Escape") { open = -1; e.stopPropagation(); e.preventDefault(); }
    else if (e.key === "ArrowDown") { step(1); e.preventDefault(); }
    else if (e.key === "ArrowUp") { step(-1); e.preventDefault(); }
    else if (e.key === "ArrowRight") { open = (open + 1) % menus.length; hi = -1; e.preventDefault(); }
    else if (e.key === "ArrowLeft") { open = (open - 1 + menus.length) % menus.length; hi = -1; e.preventDefault(); }
    else if (e.key === "Enter" && hi >= 0) { run(items[hi]); e.preventDefault(); }
  }
  $effect(() => {
    if (open < 0) return;
    const away = (e: PointerEvent) => { if (!bar.contains(e.target as Node)) { open = -1; sub = -1; } };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
</script>

<svelte:window {onkeydown} />

<div class="mb {cls}" role="menubar" bind:this={bar}>
  {#each menus as m, i (m.label + i)}
    <div class="mb-slot">
      <button class="mb-l" class:on={open === i} role="menuitem" aria-haspopup="true" aria-expanded={open === i}
        onclick={() => toggle(i)} onpointerenter={() => { if (open >= 0 && open !== i) { open = i; hi = -1; sub = -1; } }}>{m.label}</button>
      {#if open === i}
        <div class="mb-dd" role="menu">
          {#each m.items as it, j (j)}
            {#if it.sep}
              <div class="mb-sep" role="separator"></div>
            {:else}
              <div class="mb-row">
                <button class="mb-it" class:hi={hi === j} role="menuitem" disabled={it.disabled}
                  onpointerenter={() => { hi = j; sub = it.items ? j : -1; }} onclick={() => (it.items ? (sub = j) : run(it))}>
                  <span class="mb-ck">{it.checked ? "✓" : ""}</span>
                  <span class="mb-tx">{it.label}</span>
                  <span class="mb-k">{it.items ? "▸" : it.key ?? ""}</span>
                </button>
                {#if it.items && sub === j}
                  <div class="mb-dd mb-sub" role="menu">
                    {#each it.items as s, k (k)}
                      {#if s.sep}<div class="mb-sep"></div>{:else}
                        <button class="mb-it" role="menuitem" disabled={s.disabled} onclick={() => run(s)}>
                          <span class="mb-ck">{s.checked ? "✓" : ""}</span><span class="mb-tx">{s.label}</span><span class="mb-k">{s.key ?? ""}</span>
                        </button>
                      {/if}
                    {/each}
                  </div>
                {/if}
              </div>
            {/if}
          {/each}
        </div>
      {/if}
    </div>
  {/each}
</div>

<style>
  .mb { display: flex; align-items: stretch; flex-wrap: nowrap; overflow: visible; background: var(--mb-bg, #c0c0c0); color: var(--mb-ink, #000); font: var(--mb-font, 12px/1.2 "MS Sans Serif", Tahoma, sans-serif); user-select: none; position: relative; z-index: 20; }
  .mb-slot { position: relative; }
  .mb-l { border: 0; background: transparent; color: inherit; font: inherit; padding: var(--mb-pad, 3px 8px); cursor: default; white-space: nowrap; min-height: 100%; }
  .mb-l:hover, .mb-l.on { background: var(--mb-hi, #000080); color: var(--mb-hi-ink, #fff); }
  .mb-dd { position: absolute; left: 0; top: 100%; min-width: 200px; display: flex; flex-direction: column; padding: var(--mb-dd-pad, 2px); background: var(--mb-dd-bg, #c0c0c0); color: var(--mb-dd-ink, #000);
    border: var(--mb-dd-border, 2px outset #fff); box-shadow: var(--mb-dd-shadow, 2px 2px 0 rgba(0, 0, 0, .35)); border-radius: var(--mb-dd-radius, 0); z-index: 30; }
  .mb-sub { left: 100%; top: -3px; }
  .mb-row { position: relative; }
  .mb-it { width: 100%; display: grid; grid-template-columns: 18px 1fr auto; align-items: center; gap: 4px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; padding: var(--mb-it-pad, 3px 12px 3px 4px); border-radius: var(--mb-it-radius, 0); cursor: default; white-space: nowrap; min-height: 22px; }
  .mb-it:hover:not(:disabled), .mb-it.hi:not(:disabled) { background: var(--mb-hi, #000080); color: var(--mb-hi-ink, #fff); }
  .mb-it:disabled { color: var(--mb-dis, #808080); text-shadow: var(--mb-dis-shadow, 1px 1px 0 #fff); }
  .mb-k { padding-left: 24px; opacity: .85; }
  .mb-sep { height: 0; margin: 3px 2px; border-top: var(--mb-sep, 1px solid #808080); border-bottom: var(--mb-sep2, 1px solid #fff); }
  @media (pointer: coarse) { .mb-it { min-height: 36px; } .mb-l { padding: var(--mb-pad-touch, 8px 10px); } }
</style>
