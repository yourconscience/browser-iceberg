<!-- A RISC OS sprite by name (see icons.ts). -->
<script lang="ts">
  import { RO } from "./icons";
  let { name, size = 34 }: { name: string; size?: number } = $props();
</script>

<svg class="roi" viewBox="0 0 34 34" width={size} height={size} aria-hidden="true">{@html RO[name] ?? RO.text}</svg>

<style>.roi { flex: none; display: block; }</style>
