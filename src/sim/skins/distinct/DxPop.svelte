<!-- A popover anchored to its trigger; closes on a click outside. Skins theme it with --k-* variables. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  interface Props {
    open: boolean;
    trigger: Snippet;
    children: Snippet;
    align?: "left" | "right" | "center";
    up?: boolean;
    class?: string;
    panel?: string;
    label?: string;
  }
  let { open = $bindable(false), trigger, children, align = "right", up = false, class: cls = "", panel = "", label }: Props = $props();
  let host: HTMLElement;
  $effect(() => {
    if (!open) return;
    const away = (e: PointerEvent) => { if (host && !host.contains(e.target as Node)) open = false; };
    document.addEventListener("pointerdown", away, true);
    return () => document.removeEventListener("pointerdown", away, true);
  });
</script>

<div class="pop-host {cls}" bind:this={host}>
  {@render trigger()}
  {#if open}
    <div class="pop pop-{align} {panel}" class:up role="dialog" aria-label={label}>{@render children()}</div>
  {/if}
</div>

<style>
  .pop-host { position: relative; display: flex; align-items: center; flex: none; }
  .pop { position: absolute; top: calc(100% + 6px); z-index: 70; min-width: 220px; background: var(--k-pop, #fff); color: var(--k-ink, #1b1b1b);
    border: 1px solid var(--k-pop-line, rgba(0, 0, 0, .1)); border-radius: var(--k-r-lg, 10px); box-shadow: var(--k-shadow, 0 16px 40px -12px rgba(0, 0, 0, .35));
    animation: dx-pop .14s ease-out; font-size: 13px; text-align: left; }
  .pop.up { top: auto; bottom: calc(100% + 6px); }
  .pop-right { right: 0; }
  .pop-left { left: 0; }
  .pop-center { left: 50%; translate: -50% 0; }
</style>
