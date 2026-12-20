<!-- The icon of a tab or a history row: site favicon, the browser's own page icon, or the throbber. -->
<script lang="ts">
  import { mark } from "$lib/icons.js";
  import type { Gk } from "../gecko.svelte";
  import { SITE_FAV, hostOf } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk, url, busy = false, size = 16 }: { gk: Gk; url: string; busy?: boolean; size?: number } = $props();

  const ABOUT: Record<string, string> = {
    preferences: "gear-six", settings: "gear-six", config: "warning", addons: "puzzle-piece", firefoxview: "ff-view", downloads: "download-simple",
    privatebrowsing: "mask", robots: "robot", support: "wrench", processes: "cpu", logins: "lock-key", torconnect: "onion", tor: "onion",
    customizing: "paint-brush", hub: "sliders", httpsonly: "warning", blank: "file",
  };
  const about = $derived(url.startsWith("about:") ? url.slice(6).split(/[#?]/)[0] : null);
  const fav = $derived(SITE_FAV[hostOf(url)]);
</script>

{#if busy}
  <span class="gk-throb" style:width="{size}px" style:height="{size}px"></span>
{:else if url === "newtab" || about === "home" || about === "newtab" || about === "logopage"}
  <span class="gk-favmk" style:--s="{size}px">{@html mark(gk.b)}</span>
{:else if about && ABOUT[about]}
  <span class="gk-fav gi-fav" style:width="{size}px" style:height="{size}px"><GkIcon n={ABOUT[about]} size="{size}px" /></span>
{:else if url.startsWith("view-source:")}
  <span class="gk-fav gi-fav" style:width="{size}px" style:height="{size}px"><GkIcon n="code" size="{size}px" /></span>
{:else if fav}
  <span class="gk-fav" style:background={fav[2]} style:width="{size}px" style:height="{size}px" style:font-size="{Math.round(size * (fav[1].length > 1 ? 0.45 : 0.6))}px">{gk.lang === "ru" ? fav[0] : fav[1]}</span>
{:else}
  <span class="gk-fav gi-fav" style:width="{size}px" style:height="{size}px"><GkIcon n="globe" size="{size}px" /></span>
{/if}

<style>
  .gk-favmk { flex: none; display: inline-grid; width: var(--s); height: var(--s); }
  .gk-favmk :global(.mk) { --s: inherit; width: 100%; height: 100%; font-size: calc(var(--s) * .55); }
</style>
