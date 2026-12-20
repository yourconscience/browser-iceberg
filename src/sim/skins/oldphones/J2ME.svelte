<!--
  Java browsers on a 2008 phone: Opera Mini 4 and UC Browser 8. Both draw the whole 240x320 screen
  themselves and get pages that a server has already squeezed.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import "./kit/old.css";
  import OperaMini from "./parts/OperaMini.svelte";
  import UcBrowser from "./parts/UcBrowser.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
</script>

{#if b.id === "ucbrowser"}<UcBrowser {sim} {b} {compact} />{:else}<OperaMini {sim} {b} {compact} />{/if}
