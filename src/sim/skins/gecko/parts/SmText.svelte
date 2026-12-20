<!-- Plain text of a letter or a chat line, with .ice links that open in the browser window. -->
<script lang="ts">
  import type { Suite } from "../sm.svelte";
  import { parts } from "../../retro/mail";
  let { suite, text }: { suite: Suite; text: string } = $props();
</script>

{#each parts(text) as p, k (k)}{#if p.url}<button class="lnk" onclick={() => suite.visit(p.url!)}>{p.t}</button>{:else}{p.t}{/if}{/each}
