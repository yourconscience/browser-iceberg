<!-- The agent's own pointer: glides to what it is about to use, pulses on click, says what it does. -->
<script lang="ts">
  import type { Agent } from "./agent.svelte";
  let { agent, color = "#2563eb", name = "", quiet = false }: { agent: Agent; color?: string; name?: string; quiet?: boolean } = $props();
  const c = $derived(agent.cur);
</script>

{#if c.on && !agent.away}
  <div class="aic" style:transform="translate({c.x}px, {c.y}px)" style:--aic={color} aria-hidden="true">
    {#key c.press}<span class="ring"></span>{/key}
    <svg width="22" height="24" viewBox="0 0 22 24"><path d="M2 1.5 L2 19 L6.8 14.6 L10 22 L13.6 20.4 L10.4 13.2 L17 13 Z" fill="var(--aic)" stroke="#fff" stroke-width="1.6" stroke-linejoin="round" /></svg>
    {#if !quiet && (c.say || name)}<span class="say">{#if name}<b>{name}</b>{/if}{c.say}</span>{/if}
  </div>
{/if}

<style>
  .aic { position: absolute; left: 0; top: 0; z-index: 60; pointer-events: none; transition: transform .62s cubic-bezier(.3, .7, .2, 1); filter: drop-shadow(0 2px 4px rgba(0, 0, 0, .35)); }
  .aic svg { position: absolute; left: -2px; top: -1px; }
  .say { position: absolute; left: 18px; top: 22px; max-width: 260px; padding: 4px 9px; border-radius: 9px; background: var(--aic); color: #fff; font: 500 12px/1.35 -apple-system, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .say b { margin-right: 6px; font-weight: 700; opacity: .85; }
  .ring { position: absolute; left: -14px; top: -14px; width: 28px; height: 28px; border-radius: 50%; border: 2px solid var(--aic); opacity: 0; animation: aic-ring .5s ease-out; }
  @keyframes aic-ring { from { transform: scale(.3); opacity: .9; } to { transform: scale(1.4); opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .aic { transition: none; } .ring { animation: none; } }
</style>
