<!-- Settings of a chat browser, described by data: sections of switches, choices and buttons. -->
<script lang="ts" module>
  export type SetItem =
    | { k: "toggle"; label: string; text?: string; on: boolean; set: (v: boolean) => void }
    | { k: "pick"; label: string; text?: string; value: string; opts: [string, string][]; set: (v: string) => void }
    | { k: "swatch"; label: string; text?: string; value: string; opts: [string, string, string][]; set: (v: string) => void }
    | { k: "btn"; label: string; text?: string; btn: string; act: () => void; danger?: boolean; disabled?: boolean }
    | { k: "list"; label: string; text?: string; rows: { t: string; s?: string; act?: () => void; btn?: string }[]; none: string };
  export interface SetSection { id: string; icon: string; title: string; items: SetItem[] }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  let { title, sections }: { title: string; sections: SetSection[] } = $props();
  // svelte-ignore state_referenced_locally
  let at = $state(sections[0].id);
  const cur = $derived(sections.find((s) => s.id === at) ?? sections[0]);
</script>

<div class="st">
  <nav><h1>{title}</h1>{#each sections as s (s.id)}<button class:on={s.id === cur.id} onclick={() => (at = s.id)}><Icon name={s.icon} size="17px" /><span>{s.title}</span></button>{/each}</nav>
  <section>
    <h2>{cur.title}</h2>
    {#each cur.items as it, i (cur.id + i)}
      <div class="it" class:col={it.k === "list" || it.k === "swatch"}>
        <div class="tx"><b>{it.label}</b>{#if it.text}<small>{it.text}</small>{/if}</div>
        {#if it.k === "toggle"}<button class="sw" role="switch" aria-checked={it.on} aria-label={it.label} onclick={() => it.set(!it.on)}><i></i></button>
        {:else if it.k === "pick"}<div class="seg" role="radiogroup" aria-label={it.label}>{#each it.opts as [v, l] (v)}<button role="radio" aria-checked={it.value === v} class:on={it.value === v} onclick={() => it.set(v)}>{l}</button>{/each}</div>
        {:else if it.k === "swatch"}<div class="sws">{#each it.opts as [v, css, l] (v)}<button class:on={it.value === v} style:background={css} onclick={() => it.set(v)} aria-label={l} title={l}>{#if it.value === v}<Icon name="check" />{/if}</button>{/each}</div>
        {:else if it.k === "btn"}<button class="bt" class:danger={it.danger} disabled={it.disabled} onclick={it.act}>{it.btn}</button>
        {:else}<ul>{#each it.rows as r, j (j)}<li><span><b>{r.t}</b>{#if r.s}<small>{r.s}</small>{/if}</span>{#if r.act}<button class="bt" onclick={r.act}>{r.btn}</button>{/if}</li>{/each}{#if !it.rows.length}<li><small>{it.none}</small></li>{/if}</ul>{/if}
      </div>
    {/each}
  </section>
</div>

<style>
  .st { container-type: inline-size; height: 100%; overflow: auto; display: grid; grid-template-columns: 220px minmax(0, 660px); gap: 34px; justify-content: center; align-content: start; padding: 36px 24px 60px; background: var(--ai-page, #fff); color: var(--ai-ink, #111); }
  nav { position: sticky; top: 0; align-self: start; display: grid; gap: 2px; }
  h1 { margin: 0 0 14px 10px; font-family: var(--ai-head, inherit); font-size: 24px; font-weight: 650; letter-spacing: -.01em; }
  nav button { display: flex; align-items: center; gap: 10px; min-height: 38px; padding: 0 11px; border: 0; border-radius: 10px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  nav button:hover { background: var(--ai-hov, rgba(127, 127, 127, .1)); } nav button.on { background: var(--ai-chip, rgba(127, 127, 127, .16)); font-weight: 600; }
  h2 { margin: 6px 0 12px; font-size: 18px; font-weight: 650; }
  .it { display: flex; align-items: center; gap: 18px; padding: 15px 0; border-top: 1px solid var(--ai-line, rgba(127, 127, 127, .2)); }
  .it.col { flex-direction: column; align-items: stretch; gap: 11px; }
  .tx { flex: 1; min-width: 0; display: grid; gap: 3px; } .tx b { font-weight: 550; } small { color: var(--ai-muted, #777); line-height: 1.45; }
  .sw { flex: none; width: 44px; height: 26px; padding: 3px; border: 0; border-radius: 999px; background: rgba(127, 127, 127, .35); cursor: pointer; transition: background .15s; }
  .sw i { display: block; width: 20px; height: 20px; border-radius: 50%; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .3); transition: transform .15s; }
  .sw[aria-checked="true"] { background: var(--ai-acc, #2563eb); } .sw[aria-checked="true"] i { transform: translateX(18px); }
  .seg { display: flex; flex-wrap: wrap; gap: 2px; padding: 3px; border-radius: 11px; background: var(--ai-chip, rgba(127, 127, 127, .14)); }
  .seg button { min-height: 30px; padding: 0 12px; border: 0; border-radius: 8px; background: none; color: inherit; font: inherit; cursor: pointer; } .seg .on { background: var(--ai-pop, #fff); box-shadow: 0 1px 3px rgba(0, 0, 0, .16); font-weight: 600; }
  .sws { display: flex; flex-wrap: wrap; gap: 10px; } .sws button { width: 44px; height: 44px; display: grid; place-items: center; border: 0; border-radius: 14px; box-shadow: inset 0 0 0 1px rgba(0, 0, 0, .12); color: #1d1d1f; cursor: pointer; } .sws .on { box-shadow: 0 0 0 2px var(--ai-page, #fff), 0 0 0 4px var(--ai-acc, #2563eb); }
  .bt { flex: none; min-height: 34px; padding: 0 14px; border: 1px solid var(--ai-line, rgba(127, 127, 127, .3)); border-radius: 10px; background: none; color: inherit; font: inherit; cursor: pointer; } .bt:hover:not(:disabled) { background: var(--ai-hov, rgba(127, 127, 127, .12)); } .bt.danger { color: #d1283a; } .bt:disabled { opacity: .4; cursor: default; }
  ul { list-style: none; margin: 0; padding: 4px 14px; border-radius: 14px; background: var(--ai-card, rgba(127, 127, 127, .08)); }
  li { display: flex; align-items: center; gap: 12px; padding: 10px 0; } li + li { border-top: 1px solid var(--ai-line, rgba(127, 127, 127, .18)); } li span { flex: 1; min-width: 0; display: grid; gap: 3px; } li b { font-weight: 550; overflow-wrap: anywhere; }
  :global(.compact) .st { grid-template-columns: minmax(0, 1fr); gap: 12px; padding: 18px 16px 40px; align-content: start; }
  :global(.compact) .st nav { position: static; display: flex; flex-wrap: wrap; gap: 6px; } :global(.compact) .st h1 { width: 100%; margin: 0 0 4px; }
  :global(.compact) .st nav button { min-height: 40px; background: var(--ai-card, rgba(127, 127, 127, .08)); } :global(.compact) .st nav button.on { background: var(--ai-acc, #2563eb); color: var(--ai-acc-ink, #fff); }
  :global(.compact) .it:has(.seg) { flex-direction: column; align-items: stretch; gap: 10px; } :global(.compact) .seg button { flex: 1; min-height: 40px; } :global(.compact) .bt { min-height: 40px; }
</style>
