<!-- The default desktop: the window fills the screen. Real desktops live next to this file. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  let { children }: { children: Snippet; [k: string]: unknown } = $props();
</script>

<div class="plain">{@render children()}</div>

<style>
  .plain { position: absolute; inset: 0; background: #1b1d22; }
</style>
