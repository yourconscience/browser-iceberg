<!-- Opera One R3 (2026), on the shared Opera core: themes, workspaces, messengers, player, Opera AI. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import OpCore from "./OpCore.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
</script>

<OpCore {sim} {b} {compact} />
