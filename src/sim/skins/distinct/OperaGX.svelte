<!-- Opera GX (2026), on the shared Opera core: GX Control, GX Corner, Twitch, mods, sounds, panic button. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import OpCore from "./OpCore.svelte";
  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
</script>

<OpCore {sim} {b} {compact} gx />
