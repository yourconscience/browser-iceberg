<!--
  sim.dialog on an old phone: a note or a question over the page with its own soft key row.
  The skin passes keys to key() while sim.dialog is open. Colours through --d-* variables.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import TextField from "./TextField.svelte";
  import { MultiTap } from "./multitap.svelte";
  import Icon from "$lib/Icon.svelte";
  interface Props { sim: Sim; class?: string; soft?: boolean; native?: boolean;
    /** Rewrites the field while typing, e.g. spaces into dots in addresses. */
    fix?: (s: string) => string }
  let { sim, class: cls = "", soft = true, native = false, fix }: Props = $props();
  const d = $derived(sim.dialog);
  let el = $state<HTMLInputElement>();
  let tap = $state<MultiTap>();
  let focus = $state(0);
  $effect(() => { if (d) { focus = 0; tap = d.input ? new MultiTap(sim.lang === "ru", /\.ice|http/.test(d.input.value)) : undefined; } });
  $effect(() => { if (!fix || !d?.input) return; const v = fix(d.input.value); if (v !== d.input.value) d.input.value = v; });
  const btns = $derived(d?.buttons?.length ? d.buttons : [{ label: "OK", primary: true }]);
  const ok = $derived(btns.find((x) => x.primary) ?? btns[0]);
  const no = $derived(btns.find((x) => x !== ok));
  const ic = { info: "info", warn: "warning", error: "x-circle", question: "question" } as const;

  export function key(k: string, typing = false): boolean {
    if (!d) return false;
    if (k === "Enter" || k === "SoftLeft") { sim.closeDialog(!soft && !d.input ? btns[focus] ?? ok : ok); return true; }
    if (k === "SoftRight" || k === "Escape") { sim.closeDialog(no); return true; }
    if (typing) return false;
    if (d.input && el && tap && !native && tap.key(el, k)) return true;
    if (k === "GoBack" || k === "Backspace") { sim.closeDialog(no); return true; }
    if (/^Arrow/.test(k) && btns.length > 1) focus = (focus + (k === "ArrowLeft" || k === "ArrowUp" ? btns.length - 1 : 1)) % btns.length;
    return true;
  }
</script>

{#if d}
  <div class="pd {cls}" role="alertdialog" aria-modal="true" aria-label={d.title ?? sim.b.sim.ver}>
    <div class="pd-b">
      {#if d.title}<div class="pd-t">{d.title}</div>{/if}
      <div class="pd-c">
        {#if d.icon && !d.input}<span class="pd-i {d.icon}"><Icon name={ic[d.icon]} size="100%" /></span>{/if}
        <div class="pd-x">
          {#if d.text}<p>{d.text}</p>{/if}
          {#if d.input}
            <div class="pd-l"><span>{d.input.label}</span>{#if !native && tap}<em>{tap.mode}</em>{/if}</div>
            <div class="pd-f"><TextField bind:value={d.input.value} bind:el {tap} label={d.input.label} select /></div>
          {/if}
        </div>
      </div>
      {#if !soft}
        <div class="pd-bs">{#each btns as x, i (i)}<button type="button" class="pd-btn" class:on={i === focus && !d.input} class:pri={x === ok} onclick={() => sim.closeDialog(x)}>{x.label}</button>{/each}</div>
      {/if}
    </div>
    {#if soft}
      <div class="pd-s"><button type="button" tabindex="-1" onclick={() => sim.closeDialog(ok)}>{ok.label}</button>{#if no}<button type="button" tabindex="-1" onclick={() => sim.closeDialog(no)}>{no.label}</button>{/if}</div>
    {/if}
  </div>
{/if}

<style>
  .pd { position: absolute; inset: 0; z-index: 40; display: flex; flex-direction: column; justify-content: flex-end; background: var(--d-scrim, rgba(0, 0, 0, .35)); font: var(--d-font, inherit); }
  .pd-b { margin: var(--d-m, auto 8px); background: var(--d-bg, #fff); color: var(--d-ink, #000); border: var(--d-border, 1px solid #000); border-radius: var(--d-r, 0); box-shadow: var(--d-sh, none); max-height: 80%; overflow: auto; }
  .pd-t { padding: 3px 7px; font-weight: 700; background: var(--d-t-bg, transparent); color: var(--d-t-ink, inherit); border-bottom: var(--d-t-line, 1px solid rgba(0, 0, 0, .2)); border-radius: var(--d-r, 0) var(--d-r, 0) 0 0; }
  .pd-c { display: flex; gap: 7px; padding: 7px; }
  .pd-x { flex: 1; min-width: 0; }
  .pd-x p { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
  .pd-i { flex: none; width: 22px; height: 22px; color: var(--d-ic, #1c62c8); }
  .pd-i.error { color: #c62828; } .pd-i.warn { color: #d08a00; }
  .pd-l { display: flex; justify-content: space-between; gap: 8px; margin-bottom: 3px; }
  .pd-l em { font-style: normal; opacity: .65; }
  .pd-f { border: var(--d-f-border, 1px solid #777); background: var(--d-f-bg, #fff); color: var(--d-f-ink, #000); padding: 3px 4px; }
  .pd-s { flex: none; display: flex; justify-content: space-between; min-height: var(--d-s-h, 20px); background: var(--d-s-bg, #222); color: var(--d-s-ink, #fff); }
  .pd-s button { border: 0; background: transparent; padding: 0 7px; min-width: 40%; text-align: left; }
  .pd-s button + button { text-align: right; }
  .pd-bs { display: flex; gap: 6px; justify-content: center; padding: 0 7px 7px; }
  .pd-btn { border: var(--d-b-border, 1px solid #777); background: var(--d-b-bg, #e8e8e8); color: var(--d-b-ink, inherit); border-radius: var(--d-b-r, 0); min-height: var(--d-b-h, 22px); min-width: 62px; padding: 0 10px; }
  .pd-btn.on { background: var(--d-b-on, var(--d-b-bg, #cfe0ff)); color: var(--d-b-on-ink, inherit); }
</style>
