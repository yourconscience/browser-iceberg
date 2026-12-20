<!-- sim.dialog (alert, confirm, prompt) as an iOS 26 alert: glass, left-aligned, capsule buttons. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  let { sim }: { sim: Sim } = $props();
  const d = $derived(sim.dialog);
  let input = $state<HTMLInputElement>();
  $effect(() => { if (d?.input) { input?.focus(); input?.select(); } });
  // The main button comes last, on the right.
  const btns = $derived([...(d?.buttons ?? [{ label: "OK", primary: true }])].sort((a, b) => +!!a.primary - +!!b.primary));
</script>

{#if d}
  <div class="sc" role="presentation">
    <div role="alertdialog" aria-modal="true" aria-label={d.title ?? d.text}><form class="al i26-glass" onsubmit={(e) => { e.preventDefault(); sim.closeDialog(btns.find((x) => x.primary)); }}>
      {#if d.title}<b>{d.title}</b>{/if}
      {#if d.text}<p>{d.text}</p>{/if}
      {#if d.input}<input bind:this={input} bind:value={d.input.value} aria-label={d.input.label} placeholder={d.input.label} autocomplete="off" spellcheck="false" />{/if}
      <div class="bt" class:col={btns.length > 2 || btns.some((x) => x.label.length > 16)}>
        {#each btns as b, i (i)}<button type={b.primary ? "submit" : "button"} class:main={b.primary} onclick={(e) => { if (!b.primary) { e.preventDefault(); sim.closeDialog(b); } }}>{b.label}</button>{/each}
      </div>
    </form></div>
  </div>
{/if}

<style>
  .sc { position: absolute; inset: 0 0 var(--kb, 0px); z-index: 90; display: grid; place-items: center; background: rgba(0, 0, 0, .22); animation: f .18s; }
  @keyframes f { from { opacity: 0; } }
  .al { width: min(300px, 84%); padding: 22px 16px 16px; border-radius: 34px; background: var(--g-solid); display: grid; gap: 8px; animation: p .28s cubic-bezier(.2, 1.2, .4, 1); }
  @keyframes p { from { transform: scale(1.12); opacity: 0; } }
  b { padding: 0 8px; font-weight: 600; font-size: 17px; }
  p { margin: 0; padding: 0 8px; white-space: pre-wrap; font-size: 15px; color: var(--c-ink); opacity: .85; overflow-wrap: anywhere; }
  input { height: 44px; margin-top: 6px; padding: 0 16px; border: 0; border-radius: 99px; background: var(--c-fill); color: inherit; font-size: 16px !important; min-width: 0; }
  .bt { display: flex; gap: 8px; margin-top: 10px; }
  .bt.col { flex-direction: column-reverse; }
  .bt button { flex: 1; min-height: 46px; padding: 8px 10px; border: 0; border-radius: 99px; background: var(--c-fill); font-weight: 500; }
  .bt button.main { background: var(--c-blue); color: #fff; font-weight: 600; }
</style>
