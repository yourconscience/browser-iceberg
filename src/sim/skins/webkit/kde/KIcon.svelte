<!-- A KDE 3.5 style icon by name (see icons.ts). -->
<script lang="ts">
  import { kicon } from "./icons";
  let { name, size = 32 }: { name: string; size?: number } = $props();
  const id = $props.id();
</script>

<svg class="kic" viewBox="0 0 32 32" width={size} height={size} aria-hidden="true">{@html kicon(name, id)}</svg>

<style>
  .kic { flex: none; display: block; }
</style>
