<!-- A site's letter icon, or the browser's own mark for the new tab page. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import type { Mob } from "./mob.svelte";
  let { m, url, size = 18, busy = false }: { m: Mob<any>; url: string; size?: number; busy?: boolean } = $props();
  const f = $derived(m.fav(url));
</script>

{#if busy}<span class="sp" style:width="{size}px" style:height="{size}px"></span>
{:else if f}<span class="fv" style:--fv="{size}px" style:background={f.color}>{f.letter}</span>
{:else if url === "newtab" || !url}<span class="mk-w" style:--ms="{size}px">{@html mark(m.sim.b)}</span>
{:else}<span class="fv gl" style:--fv="{size}px"><Icon name={url.startsWith("view-source:") ? "code" : "globe"} /></span>{/if}

<style>
  .sp { flex: none; display: inline-block; border-radius: 50%; border: 2px solid var(--a-line); border-top-color: var(--a-acc); animation: an-spin .8s linear infinite; }
  .mk-w { flex: none; display: inline-grid; }
  .mk-w :global(.mk) { --s: var(--ms); box-shadow: none; }
</style>
