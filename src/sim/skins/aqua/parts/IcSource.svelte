<!--
  iCab's source window: the page's HTML with line numbers. Lines with problems are marked; a line
  picked in the Error Report is highlighted and scrolled into view.
-->
<script lang="ts">
  import type { Rect } from "$sim/skins/retro/os.svelte";
  import type { Problem } from "../icab";
  import AquaPanel from "./AquaPanel.svelte";

  interface Props { title: string; html: string; problems: Problem[]; line: number; compact: boolean; rect: Rect; done: string; onclose: () => void }
  let { title, html, problems, line, compact, rect, done, onclose }: Props = $props();
  const lines = $derived(html.split("\n"));
  const bad = $derived(new Set(problems.filter((p) => p.kind === "error").map((p) => p.line)));
  let box = $state<HTMLDivElement>();
  $effect(() => { const n = line; box?.querySelector(`[data-l="${n}"]`)?.scrollIntoView({ block: "center" }); });
</script>

<AquaPanel {title} {rect} {compact} z={352} {done} {onclose}>
  <div class="src aq-sb" bind:this={box}>
    {#each lines as l, i (i)}<div class="l" data-l={i + 1} class:bad={bad.has(i + 1)} class:hi={line === i + 1}><span class="n">{i + 1}</span><code>{l}</code></div>{/each}
  </div>
</AquaPanel>

<style>
  .src { flex: 1; overflow: auto; background: #fff; border-top: 1px solid #9a9a9a; font: 11px/1.45 Monaco, Menlo, "Courier New", monospace; }
  .l { display: flex; white-space: pre; }
  .n { width: 42px; flex: none; padding-right: 8px; text-align: right; color: #888; background: #f2f2f2; border-right: 1px solid #ddd; user-select: none; }
  code { padding-left: 6px; font: inherit; }
  .bad .n { background: #ffd8d2; color: #a3160a; }
  .hi { background: #fff3a8; }
</style>
