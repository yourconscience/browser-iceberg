<!-- The favicon of a tab or a list row: a spinner while loading, an internal page's icon, or the .ice site's letter. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import type { Cr } from "./kit.svelte";
  import { favOf } from "./kit.svelte";

  interface Props { cr: Cr; url: string; busy?: boolean; size?: number }
  let { cr, url, busy = false, size = 16 }: Props = $props();
  const page = $derived(cr.pageOf(url));
  const f = $derived(page ? null : favOf(url.replace(/^view-source:/, ""), cr.ru));
</script>

{#if busy}
  <span class="sp" style:width="{size}px" style:height="{size}px" aria-hidden="true"></span>
{:else if page}
  <span class="ip" style:width="{size}px" style:height="{size}px"><Icon name={cr.pageIcon(page)} size="{size}px" /></span>
{:else if url === "newtab" || !url}
  <span class="mkw" style="--ms:{size}px">{@html mark(cr.sim.b)}</span>
{:else if f}
  <span class="lt" style:width="{size}px" style:height="{size}px" style:background={f.bg} style:font-size="{Math.round(size * 0.62)}px">{f.ch}</span>
{:else}
  <span class="ip" style:width="{size}px" style:height="{size}px"><Icon name="globe" size="{size}px" /></span>
{/if}

<style>
  span { flex: none; display: inline-grid; place-items: center; }
  .sp { border-radius: 50%; border: 2px solid var(--cr-spin-track, rgba(26, 115, 232, .25)); border-top-color: var(--cr-spin, #1a73e8); animation: crspin .8s linear infinite; box-sizing: border-box; }
  @media (prefers-reduced-motion: reduce) { .sp { animation-duration: 2.4s; } }
  @keyframes crspin { to { transform: rotate(1turn); } }
  .ip { color: var(--cr-icon, #474747); }
  .lt { border-radius: 4px; color: #fff; font-weight: 700; font-family: system-ui, sans-serif; line-height: 1; letter-spacing: -.04em; }
  .mkw :global(.mk) { --s: var(--ms); box-shadow: none; }
</style>
