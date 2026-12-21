<!-- The favicon of a page of the .ice web: each site has its own small glyph on its own colour. -->
<script lang="ts" module>
  const SITES: [RegExp, string, string][] = [
    [/^home\.ice/, "#1d6f9f", "house-simple"],
    [/^wiki\.ice\/tree/, "#2f8f5b", "tree-structure"],
    [/^wiki\.ice/, "#4b5563", "book-open-text"],
    [/^news\.ice/, "#1f1f1f", "newspaper"],
    [/^test\.ice/, "#c2410c", "check-square"],
    [/^penguin\.ice/, "#1e1ea8", "smiley"],
    [/^w3\.ice/, "#6b7280", "globe-simple"],
    [/^market\.ice/, "#b45309", "storefront"],
    [/^search\.ice/, "#0e7490", "magnifying-glass"],
    [/^about:/, "#8a8a8a", "info"],
    [/^view-source:/, "#374151", "code"],
  ];
  export function siteOf(url: string): { bg: string; ic: string } {
    for (const [re, bg, ic] of SITES) if (re.test(url)) return { bg, ic };
    return { bg: "#9ca3af", ic: "globe" };
  }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  let { url, size = 16, busy = false, fallback = "globe" }: { url: string; size?: number; busy?: boolean; fallback?: string } = $props();
  const s = $derived(url && url !== "newtab" ? siteOf(url) : null);
</script>

{#if busy}
  <span class="fi spin" style:width="{size}px" style:height="{size}px" aria-hidden="true"></span>
{:else if s}
  <span class="fi" style:width="{size}px" style:height="{size}px" style:background={s.bg} aria-hidden="true"><Icon name={s.ic} size="{Math.round(size * 0.68)}px" /></span>
{:else}
  <span class="fi blank" style:width="{size}px" style:height="{size}px" aria-hidden="true"><Icon name={fallback} size="{Math.round(size * 0.8)}px" /></span>
{/if}

<style>
  .fi { flex: none; display: inline-grid; place-items: center; border-radius: 26%; color: #fff; }
  .fi.blank { color: currentColor; opacity: .7; }
  .fi.spin { border-radius: 50%; border: 2px solid currentColor; border-right-color: transparent; opacity: .55; animation: fi-spin .7s linear infinite; }
  @keyframes fi-spin { to { transform: rotate(1turn); } }
  @media (prefers-reduced-motion: reduce) { .fi.spin { animation: none; } }
</style>
