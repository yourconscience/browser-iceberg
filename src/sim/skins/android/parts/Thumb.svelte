<!-- A live miniature of a tab's page for tab switchers and recents. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Sim, Tab } from "$lib/sim.svelte";
  let { sim, tab, scale = 0.42, dark = false }: { sim: Sim; tab: Tab; scale?: number; dark?: boolean } = $props();
  const caps = $derived(sim.caps);
  const cls = $derived(["pr", "ua-modern", ...Object.keys(caps).filter((k) => caps[k] && k !== "blink").map((k) => "f-" + k), caps.dark && dark ? "dk" : ""].join(" "));
  const real = $derived(!!tab?.page && tab.page.kind !== "newtab");
</script>

<div class="th" class:dark inert>
  {#if real}
    <div class="in" style:width="{100 / scale}%" style:transform="scale({scale})"><div class={cls}>{@html tab.page!.html}</div></div>
  {:else}
    <div class="nt"><i class="s"></i><div class="g">{#each Array(8) as _, i (i)}<i></i>{/each}</div><i class="c"></i><i class="c"></i>{#if tab?.busy}<span><Icon name="circle-notch" /></span>{/if}</div>
  {/if}
</div>

<style>
  .th { position: relative; width: 100%; height: 100%; overflow: hidden; background: #fff; pointer-events: none; text-align: left; }
  .th.dark { background: #16181c; }
  .in { position: absolute; left: 0; top: 0; transform-origin: 0 0; container-type: inline-size; height: 1200px; }
  .in :global(marquee) { display: block; }
  .nt { position: absolute; inset: 0; padding: 18% 10% 0; display: grid; align-content: start; gap: 10px; background: var(--a-surf); }
  .nt i { display: block; border-radius: 8px; background: var(--a-surf2); }
  .nt .s { height: 16px; border-radius: 8px; }
  .nt .g { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; margin: 4px 0; }
  .nt .g i { aspect-ratio: 1; border-radius: 50%; }
  .nt .c { height: 40px; }
  .nt span { position: absolute; inset: 0; display: grid; place-items: center; font-size: 26px; color: var(--a-acc); }
  .nt span :global(svg) { animation: an-spin .8s linear infinite; }
</style>
