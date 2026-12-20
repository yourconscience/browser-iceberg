<!--
  Renders sim.dialog (alert, confirm, prompt) inside a skin's window. Skins pick a variant or
  restyle it with CSS variables; a skin may also render sim.dialog with its own component.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";

  interface Props { sim: Sim; variant?: "classic" | "modern" | "mac" | "next" | "motif"; title?: string }
  let { sim, variant = "modern", title }: Props = $props();
  let input = $state<HTMLInputElement>();
  let ok = $state<HTMLButtonElement>();
  const d = $derived(sim.dialog);
  const icons = { info: "info", warn: "warning", error: "x-circle", question: "question" } as const;

  $effect(() => { if (d) (input ?? ok)?.focus(); });
  function onkeydown(e: KeyboardEvent) {
    if (!d) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sim.closeDialog(); }
    if (e.key === "Enter" && d.input) { e.preventDefault(); sim.closeDialog(d.buttons?.find((b) => b.primary)); }
  }
</script>

{#if d}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="dlg-scrim" role="presentation" onkeydown={onkeydown}>
    <div class="dlg dlg-{variant}" role="alertdialog" aria-modal="true" aria-label={d.title ?? title ?? sim.b.sim.ver}>
      <div class="dlg-t">{d.title ?? title ?? sim.b.sim.ver}</div>
      <div class="dlg-b">
        {#if d.icon && !d.input}<span class="dlg-ic dlg-ic-{d.icon}"><Icon name={icons[d.icon]} /></span>{/if}
        <div class="dlg-c">
          {#if d.text}<p>{d.text}</p>{/if}
          {#if d.input}
            <label>{d.input.label} <input bind:this={input} bind:value={d.input.value} spellcheck="false" autocomplete="off" /></label>
          {/if}
        </div>
      </div>
      <div class="dlg-f">
        {#each d.buttons ?? [{ label: "OK", primary: true }] as b, i (i)}
          {#if b.primary}
            <button bind:this={ok} class="primary" onclick={() => sim.closeDialog(b)}>{b.label}</button>
          {:else}
            <button onclick={() => sim.closeDialog(b)}>{b.label}</button>
          {/if}
        {/each}
      </div>
    </div>
  </div>
{/if}

<style>
  .dlg-scrim { position: absolute; inset: 0; z-index: 50; display: grid; place-items: center; background: var(--dlg-scrim, transparent); }
  .dlg { width: min(400px, 92%); color: var(--dlg-ink, #000); background: var(--dlg-bg, #fff); font: var(--dlg-font, 14px/1.45 system-ui, sans-serif); }
  .dlg-t { padding: var(--dlg-t-pad, 12px 16px 0); font-weight: 700; background: var(--dlg-t-bg, transparent); color: var(--dlg-t-ink, inherit); }
  .dlg-b { display: flex; gap: 12px; padding: 14px 16px; align-items: flex-start; }
  .dlg-ic { flex: none; width: 30px; height: 30px; color: var(--dlg-ic, #1e5bd8); }
  .dlg-ic :global(svg) { width: 100%; height: 100%; }
  .dlg-ic-error { color: #c62828; } .dlg-ic-warn { color: #d99a00; }
  .dlg-c { flex: 1; min-width: 0; }
  .dlg-c p { margin: 0; white-space: pre-wrap; }
  .dlg-c label { display: grid; gap: 6px; }
  .dlg-c input { font: inherit; padding: 5px 6px; border: 1px solid #8a8a8a; min-width: 0; }
  .dlg-f { display: flex; justify-content: flex-end; gap: 8px; padding: 0 16px 14px; }
  .dlg-f button { min-width: 84px; min-height: 30px; font: inherit; cursor: pointer; }
  /* modern */
  .dlg-modern { border-radius: 14px; box-shadow: 0 24px 60px -18px rgba(0, 0, 0, .45), 0 0 0 1px rgba(0, 0, 0, .08); overflow: hidden; }
  .dlg-modern .dlg-f button { border: 0; border-radius: 999px; padding: 0 16px; background: #e8eaed; color: #1f1f1f; }
  .dlg-modern .dlg-f button.primary { background: var(--dlg-accent, #0b57d0); color: #fff; }
  /* classic Windows */
  .dlg-classic { background: #c0c0c0; border: 2px outset #fff; box-shadow: 2px 2px 0 rgba(0, 0, 0, .4); font: 12px/1.35 "MS Sans Serif", Tahoma, sans-serif; }
  .dlg-classic .dlg-t { padding: 3px 6px; background: var(--dlg-t-bg, linear-gradient(90deg, #000080, #1084d0)); color: #fff; }
  .dlg-classic .dlg-f { justify-content: center; }
  .dlg-classic .dlg-f button { background: #c0c0c0; border: 2px outset #fff; min-height: 24px; }
  .dlg-classic .dlg-f button.primary { outline: 1px solid #000; }
  .dlg-classic input { border: 2px inset #fff; }
  /* Mac OS 7-9 */
  .dlg-mac { border: 1px solid #000; box-shadow: 2px 2px 0 #000; font: 12px/1.35 "Chicago", Geneva, sans-serif; }
  .dlg-mac .dlg-t { display: none; }
  .dlg-mac .dlg-f button { background: #fff; border: 1px solid #000; border-radius: 8px; }
  .dlg-mac .dlg-f button.primary { box-shadow: 0 0 0 3px #fff, 0 0 0 4px #000; }
  /* NeXTSTEP */
  .dlg-next { background: #aaa; border: 1px solid #000; box-shadow: 1px 1px 0 #fff inset, -1px -1px 0 #555 inset; font: 13px/1.35 Helvetica, Arial, sans-serif; }
  .dlg-next .dlg-t { background: #000; color: #fff; padding: 2px 8px; text-align: center; }
  .dlg-next .dlg-f button { background: #aaa; border: 1px solid #000; box-shadow: 1px 1px 0 #fff inset, -1px -1px 0 #555 inset; }
  /* Motif / X11 */
  .dlg-motif { background: #a9b5c0; border: 2px outset #d8e0e8; font: 12px/1.35 Helvetica, Arial, sans-serif; }
  .dlg-motif .dlg-t { background: #7a8a99; color: #fff; padding: 3px 8px; }
  .dlg-motif .dlg-f button { background: #a9b5c0; border: 2px outset #d8e0e8; }
</style>
