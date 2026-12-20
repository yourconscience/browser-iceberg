<!-- Icons of the Gecko skins: Phosphor by name, plus a few glyphs Phosphor has no match for. -->
<script lang="ts" module>
  const S = 'fill="none" stroke="currentColor" stroke-width="16" stroke-linecap="round" stroke-linejoin="round"';
  export const GLYPHS: Record<string, string> = {
    // the private browsing mask
    mask: `<path fill-rule="evenodd" d="M20 104c0-26 36-44 108-44s108 18 108 44c0 54-30 92-72 92-26 0-30-26-36-26s-10 26-36 26c-42 0-72-38-72-92zm52 12c0 12 14 20 30 20s28-8 28-18-14-18-30-18-28 6-28 16zm84 2c0 10 12 18 28 18s30-8 30-20-12-16-28-16-30 8-30 18z"/>`,
    broom: `<path ${S} d="M206 30l-70 84"/><path ${S} d="M108 104l60 50-30 66c-34-8-70-30-96-60z"/><path ${S} d="M78 172l34-22M98 200l30-28"/>`,
    onion: `<path ${S} d="M128 30c-6 22-20 36-40 54-28 26-42 50-42 78 0 40 36 68 82 68s82-28 82-68c0-28-14-52-42-78-20-18-34-32-40-54z"/><path ${S} d="M128 92c-26 22-40 42-40 70 0 26 18 42 40 42s40-16 40-42c0-28-14-48-40-70z"/><path ${S} d="M128 150v26"/>`,
    "lv-4": `<path ${S} d="M128 24l84 30v58c0 56-36 96-84 120-48-24-84-64-84-120V54z"/>`,
    "lv-2": `<path ${S} d="M128 24l84 30v58c0 56-36 96-84 120-48-24-84-64-84-120V54z"/><path d="M128 40v174c-38-22-68-56-68-102V64z"/>`,
    "lv-1": `<path d="M128 18l92 32v62c0 62-40 104-92 130-52-26-92-68-92-130V50z"/>`,
    // a tab group: two stacked tabs
    "tab-group": `<path ${S} d="M40 96h176v104H40zM64 96V60h64v36"/><path ${S} d="M152 96V72h40v24"/>`,
    // Firefox View: a window with a tab
    "ff-view": `<rect ${S} x="32" y="56" width="192" height="148" rx="20"/><path ${S} d="M32 100h192M80 56v44"/>`,
    // the split view symbol
    split: `<rect ${S} x="28" y="48" width="200" height="160" rx="18"/><path ${S} d="M128 48v160"/>`,
    // Adblock's stop hand
    hand: `<path ${S} d="M88 132V68a14 14 0 0 1 28 0v52V48a14 14 0 0 1 28 0v72V64a14 14 0 0 1 28 0v64-32a14 14 0 0 1 28 0v56c0 40-28 72-68 72-32 0-48-14-64-40l-28-46c-6-12 8-24 20-14z"/>`,
    // Zen's compact mode symbol
    compact: `<rect ${S} x="28" y="48" width="200" height="160" rx="18"/><path ${S} d="M60 80v96"/>`,
  };
</script>

<script lang="ts">
  import { P } from "$lib/icons.js";
  let { n, size = "16px", class: cls = "" }: { n: string; size?: string; class?: string } = $props();
  const body = $derived(GLYPHS[n] ?? (P as Record<string, string>)[n] ?? "");
</script>

<svg class="gi {cls}" viewBox="0 0 256 256" width={size} height={size} fill="currentColor" aria-hidden="true">{@html body}</svg>

<style>
  .gi { flex: none; display: inline-block; vertical-align: middle; }
</style>
