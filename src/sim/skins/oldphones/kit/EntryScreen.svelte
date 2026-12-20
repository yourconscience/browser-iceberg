<!-- The text entry screen, themed with --e-* variables: --e-h (header), --e-h-ink, --e-bg, --e-ink, --e-sel, --e-sel-ink, --e-link. -->
<script lang="ts">
  import type { EntryCtl } from "./entry.svelte";
  import TextField from "./TextField.svelte";
  import { host } from "./pages";
  interface Props { entry: EntryCtl; mode?: boolean; hint?: string; prefix?: string }
  let { entry, mode = false, hint, prefix = "http://" }: Props = $props();
</script>

{#if entry.open && entry.tap}
  <div class="en">
    <div class="en-h"><span>{entry.title}</span>{#if mode}<em>{entry.tap.mode}</em>{/if}</div>
    <div class="en-f">{#if entry.url && prefix}<span>{prefix}</span>{/if}<TextField bind:value={entry.value} bind:el={entry.el} tap={entry.tap} label={entry.title} select={!entry.url} /></div>
    <div class="en-l" data-scroll>
      {#each entry.list as x, i (x.url)}<button type="button" tabindex="-1" class="en-s" class:sel={i === entry.sug} onclick={() => entry.enter(i)}><b>{host(x.url)}</b><small>{x.title}</small></button>{/each}
      {#if !entry.url}<p>{hint ?? entry.sim.t("Клавиша # меняет регистр и язык, * даёт знаки.", "The # key changes case, the * key gives symbols.")}</p>{/if}
    </div>
  </div>
{/if}

<style>
  .en { position: absolute; inset: 0; z-index: 15; display: flex; flex-direction: column; background: var(--e-bg, #fff); color: var(--e-ink, #000); }
  .en-h { flex: none; display: flex; justify-content: space-between; gap: 8px; padding: 4px 8px; background: var(--e-h, #234); color: var(--e-h-ink, #fff); white-space: nowrap; } .en-h span { overflow: hidden; text-overflow: ellipsis; } .en-h em { font-style: normal; opacity: .8; }
  .en-f { flex: none; display: flex; align-items: center; margin: 9px 8px 7px; padding: 4px 5px; border: var(--e-f, 1px solid #777); background: var(--e-f-bg, #fff); color: var(--e-f-ink, #000); box-shadow: inset 0 1px 2px rgba(0, 0, 0, .25); } .en-f span { opacity: .55; }
  .en-l { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; } .en-l p { margin: 10px 9px; opacity: .7; }
  .en-s { display: grid; width: 100%; padding: 3px 9px; border: 0; border-top: 1px solid var(--e-line, #e2e4e7); background: transparent; text-align: left; } .en-s b { font-weight: 400; color: var(--e-link, #0a3e9e); } .en-s small { font-size: inherit; opacity: .65; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .en-s.sel, .en-s.sel b { background: var(--e-sel, #dcebff); color: var(--e-sel-ink, #000); }
</style>
