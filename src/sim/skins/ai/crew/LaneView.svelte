<!--
  The page area of one lane (an agent's task tabs, a Space). It stays mounted while hidden so the
  agent keeps working out of sight; shown, it carries the agent's cursor, an optional glow, and a
  cover that keeps the person's clicks off the page while the agent is in control.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Viewport from "$sim/Viewport.svelte";
  import AiCursor from "../shared/AiCursor.svelte";
  import type { Lane } from "./crew.svelte";
  interface Props { lane: Lane; shown: boolean; color?: string; glow?: boolean; name?: string; onblocked?: () => void; ntp?: Snippet<[Sim]> }
  let { lane, shown, color = "#2563eb", glow = false, name = "", onblocked, ntp }: Props = $props();
  const locked = $derived(shown && lane.busy && !lane.you);
</script>

<div class="lane" class:shown bind:this={lane.root} style:--lane={color} aria-hidden={!shown}>
  <div class="lane-vp"><Viewport sim={lane.sim} ua="modern" /></div>
  {#if ntp && lane.url === "newtab"}<div class="lane-ntp">{@render ntp(lane.sim)}</div>{/if}
  {#if shown && glow && lane.busy}<div class="lane-glow" class:need={lane.state === "need" || lane.state === "ask"} aria-hidden="true"></div>{/if}
  {#if locked}<button class="lane-lock" onclick={() => onblocked?.()} aria-label={lane.sim.t("Агент управляет страницей. Перехватите управление, чтобы пользоваться ею.", "The agent is in control. Take over to use this page.")}></button>{/if}
  {#if shown}<AiCursor agent={lane.agent} {color} {name} />{/if}
</div>

<style>
  .lane { position: absolute; inset: 0; visibility: hidden; pointer-events: none; }
  .lane.shown { visibility: visible; pointer-events: auto; z-index: 3; }
  .lane-vp, .lane-ntp { position: absolute; inset: 0; }
  .lane-glow { position: absolute; inset: 0; z-index: 30; pointer-events: none; box-shadow: inset 0 0 0 3px var(--lane), inset 0 0 44px color-mix(in srgb, var(--lane) 55%, transparent); animation: lg 2s ease-in-out infinite; }
  .lane-glow.need { --lane: #e5a50a; animation: none; }
  @keyframes lg { 50% { opacity: .55; } }
  .lane-lock { position: absolute; inset: 0; z-index: 29; border: 0; padding: 0; margin: 0; background: transparent; cursor: not-allowed; }
  @media (prefers-reduced-motion: reduce) { .lane-glow { animation: none; } }
</style>
