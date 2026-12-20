<!-- An Adwaita dialog inside the window: rounded sheet with a flat header bar; a bottom sheet on phones. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  let { title, onclose, compact = false, width = 560, back, close, backLabel = "", children, start }: { title: string; onclose: () => void; compact?: boolean; width?: number; back?: () => void; close: string; backLabel?: string; children: Snippet; start?: Snippet } = $props();
  let el = $state<HTMLDivElement>();
  $effect(() => { el?.focus({ preventScroll: true }); });
</script>

<div class="scrim" class:compact role="presentation" onclick={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="d" bind:this={el} tabindex="-1" role="dialog" aria-modal="true" aria-label={title} style:width="{width}px">
    <header>{#if back}<button class="r" onclick={back} aria-label={backLabel} title={backLabel}><Icon name="caret-left" size="17px" /></button>{:else if start}{@render start()}{/if}<b>{title}</b><button class="r x" onclick={onclose} aria-label={close} title={close}><Icon name="x" size="14px" /></button></header>
    <div class="b">{@render children()}</div>
  </div>
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 70; display: grid; place-items: center; padding: 20px; background: rgba(0, 0, 0, .3); animation: f .16s; }
  .d { max-width: 100%; max-height: 100%; display: flex; flex-direction: column; border-radius: 15px; background: var(--dlgbg); color: var(--ink); box-shadow: 0 0 0 1px rgba(0, 0, 0, .08), 0 16px 48px rgba(0, 0, 0, .34); outline: 0; overflow: hidden; animation: u .2s cubic-bezier(.2, .8, .3, 1); }
  header { position: relative; flex: none; height: 47px; display: flex; align-items: center; gap: 6px; padding: 0 7px; } header b { position: absolute; left: 60px; right: 60px; text-align: center; font-weight: 700; pointer-events: none; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .r { width: 34px; height: 34px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 9px; background: none; color: inherit; } .r:hover { background: var(--h1); } .x { margin-left: auto; width: 26px; height: 26px; margin-right: 5px; border-radius: 50%; background: var(--h1); } .x:hover { background: var(--h2); }
  .b { flex: 1; min-height: 0; overflow: auto; padding: 6px 22px 24px; }
  .compact { padding: 0; place-items: end stretch; } .compact .d { width: auto !important; max-height: 92%; border-radius: 15px 15px 0 0; } .compact .b { padding: 6px 12px 22px; } .compact .r { width: 42px; height: 42px; } .compact .x { width: 36px; height: 36px; }
  @keyframes f { from { opacity: 0; } } @keyframes u { from { opacity: 0; transform: translateY(16px) scale(.97); } }
  @media (prefers-reduced-motion: reduce) { .scrim, .d { animation: none; } }
</style>
