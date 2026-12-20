<!--
  Cascading menus of Windows: the Start menu branches and the right-click menus. Submenus open on
  hover or click, shift to stay on the screen, and unfold in place on a phone.
-->
<script lang="ts">
  import type { Cascade, WinKind } from "../win.svelte";
  import Self from "./WinCascade.svelte";

  interface Props { items: Cascade[]; os: WinKind; compact?: boolean; big?: boolean; onrun: () => void; x?: number; y?: number; depth?: number }
  let { items, os, compact = false, big = false, onrun, x, y, depth = 0 }: Props = $props();
  let open = $state(-1);

  function run(it: Cascade, i: number) {
    if (it.disabled) return;
    if (it.items) { open = open === i && compact ? -1 : i; return; }
    onrun();
    it.act?.();
  }
  /** Keep the menu inside the (scaled) screen. */
  function fit(el: HTMLElement) {
    const scr = el.closest(".scr") as HTMLElement | null;
    if (!scr || (compact && depth > 0)) return;
    const s = scr.getBoundingClientRect(), k = s.width / scr.offsetWidth || 1, r = el.getBoundingClientRect();
    const bottom = (r.bottom - s.bottom) / k + (depth || y !== undefined ? 30 : 0), right = (r.right - s.right) / k;
    if (bottom > 0) el.style.marginTop = `${-Math.min(bottom, (r.top - s.top) / k)}px`;
    if (right > 0) { if (depth) { el.style.left = "auto"; el.style.right = "calc(100% - 3px)"; } else el.style.marginLeft = `${-right}px`; }
  }
</script>

<div class="wc wc-{os}" class:big class:compact class:sub={depth > 0} role="menu" use:fit style={x !== undefined ? `position:absolute;left:${x}px;top:${y}px` : undefined}>
  {#each items as it, i (i)}
    {#if it.sep}
      <div class="sep" role="separator"></div>
    {:else}
      <div class="row">
        <button class="it" class:on={open === i} class:bold={it.bold} role="menuitem" aria-haspopup={it.items ? "true" : undefined} aria-expanded={it.items ? open === i : undefined} disabled={it.disabled}
          onpointerenter={(e) => { if (e.pointerType === "mouse" && !compact) open = it.items ? i : -1; }} onclick={() => run(it, i)}>
          <span class="ic">{#if it.checked}<b>✓</b>{:else if it.icon}{@html it.icon}{/if}</span>
          <span class="tx">{it.label}</span>
          {#if it.items}<span class="ar" aria-hidden="true"></span>{/if}
        </button>
        {#if it.items && open === i}
          <Self items={it.items} {os} {compact} {onrun} depth={depth + 1} />
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .wc { min-width: 140px; user-select: none; z-index: 10; }
  .row { position: relative; }
  .sub { position: absolute; left: calc(100% - 3px); top: -3px; }
  .it { display: flex; align-items: center; gap: 6px; width: 100%; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; cursor: default; white-space: nowrap; padding: 2px 6px 2px 4px; min-height: 20px; }
  .ic { width: 16px; height: 16px; flex: none; display: grid; place-items: center; }
  .ic :global(svg) { width: 16px; height: 16px; display: block; }
  .tx { flex: 1; max-width: 250px; overflow: hidden; text-overflow: ellipsis; padding-right: 14px; }
  .bold .tx { font-weight: 700; }
  .ar { width: 0; height: 0; border: 4px solid transparent; border-left-color: currentColor; border-right: 0; }
  .wc-w95 { background: #c0c0c0; color: #000; padding: 3px; box-shadow: inset -1px -1px #000, inset 1px 1px #dfdfdf, inset -2px -2px #808080, inset 2px 2px #fff; }
  .wc-w95 .sep { height: 0; margin: 3px 1px; border-top: 1px solid #808080; border-bottom: 1px solid #fff; }
  .wc-w95 .it.on, .wc-w95 .it:hover:not(:disabled) { background: #000080; color: #fff; }
  .wc-w95 .it:disabled { color: #808080; text-shadow: 1px 1px #fff; }
  .wc-w95.big .it { min-height: 32px; gap: 10px; padding-left: 8px; }
  .wc-w95.big > .row > .it .ic, .wc-w95.big > .row > .it .ic :global(svg) { width: 24px; height: 24px; }
  .wc-xp { background: #fff; color: #000; border: 1px solid #aca899; padding: 2px; box-shadow: 3px 3px 5px rgba(0, 0, 0, .3); }
  .wc-xp .it { min-height: 22px; }
  .wc-xp .sep { height: 1px; margin: 3px 2px; background: #aca899; }
  .wc-xp .it.on, .wc-xp .it:hover:not(:disabled) { background: #316ac5; color: #fff; }
  .wc-xp .it:disabled { color: #aca899; }
  .wc-w7 { background: #f2f2f2; color: #000; border: 1px solid #979797; padding: 2px; box-shadow: 4px 4px 6px -2px rgba(0, 0, 0, .4); }
  .wc-w7 .it { min-height: 22px; border-radius: 3px; border: 1px solid transparent; }
  .wc-w7 .sep { height: 1px; margin: 3px 2px 3px 28px; background: #e0e0e0; }
  .wc-w7 .it.on, .wc-w7 .it:hover:not(:disabled) { background: linear-gradient(rgba(220, 236, 252, .6), rgba(193, 219, 252, .6)); border-color: #aecff7; }
  .wc-w7 .it:disabled { color: #8a8a8a; }
  /* phones: branches unfold in place */
  .compact.sub { position: static; box-shadow: none; border: 0; margin-left: 14px; padding: 0; background: transparent; }
  .compact .it { min-height: 40px; }
  .compact .it.on .ar { transform: rotate(90deg); }
  .compact .tx { max-width: none; }
</style>
