<!--
  A bottom sheet: a grabber to drag it down, a title, a close button on the left and a blue check
  on the right. `full` covers the screen; otherwise the sheet hugs its content, inset from the edges.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import { tr } from "$lib/prefs.svelte";
  import { drag } from "./phone.svelte";
  interface Props { title?: string; full?: boolean; onclose: () => void; ondone?: () => void; done?: string; left?: Snippet; head?: Snippet; foot?: Snippet; children: Snippet; label?: string }
  let { title = "", full = false, onclose, ondone, done, left, head, foot, children, label }: Props = $props();
  let dy = $state(0);
  let live = $state(false);
  const g = {
    axis: "y" as const,
    move: (d: number) => { live = true; dy = Math.max(0, d); },
    end: (d: number, _a: "x" | "y", v: number) => { live = false; if (d > 110 || v > 0.7) onclose(); else dy = 0; },
  };
</script>

<button class="scrim" onclick={onclose} aria-label={tr("Закрыть", "Close")} tabindex="-1"></button>
<div class="sh" class:full class:live style:transform={dy ? `translateY(${dy}px)` : null} role="dialog" aria-label={label ?? title}>
  <div class="grab" use:drag={g}><i></i></div>
  {#if head}{@render head()}{:else}
    <header>
      {#if left}{@render left()}{:else if ondone}<button class="hb" onclick={onclose} aria-label={tr("Отмена", "Cancel")}><Icon name="x" size="20px" /></button>{:else}<span class="sp"></span>{/if}
      <b>{title}</b>
      {#if ondone}<button class="hb ok" onclick={ondone} aria-label={done ?? tr("Готово", "Done")}><Icon name="check" size="20px" /></button>{:else}<button class="hb" onclick={onclose} aria-label={tr("Закрыть", "Close")}><Icon name="x" size="20px" /></button>{/if}
    </header>
  {/if}
  <div class="bd">{@render children()}</div>
  {#if foot}<div class="ft">{@render foot()}</div>{/if}
</div>

<style>
  .scrim { position: absolute; inset: 0; z-index: 40; border: 0; padding: 0; background: rgba(0, 0, 0, .26); animation: fade .25s; cursor: default; }
  .sh { position: absolute; z-index: 41; left: 6px; right: 6px; bottom: calc(6px + var(--kb, 0px)); max-height: calc(100% - var(--ios-top, 20px) - 20px - var(--kb, 0px)); display: flex; flex-direction: column; border-radius: 36px; background: var(--c-group); color: var(--c-ink); overflow: hidden; box-shadow: 0 -10px 50px rgba(0, 0, 0, .22); animation: up .36s cubic-bezier(.2, .9, .25, 1); transition: transform .28s cubic-bezier(.2, .9, .25, 1); }
  .sh.full { left: 0; right: 0; bottom: 0; top: calc(var(--ios-top, 20px) + 2px); max-height: none; border-radius: 36px 36px 0 0; }
  .sh.live { transition: none; }
  @keyframes up { from { transform: translateY(100%); } }
  @keyframes fade { from { opacity: 0; } }
  .grab { flex: none; height: 20px; display: grid; place-items: center; cursor: grab; }
  .grab i { width: 36px; height: 5px; border-radius: 9px; background: var(--c-ink3); }
  header { flex: none; display: grid; grid-template-columns: 44px 1fr 44px; align-items: center; gap: 8px; padding: 0 14px 12px; text-align: center; }
  header b { font-weight: 600; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .hb { width: 44px; height: 44px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 50%; background: var(--c-cell); box-shadow: 0 2px 10px rgba(0, 0, 0, .08); }
  .hb.ok { background: var(--c-blue); color: #fff; }
  .bd { flex: 1; min-height: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: none; padding-bottom: calc(var(--ios-bottom, 20px) + 4px); }
  .ft { flex: none; padding: 8px 14px calc(var(--ios-bottom, 20px) + 6px); }
</style>
