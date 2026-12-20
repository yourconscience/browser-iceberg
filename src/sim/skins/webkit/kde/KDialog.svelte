<!-- sim.dialog as a KDE 3.5 message box: icon, text, buttons with icons. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import KWin from "./KWin.svelte";
  import KIcon from "./KIcon.svelte";
  let { sim, compact = false, w, h }: { sim: Sim; compact?: boolean; w: number; h: number } = $props();
  const d = $derived(sim.dialog);
  let input = $state<HTMLInputElement>();
  let ok = $state<HTMLButtonElement>();
  let rect = $state({ x: 0, y: 0, w: 420, h: 170 });
  const rows = $derived((d?.text ?? "").split("\n").reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 46)), 0));
  $effect(() => { if (d) { const hh = Math.min(h - 60, 96 + rows * 16 + (d.input ? 48 : 12)); rect = { x: (w - 420) / 2, y: Math.max(20, (h - hh) / 2 - 30), w: 420, h: hh }; } });
  $effect(() => { if (d) { (input ?? ok)?.focus(); input?.select(); } });
  function key(e: KeyboardEvent) {
    if (!d) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sim.closeDialog(); }
    if (e.key === "Enter" && d.input) { e.preventDefault(); e.stopPropagation(); sim.closeDialog(d.buttons?.find((x) => x.primary)); }
  }
</script>

{#if d}
  <div class="kd" role="presentation" onkeydown={key}>
    <KWin {sim} title={d.title ?? "KDE"} icon="info" {rect} z={2} {compact} dialog resizable={false} onclose={() => sim.closeDialog()}>
      <div class="kd-b">
        {#if !d.input}<KIcon name={d.icon === "error" ? "stop" : d.icon === "warn" ? "exit" : "info"} size={40} />{/if}
        <div class="kd-c">
          {#if d.text}<p>{d.text}</p>{/if}
          {#if d.input}<label>{d.input.label}<input class="kin" bind:this={input} bind:value={d.input.value} spellcheck="false" autocomplete="off" /></label>{/if}
        </div>
      </div>
      <div class="kd-f">
        {#each d.buttons ?? [{ label: "OK", primary: true }] as b, i (i)}
          {#if b.primary}<button class="kbtn" bind:this={ok} onclick={() => sim.closeDialog(b)}><i class="yes">✓</i>{b.label}</button>
          {:else}<button class="kbtn" onclick={() => sim.closeDialog(b)}><i class="no">✕</i>{b.label}</button>{/if}
        {/each}
      </div>
    </KWin>
  </div>
{/if}

<style>
  .kd { position: absolute; inset: 0; z-index: 3000; background: rgba(20, 30, 45, .18); }
  .kd-b { flex: 1; min-height: 0; overflow: auto; display: flex; gap: 14px; padding: 14px 14px 8px; align-items: flex-start; }
  .kd-c { flex: 1; min-width: 0; }
  .kd-c p { margin: 4px 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .kd-c label { display: grid; gap: 6px; }
  .kd-f { display: flex; justify-content: flex-end; gap: 8px; padding: 8px 12px 10px; flex-wrap: wrap; }
  .yes { color: #2c8a2a; font-style: normal; font-weight: 700; } .no { color: #b5281a; font-style: normal; }
</style>
