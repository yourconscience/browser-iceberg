<!-- A Phosphor icon by name (see icons.js); unknown names render nothing. -->
<script lang="ts">
  import { P } from "./icons.js";
  let { name, size = "1em", class: cls = "" }: { name: string; size?: string; class?: string } = $props();
</script>

<svg class="ic {cls}" viewBox="0 0 256 256" width={size} height={size} fill="currentColor" aria-hidden="true">{@html (P as Record<string, string>)[name] ?? ""}</svg>

<style>
  .ic { flex: none; display: inline-block; vertical-align: middle; }
</style>
