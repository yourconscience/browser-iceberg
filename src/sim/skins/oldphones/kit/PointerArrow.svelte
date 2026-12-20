<!-- The arrow of Pointer; a hand over links. -->
<script lang="ts">
  import type { Pointer } from "./pointer.svelte";
  let { p, hand = true }: { p: Pointer; hand?: boolean } = $props();
</script>

<div class="ptr" aria-hidden="true" style:transform="translate({p.x}px, {p.y}px)">
  {#if p.nav.cur && hand}<svg viewBox="0 0 16 20" width="17" height="21"><path d="M5 1.500v9L3 9c-1-.8-2.200.2-1.500 1.500L5 17.500c.5 1 1 1.500 2.200 1.500h4c2 0 3.300-1.300 3.300-3.300V9c0-1.800-2.300-1.800-2.300-.3 0-1.700-2.400-1.900-2.400-.3 0-1.600-2.300-1.800-2.300-.2V1.500C7.500-.2 5-.2 5 1.500z" fill="#fff" stroke="#000" /></svg>
  {:else}<svg viewBox="0 0 12 18" width="13" height="19"><path d="M1 1v13l3.200-2.800 2.100 5 2-.9-2.100-4.800H11z" fill="#fff" stroke="#000" stroke-width="1.100" /></svg>{/if}
</div>

<style>
  .ptr { position: absolute; left: -2px; top: -2px; z-index: 4; pointer-events: none; filter: drop-shadow(1px 2px 1px rgba(0, 0, 0, .4)); line-height: 0; }
</style>
