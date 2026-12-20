<!--
  sim.dialog (alert, confirm, prompt) as a message box of the skin's OS: a NeXT alert panel, a Motif
  message dialog, or a Windows 95 / XP / 7 message box with its own icons.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import type { OsKind } from "../os.svelte";
  import { W95, XP, W7 } from "../glyphs";
  import "../retro.css";

  interface Props { sim: Sim; os: OsKind; title?: string }
  let { sim, os, title }: Props = $props();
  let input = $state<HTMLInputElement>();
  let ok = $state<HTMLButtonElement>();
  const d = $derived(sim.dialog);
  const btn = $derived({ next: "nx-btn", motif: "mo-btn", w95: "w95-btn", xp: "xp-btn", w7: "w7-btn" }[os]);
  const field = $derived({ next: "nx-field", motif: "mo-field", w95: "w95-field", xp: "xp-field", w7: "w7-field" }[os]);

  $effect(() => { if (d) queueMicrotask(() => (input ?? ok)?.focus()); });
  function onkeydown(e: KeyboardEvent) {
    if (!d) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopPropagation(); sim.closeDialog(); }
    if (e.key === "Enter" && d.input) { e.preventDefault(); sim.closeDialog(d.buttons?.find((b) => b.primary)); }
  }

  // Message box icons, drawn per OS.
  const ICONS: Record<OsKind, Record<string, string>> = {
    w95: {
      info: `<svg viewBox="0 0 32 32"><path d="M16 2C8 2 3 7 3 13c0 5 3 8 7 10l-1 7 7-6c8 0 13-5 13-11S24 2 16 2z" fill="#fff" stroke="#000"/><rect x="14" y="11" width="4" height="10" fill="#00f"/><rect x="14" y="6" width="4" height="3" fill="#00f"/></svg>`,
      question: `<svg viewBox="0 0 32 32"><path d="M16 2C8 2 3 7 3 13c0 5 3 8 7 10l-1 7 7-6c8 0 13-5 13-11S24 2 16 2z" fill="#fff" stroke="#000"/><text x="16" y="20" font-family="Times New Roman,serif" font-weight="700" font-size="16" text-anchor="middle" fill="#00f">?</text></svg>`,
      warn: `<svg viewBox="0 0 32 32"><path d="M16 2L31 29H1z" fill="#ff0" stroke="#000"/><rect x="14.5" y="10" width="3" height="11"/><rect x="14.5" y="23" width="3" height="3"/></svg>`,
      error: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#f00" stroke="#800000"/><path d="M10 10l12 12M22 10L10 22" stroke="#fff" stroke-width="3.5"/></svg>`,
    },
    xp: {
      info: `<svg viewBox="0 0 32 32"><defs><radialGradient id="xi" cx=".35" cy=".3"><stop offset="0" stop-color="#d9ecff"/><stop offset=".6" stop-color="#3b84e3"/><stop offset="1" stop-color="#1748a8"/></radialGradient></defs><circle cx="16" cy="16" r="14" fill="url(#xi)"/><rect x="14" y="13" width="4" height="10" rx="1" fill="#fff"/><circle cx="16" cy="9" r="2.2" fill="#fff"/></svg>`,
      question: `<svg viewBox="0 0 32 32"><defs><radialGradient id="xq" cx=".35" cy=".3"><stop offset="0" stop-color="#d9ecff"/><stop offset=".6" stop-color="#3b84e3"/><stop offset="1" stop-color="#1748a8"/></radialGradient></defs><circle cx="16" cy="16" r="14" fill="url(#xq)"/><text x="16" y="22" font-family="Tahoma,sans-serif" font-weight="700" font-size="17" text-anchor="middle" fill="#fff">?</text></svg>`,
      warn: `<svg viewBox="0 0 32 32"><path d="M16 3L30 28H2z" fill="#ffd42a" stroke="#b07800" stroke-linejoin="round"/><rect x="14.5" y="11" width="3" height="9" rx="1"/><circle cx="16" cy="23.5" r="1.8"/></svg>`,
      error: `<svg viewBox="0 0 32 32"><defs><radialGradient id="xe" cx=".35" cy=".3"><stop offset="0" stop-color="#ffb3a1"/><stop offset=".6" stop-color="#e53b17"/><stop offset="1" stop-color="#a11900"/></radialGradient></defs><circle cx="16" cy="16" r="14" fill="url(#xe)"/><path d="M11 11l10 10M21 11L11 21" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>`,
    },
    w7: {
      info: `<svg viewBox="0 0 32 32"><defs><linearGradient id="wi" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc1ff"/><stop offset="1" stop-color="#1c5fbf"/></linearGradient></defs><circle cx="16" cy="16" r="14" fill="url(#wi)" stroke="#164f9c"/><rect x="14" y="13" width="4" height="10" rx="1" fill="#fff"/><circle cx="16" cy="9" r="2.2" fill="#fff"/></svg>`,
      question: `<svg viewBox="0 0 32 32"><defs><linearGradient id="wq" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc1ff"/><stop offset="1" stop-color="#1c5fbf"/></linearGradient></defs><circle cx="16" cy="16" r="14" fill="url(#wq)" stroke="#164f9c"/><text x="16" y="22" font-family="Segoe UI,sans-serif" font-weight="700" font-size="17" text-anchor="middle" fill="#fff">?</text></svg>`,
      warn: `<svg viewBox="0 0 32 32"><path d="M16 3L30 28H2z" fill="#ffcf33" stroke="#a87000" stroke-linejoin="round"/><rect x="14.5" y="11" width="3" height="9" rx="1"/><circle cx="16" cy="23.5" r="1.8"/></svg>`,
      error: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="14" fill="#d7341a" stroke="#8c1806"/><path d="M11 11l10 10M21 11L11 21" stroke="#fff" stroke-width="3.2" stroke-linecap="round"/></svg>`,
    },
    next: {},
    motif: {
      info: `<svg viewBox="0 0 32 32"><text x="16" y="27" font-family="Times New Roman,serif" font-weight="700" font-style="italic" font-size="30" text-anchor="middle">i</text></svg>`,
      question: `<svg viewBox="0 0 32 32"><text x="16" y="27" font-family="Times New Roman,serif" font-weight="700" font-size="28" text-anchor="middle">?</text></svg>`,
      warn: `<svg viewBox="0 0 32 32"><text x="16" y="27" font-family="Times New Roman,serif" font-weight="700" font-size="30" text-anchor="middle">!</text></svg>`,
      error: `<svg viewBox="0 0 32 32"><circle cx="16" cy="16" r="12" fill="none" stroke="#000" stroke-width="3"/><path d="M8 24L24 8" stroke="#000" stroke-width="3"/></svg>`,
    },
  };
  const heading = $derived(d?.title ?? title ?? sim.b.sim.ver);
</script>

{#if d}
  <!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
  <div class="rd-scrim" role="presentation" {onkeydown}>
    <div class="rd rd-{os}" role="alertdialog" aria-modal="true" aria-label={heading}>
      {#if os === "w95"}
        <div class="w95-title w95"><span class="t">{heading}</span><button class="w95-cap x" aria-label="Close" onclick={() => sim.closeDialog()}>{@html W95.close}</button></div>
      {:else if os === "xp"}
        <div class="xp-title"><span class="t">{heading}</span><button class="xp-cap x" aria-label="Close" onclick={() => sim.closeDialog()}>{@html XP.close}</button></div>
      {:else if os === "w7"}
        <div class="w7-title"><span class="t">{heading}</span><div class="w7-caps"><button class="w7-cap x" aria-label="Close" onclick={() => sim.closeDialog()}>{@html W7.close}</button></div></div>
      {:else if os === "motif"}
        <div class="mo-t">{heading}</div>
      {:else}
        <div class="nx-t">{heading}</div>
      {/if}
      <div class="rd-in">
        <div class="rd-b">
          {#if os === "next"}
            <span class="nx-ic" aria-hidden="true"><svg viewBox="0 0 48 48"><rect x="4" y="8" width="40" height="30" fill="#aaa" stroke="#000"/><rect x="8" y="12" width="32" height="20" fill="#555"/><rect x="16" y="38" width="16" height="4" fill="#555" stroke="#000"/><text x="24" y="27" font-family="Helvetica,Arial" font-weight="700" font-size="11" text-anchor="middle" fill="#fff">!</text></svg></span>
          {:else if d.icon && !d.input}
            <span class="rd-ic" aria-hidden="true">{@html ICONS[os][d.icon] ?? ""}</span>
          {/if}
          <div class="rd-c">
            {#if os === "next" && d.title}<p class="nx-h">{d.title}</p>{/if}
            {#if d.text}<p class="rd-text">{d.text}</p>{/if}
            {#if d.input}
              <label class="rd-l"><span>{d.input.label}</span><input class={field} bind:this={input} bind:value={d.input.value} spellcheck="false" autocomplete="off" /></label>
            {/if}
          </div>
        </div>
        <div class="rd-f">
          {#each d.buttons ?? [{ label: "OK", primary: true }] as b, i (i)}
            {#if b.primary}
              <button bind:this={ok} class="{btn} def" onclick={() => sim.closeDialog(b)}>{b.label}</button>
            {:else}
              <button class={btn} onclick={() => sim.closeDialog(b)}>{b.label}</button>
            {/if}
          {/each}
        </div>
      </div>
    </div>
  </div>
{/if}

<style>
  .rd-scrim { position: absolute; inset: 0; z-index: 900; display: grid; place-items: center; background: transparent; }
  .rd { width: min(420px, 94%); display: flex; flex-direction: column; }
  .rd-in { display: flex; flex-direction: column; }
  .rd-b { display: flex; gap: 14px; align-items: flex-start; padding: 16px 16px 12px; }
  .rd-ic { width: 32px; height: 32px; flex: none; }
  .rd-ic :global(svg) { width: 100%; height: 100%; }
  .rd-c { flex: 1; min-width: 0; }
  .rd-text { margin: 4px 0 0; white-space: pre-wrap; }
  .rd-l { display: grid; gap: 6px; }
  .rd-l input { width: 100%; box-sizing: border-box; }
  .rd-f { display: flex; justify-content: center; gap: 8px; padding: 0 16px 12px; flex-wrap: wrap; }
  /* Windows 95 */
  .rd-w95 { background: #c0c0c0; padding: 3px; box-shadow: inset -1px -1px #000, inset 1px 1px #dfdfdf, inset -2px -2px #808080, inset 2px 2px #fff; font: 11px/1.3 "MS Sans Serif", Tahoma, sans-serif; }
  /* XP */
  .rd-xp { background: #ece9d8; border: 1px solid #0831d9; border-top: 0; border-radius: 8px 8px 0 0; box-shadow: inset 0 0 0 3px #166aee, 3px 5px 18px rgba(0, 0, 0, .4); padding: 0 3px 3px; font: 11px/1.35 Tahoma, Verdana, sans-serif; }
  .rd-xp .xp-title { margin: 0 -3px; }
  .rd-xp .rd-f { justify-content: center; }
  /* Windows 7 */
  .rd-w7 { background: linear-gradient(rgba(255, 255, 255, .5), rgba(255, 255, 255, .15) 40%), rgba(110, 160, 215, .7); border: 1px solid rgba(0, 0, 0, .6); border-radius: 7px 7px 4px 4px; box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .5), 0 8px 30px rgba(0, 0, 0, .5);
    padding: 0 7px 7px; font: 12px/1.4 "Segoe UI", system-ui, sans-serif; backdrop-filter: blur(8px); }
  .rd-w7 .rd-in { background: #fff; border: 1px solid rgba(0, 0, 0, .45); }
  .rd-w7 .rd-b { padding: 18px 18px 18px; }
  .rd-w7 .rd-f { justify-content: flex-end; background: #f0f0f0; border-top: 1px solid #dfdfdf; padding: 10px 12px; }
  .rd-w7 .w7-title { padding-left: 4px; }
  /* Motif */
  .rd-motif { background: #c2c2c2; padding: 5px; box-shadow: inset 2px 2px #f0f0f0, inset -2px -2px #5d5d5d, 0 0 0 5px var(--cde-frame, #ae6d70), 3px 3px 0 5px rgba(0, 0, 0, .3); font: 700 12px/1.35 Helvetica, Arial, sans-serif; }
  .mo-t { text-align: center; padding: 3px; color: #fff; background: var(--cde-frame, #ae6d70); margin: -5px -5px 6px; box-shadow: inset 1px 1px rgba(255, 255, 255, .5), inset -1px -1px rgba(0, 0, 0, .4); }
  .rd-motif .rd-f { border-top: 2px groove #f0f0f0; padding-top: 10px; justify-content: space-around; }
  .rd-motif .rd-text { font-weight: 400; font-size: 13px; }
  /* NeXT alert panel */
  .rd-next { background: #aaa; border: 1px solid #000; box-shadow: inset 1px 1px #fff, inset -1px -1px #555, 3px 3px 0 rgba(0, 0, 0, .35); font: 13px/1.35 Helvetica, Arial, sans-serif; }
  .nx-t { height: 22px; line-height: 22px; background: #000; color: #fff; font-weight: 700; text-align: center; padding: 0 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .nx-ic { width: 48px; height: 48px; flex: none; }
  .nx-ic svg { width: 100%; height: 100%; }
  .nx-h { margin: 0 0 4px; font: 700 18px/1.2 Helvetica, Arial, sans-serif; }
  .rd-next .rd-f { justify-content: flex-end; }
</style>
