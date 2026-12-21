<!-- Which iceberg is open: desktop browsers or mobile ones. In the header on computers, under the thumb up to 1040px. -->
<script lang="ts">
  import { prefs, tr, type Mode } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";

  let { onmode }: { onmode: (m: Mode) => void } = $props();
  const modes = $derived([
    { id: "desktop" as Mode, icon: "desktop", label: tr("Компьютеры", "Computers") },
    { id: "mobile" as Mode, icon: "device-mobile", label: tr("Телефоны", "Phones") },
  ]);
</script>

<div class="ms" role="radiogroup" aria-label={tr("Какой айсберг показать", "Which iceberg to show")} class:mobile={prefs.mode === "mobile"}>
  <i class="thumb" aria-hidden="true"></i>
  {#each modes as m (m.id)}
    <button role="radio" aria-checked={prefs.mode === m.id} onclick={() => onmode(m.id)}><Icon name={m.icon} size="18px" class="mi" /><span>{m.label}</span></button>
  {/each}
</div>

<style>
  .ms { position: absolute; left: 50%; transform: translateX(-50%); width: max-content; display: grid; grid-template-columns: 1fr 1fr; height: 46px; padding: 4px; border-radius: 999px; background: var(--chip); }
  .thumb { position: absolute; top: 4px; bottom: 4px; left: 4px; width: calc(50% - 4px); border-radius: 999px; background: var(--ink); transition: transform .32s cubic-bezier(.2, .9, .25, 1); }
  .mobile .thumb { transform: translateX(100%); }
  button { position: relative; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0 18px; border: 0; border-radius: 999px; background: none; color: var(--muted);
    font: 650 13.5px/1 var(--font-b); white-space: nowrap; cursor: pointer; transition: color .2s; }
  button[aria-checked="true"] { color: var(--panel); }
  button:not([aria-checked="true"]):hover { color: var(--ink); }
  button:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  @media (max-width: 1040px) {
    /* The header's blur makes it the containing block, so this is measured from the header. */
    .ms { position: absolute; top: calc(100dvh - 62px - env(safe-area-inset-bottom)); height: 50px; background: color-mix(in srgb, var(--panel) 94%, transparent); box-shadow: 0 0 0 1px var(--line-soft), var(--shadow-l);
      backdrop-filter: blur(14px) saturate(1.3); }
    button { padding: 0 14px; gap: 7px; }
  }
  /* The meme look and the source link stand on both sides: the words stay, the pictures go. */
  @media (max-width: 520px) { button { padding: 0 9px; } button :global(.mi) { display: none; } }
  @media (max-width: 400px) { button { padding: 0 8px; font-size: 12.5px; } }
  @media (max-width: 340px) { button { padding: 0 6px; font-size: 11.5px; } }
  @media (prefers-reduced-motion: reduce) { .thumb { transition: none; } }
</style>
