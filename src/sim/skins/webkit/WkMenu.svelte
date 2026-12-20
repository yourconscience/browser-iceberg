<!--
  A pop-up menu for the WebKit family: macOS vibrant menus, GNOME popovers, KDE 3 menus, RISC OS
  menus, Ladybird and egui. Items are MenuItem (menus.ts) plus an icon, a header line, or a row of
  buttons (zoom - 100% +). Closes on a click outside (except on [data-wkm-anchor]) and on Escape.
-->
<script lang="ts" module>
  import type { MenuItem } from "$sim/parts/menus";
  export interface WkItem extends MenuItem {
    icon?: string;
    /** A grey caption line instead of a command. */
    header?: boolean;
    /** Inline buttons in one row, e.g. zoom controls. */
    row?: { label: string; icon?: string; act?: () => void; wide?: boolean; disabled?: boolean }[];
    items?: WkItem[];
    /** Shown on the right in place of the shortcut. */
    note?: string;
  }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import Self from "./WkMenu.svelte";

  interface Props {
    items: WkItem[];
    variant?: "mac" | "gnome" | "kde" | "ro" | "lb" | "egui" | "ddg" | "plain";
    onclose: () => void;
    style?: string;
    /** RISC OS menus carry a title bar. */
    title?: string;
    sub?: boolean;
    label?: string;
  }
  let { items, variant = "mac", onclose, style = "", title, sub = false, label }: Props = $props();
  let el = $state<HTMLDivElement>();
  let open = $state(-1);
  let hi = $state(-1);

  function run(it: WkItem) {
    if (it.disabled || it.sep || it.header) return;
    if (it.items) { open = items.indexOf(it); return; }
    onclose();
    it.act?.();
  }
  // A submenu that would leave the window (the nearest box that clips) moves up, or opens to the left.
  $effect(() => {
    if (!sub || !el) return;
    if (getComputedStyle(el).position === "static") { el.scrollIntoView({ block: "nearest" }); return; }
    let box: Element | null = el.parentElement;
    while (box && (box.classList.contains("wkm") || getComputedStyle(box).overflowY === "visible")) box = box.parentElement;
    const m = el.getBoundingClientRect(), w = (box ?? document.documentElement).getBoundingClientRect();
    const up = Math.min(m.bottom - w.bottom + 8, m.top - w.top - 8);
    if (up > 0) el.style.marginTop = -up + "px";
    if (m.right > w.right - 4) { const p = el.parentElement!.getBoundingClientRect(); if (p.left - m.width > w.left) { el.style.left = "auto"; el.style.right = "calc(100% - 4px)"; } }
  });
  $effect(() => {
    if (sub) return;
    const away = (e: PointerEvent) => {
      const t = e.target as Element;
      if (el?.contains(t) || t.closest?.("[data-wkm-anchor]") || t.closest?.(".wkm")) return;
      onclose();
    };
    const key = (e: KeyboardEvent) => {
      const list = items.filter((x) => !x.sep && !x.header && !x.disabled && !x.row);
      if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); onclose(); }
      else if (e.key === "ArrowDown" || e.key === "ArrowUp") {
        e.preventDefault();
        const cur = list.indexOf(items[hi]);
        const next = list[(cur + (e.key === "ArrowDown" ? 1 : -1) + list.length) % list.length];
        hi = items.indexOf(next);
      } else if (e.key === "Enter" && hi >= 0) { e.preventDefault(); run(items[hi]); }
    };
    document.addEventListener("pointerdown", away, true);
    window.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", away, true); window.removeEventListener("keydown", key, true); };
  });
</script>

<div class="wkm wkm-{variant}" class:sub {style} bind:this={el} role="menu" aria-label={label ?? title}>
  {#if title}<div class="wkm-title">{title}</div>{/if}
  {#each items as it, i (i)}
    {#if it.sep}
      <div class="wkm-sep" role="separator"></div>
    {:else if it.header}
      <div class="wkm-h">{it.label}</div>
    {:else if it.row}
      <div class="wkm-row">
        {#if it.label}<span class="wkm-rl">{it.label}</span>{/if}
        {#each it.row as r, j (j)}
          <button class="wkm-rb" class:wide={r.wide} disabled={r.disabled} onclick={() => r.act?.()} aria-label={r.label} title={r.label}>
            {#if r.icon}<Icon name={r.icon} size="16px" />{:else}{r.label}{/if}
          </button>
        {/each}
      </div>
    {:else}
      <div class="wkm-slot">
        <button class="wkm-it" class:hi={hi === i} class:on={open === i} role="menuitem" disabled={it.disabled}
          onpointerenter={() => { hi = i; open = it.items ? i : -1; }} onclick={() => run(it)}>
          {#if variant !== "ro"}<span class="wkm-ck">{#if it.checked}<Icon name="check" size="13px" />{:else if it.icon}<Icon name={it.icon} size="16px" />{/if}</span>{/if}
          <span class="wkm-tx">{it.label}</span>
          {#if it.items}<span class="wkm-k wkm-arr">{variant === "ro" ? "⇨" : "›"}</span>{:else if it.note || it.key}<span class="wkm-k">{it.note ?? it.key}</span>{/if}
          {#if variant === "ro" && it.checked}<span class="wkm-tick">✓</span>{/if}
        </button>
        {#if it.items && open === i}
          <Self items={it.items} {variant} {onclose} sub={true} style="" title={variant === "ro" ? it.label : undefined} />
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .wkm { position: absolute; z-index: 60; min-width: 220px; max-width: min(360px, 92vw); display: flex; flex-direction: column; padding: 5px; user-select: none; text-align: left;
    background: var(--wkm-bg); color: var(--wkm-ink); font: var(--wkm-font); border-radius: var(--wkm-r); box-shadow: var(--wkm-shadow); border: var(--wkm-border, 0);
    backdrop-filter: var(--wkm-blur, none); max-height: min(80vh, 640px); overflow: auto; }
  .wkm.sub { top: -6px; left: calc(100% - 4px); max-height: none; overflow: visible; }
  /* An open submenu flies out of the menu, so the menu must not clip it. */
  .wkm:has(> .wkm-slot > :global(.wkm.sub)) { overflow: visible; }
  .wkm > * { flex-shrink: 0; }
  .wkm-slot { position: relative; }
  .wkm-it { width: 100%; display: grid; grid-template-columns: 20px 1fr auto; align-items: center; gap: 6px; min-height: var(--wkm-h, 24px); padding: 0 10px 0 6px; border: 0; background: transparent; color: inherit; font: inherit; text-align: left; border-radius: var(--wkm-ir); cursor: default; white-space: nowrap; }
  .wkm-it:hover:not(:disabled), .wkm-it.hi:not(:disabled), .wkm-it.on { background: var(--wkm-hi); color: var(--wkm-hi-ink); }
  .wkm-it:disabled { color: var(--wkm-dis); }
  .wkm-ck { display: grid; place-items: center; opacity: .9; }
  .wkm-tx { overflow: hidden; text-overflow: ellipsis; }
  .wkm-k { opacity: .55; padding-left: 18px; font-size: .92em; }
  .wkm-arr { opacity: .7; }
  .wkm-sep { height: 1px; margin: 5px 8px; background: var(--wkm-sep); }
  .wkm-h { padding: 6px 10px 3px 32px; font-size: .82em; font-weight: 600; color: var(--wkm-dis); }
  .wkm-row { display: flex; align-items: center; gap: 4px; padding: 3px 6px 3px 32px; }
  .wkm-rl { flex: 1; }
  .wkm-rb { min-width: 34px; height: 26px; display: grid; place-items: center; border: 0; border-radius: var(--wkm-ir); background: var(--wkm-rb, rgba(127, 127, 127, .14)); color: inherit; font: inherit; cursor: default; }
  .wkm-rb.wide { min-width: 58px; font-variant-numeric: tabular-nums; }
  .wkm-rb:hover:not(:disabled) { background: var(--wkm-hi); color: var(--wkm-hi-ink); }
  .wkm-rb:disabled { opacity: .45; }
  @media (pointer: coarse) { .wkm-it { min-height: 40px; } .wkm-rb { height: 36px; min-width: 40px; } }

  /* macOS 26 */
  .wkm-mac { --wkm-bg: rgba(246, 246, 246, .86); --wkm-ink: #1d1d1f; --wkm-font: 13px/1.2 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; --wkm-r: 12px; --wkm-ir: 7px;
    --wkm-shadow: 0 0 0 .5px rgba(0, 0, 0, .18), 0 12px 34px -6px rgba(0, 0, 0, .32); --wkm-hi: #0a64d6; --wkm-hi-ink: #fff; --wkm-dis: rgba(0, 0, 0, .3); --wkm-sep: rgba(0, 0, 0, .1); --wkm-blur: blur(30px) saturate(1.8); --wkm-h: 24px; }
  :global(.dark) .wkm-mac, :global([data-dark="true"]) .wkm-mac { --wkm-bg: rgba(40, 40, 42, .86); --wkm-ink: #f2f2f2; --wkm-dis: rgba(255, 255, 255, .32); --wkm-sep: rgba(255, 255, 255, .12); --wkm-shadow: 0 0 0 .5px rgba(255, 255, 255, .14), 0 12px 34px -6px rgba(0, 0, 0, .6); }
  /* GNOME / libadwaita popover */
  .wkm-gnome { --wkm-bg: #fff; --wkm-ink: #1e1e1e; --wkm-font: 14.5px/1.2 "Adwaita Sans", Inter, Cantarell, system-ui, sans-serif; --wkm-r: 14px; --wkm-ir: 8px; --wkm-shadow: 0 0 0 1px rgba(0, 0, 0, .06), 0 6px 22px rgba(0, 0, 0, .18);
    --wkm-hi: rgba(0, 0, 6, .07); --wkm-hi-ink: inherit; --wkm-dis: rgba(0, 0, 6, .4); --wkm-sep: rgba(0, 0, 6, .1); --wkm-h: 34px; padding: 6px; }
  :global([data-dark="true"]) .wkm-gnome { --wkm-bg: #36363a; --wkm-ink: #fff; --wkm-hi: rgba(255, 255, 255, .08); --wkm-dis: rgba(255, 255, 255, .45); --wkm-sep: rgba(255, 255, 255, .12); --wkm-shadow: 0 0 0 1px rgba(0, 0, 0, .5), 0 6px 22px rgba(0, 0, 0, .4); }
  .wkm-gnome .wkm-it { grid-template-columns: 0 1fr auto; padding: 0 12px; }
  .wkm-gnome .wkm-ck:empty { display: none; }
  .wkm-gnome .wkm-it:has(.wkm-ck:not(:empty)) { grid-template-columns: 20px 1fr auto; padding-left: 8px; }
  .wkm-gnome .wkm-row { padding: 4px 6px 8px; justify-content: center; }
  .wkm-gnome .wkm-rb { min-width: 44px; height: 34px; border-radius: 8px; }
  .wkm-gnome .wkm-rb.wide { flex: 1; }
  .wkm-gnome .wkm-h { padding-left: 12px; }
  /* KDE 3.5 Plastik */
  .wkm-kde { --wkm-bg: #f6f6f5; --wkm-ink: #000; --wkm-font: 12px/1.2 "DejaVu Sans", "Bitstream Vera Sans", Verdana, "Wk Noto Sans", sans-serif; --wkm-r: 0; --wkm-ir: 0; --wkm-shadow: 2px 2px 3px rgba(0, 0, 0, .3);
    --wkm-border: 1px solid #8e8e8e; --wkm-hi: #678db2; --wkm-hi-ink: #fff; --wkm-dis: #9a9a9a; --wkm-sep: #c6c6c6; --wkm-h: 22px; padding: 2px; min-width: 200px; }
  /* RISC OS */
  .wkm-ro { --wkm-bg: #fff; --wkm-ink: #000; --wkm-font: 15px/1.15 "Arimo", Helvetica, Arial, sans-serif; --wkm-r: 0; --wkm-ir: 0; --wkm-shadow: 3px 3px 0 rgba(0, 0, 0, .25); --wkm-border: 2px solid #000;
    --wkm-hi: #000; --wkm-hi-ink: #fff; --wkm-dis: #9a9a9a; --wkm-sep: #000; --wkm-h: 26px; padding: 0; min-width: 180px; }
  .wkm-ro .wkm-it { grid-template-columns: 1fr auto; padding: 0 8px; }
  .wkm-ro .wkm-sep { margin: 0; height: 0; border-top: 2px dotted #000; background: none; }
  .wkm-ro .wkm-title { padding: 3px 8px; background: #bbb; border-bottom: 2px solid #000; text-align: center; font-weight: 700; }
  .wkm-ro .wkm-tick { position: absolute; left: 0; }
  .wkm-ro.sub { top: 0; left: calc(100% + 2px); }
  /* Ladybird 2026 quiet design */
  .wkm-lb { --wkm-bg: #fbfbfc; --wkm-ink: #1d1d1f; --wkm-font: 13px/1.25 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; --wkm-r: 12px; --wkm-ir: 6px;
    --wkm-shadow: 0 0 0 1px rgba(0, 0, 0, .1), 0 14px 36px rgba(0, 0, 0, .16); --wkm-hi: rgba(0, 0, 0, .06); --wkm-hi-ink: inherit; --wkm-dis: #b3b3b9; --wkm-sep: #dcdce0; --wkm-h: 28px; padding: 6px; }
  .wkm-lb:not(.sub) { min-width: 280px; }
  :global([data-dark="true"]) .wkm-lb { --wkm-bg: #333336; --wkm-ink: #f2f2f5; --wkm-hi: rgba(255, 255, 255, .08); --wkm-dis: #6b6b72; --wkm-sep: #48484e; --wkm-shadow: 0 0 0 1px rgba(255, 255, 255, .12), 0 14px 36px rgba(0, 0, 0, .45); }
  /* egui (servoshell) */
  .wkm-egui { --wkm-bg: #f8f8f8; --wkm-ink: #3c3c3c; --wkm-font: 300 13.5px/1.2 "Wk Open Sans", "Open Sans", Ubuntu, sans-serif; --wkm-r: 6px; --wkm-ir: 3px; --wkm-shadow: 0 8px 18px rgba(0, 0, 0, .3); --wkm-border: 1px solid #bebebe;
    --wkm-hi: #e6e6e6; --wkm-hi-ink: #000; --wkm-dis: #9a9a9a; --wkm-sep: #d0d0d0; --wkm-h: 24px; }
  :global([data-dark="true"]) .wkm-egui { --wkm-bg: #1b1b1b; --wkm-ink: #bebebe; --wkm-border: 1px solid #3c3c3c; --wkm-hi: #373737; --wkm-hi-ink: #fff; --wkm-sep: #3c3c3c; }
  /* DuckDuckGo */
  .wkm-ddg { --wkm-bg: rgba(250, 250, 250, .96); --wkm-ink: #222; --wkm-font: 13px/1.2 -apple-system, BlinkMacSystemFont, "Inter", system-ui, sans-serif; --wkm-r: 10px; --wkm-ir: 6px; --wkm-shadow: 0 0 0 .5px rgba(0, 0, 0, .2), 0 10px 30px -6px rgba(0, 0, 0, .3);
    --wkm-hi: #3969ef; --wkm-hi-ink: #fff; --wkm-dis: rgba(0, 0, 0, .32); --wkm-sep: rgba(0, 0, 0, .1); --wkm-blur: blur(24px); --wkm-h: 26px; }
  :global([data-dark="true"]) .wkm-ddg { --wkm-bg: rgba(42, 42, 42, .96); --wkm-ink: #eee; --wkm-dis: rgba(255, 255, 255, .35); --wkm-sep: rgba(255, 255, 255, .12); }
  .wkm-plain { --wkm-bg: #fff; --wkm-ink: #111; --wkm-font: 13px/1.2 system-ui, sans-serif; --wkm-r: 6px; --wkm-ir: 4px; --wkm-shadow: 0 6px 20px rgba(0, 0, 0, .25); --wkm-hi: #e4007c; --wkm-hi-ink: #fff; --wkm-dis: #999; --wkm-sep: #ddd; }
</style>
