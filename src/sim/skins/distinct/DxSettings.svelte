<!-- A settings page built from a list of sections and rows; every row is wired to real state. -->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import type { SSection, SRow } from "./kit";

  interface Props { sim: Sim; title: string; sections: SSection[]; section?: string; class?: string; top?: Snippet; onsection?: (id: string) => void }
  let { sim, title, sections, section = $bindable(sections[0]?.id), class: cls = "", top, onsection }: Props = $props();
  let q = $state("");
  const cur = $derived(sections.find((s) => s.id === section) ?? sections[0]);
  const hits = $derived.by(() => {
    const s = q.trim().toLowerCase();
    if (!s) return null;
    return sections.map((sec) => ({ sec, rows: sec.rows.filter((r) => r.label.toLowerCase().includes(s) || (r.desc ?? "").toLowerCase().includes(s)) })).filter((x) => x.rows.length);
  });
  let main: HTMLElement;
  function pick(id: string) { section = id; q = ""; onsection?.(id); main?.scrollTo({ top: 0 }); }
</script>

<div class="st {cls}">
  <nav class="st-nav" aria-label={title}>
    <h1>{title}</h1>
    <label class="st-q"><Icon name="magnifying-glass" /><input bind:value={q} placeholder={sim.t("Поиск настроек", "Search settings")} aria-label={sim.t("Поиск настроек", "Search settings")} /></label>
    <ul>
      {#each sections as s (s.id)}
        <li><button class:on={s.id === cur.id && !hits} onclick={() => pick(s.id)}><Icon name={s.icon} /><span>{s.label}</span></button></li>
      {/each}
    </ul>
  </nav>
  <main class="st-main" bind:this={main}>
    {#if top && !hits}{@render top()}{/if}
    {#if hits}
      {#if !hits.length}<p class="st-none">{sim.t(`Ничего не найдено по запросу «${q}»`, `No settings match “${q}”`)}</p>{/if}
      {#each hits as h (h.sec.id)}
        <h2>{h.sec.label}</h2>
        <div class="card">{#each h.rows as r, i (i)}{@render row(r)}{/each}</div>
      {/each}
    {:else}
      <h2>{cur.label}</h2>
      {#if cur.intro}<p class="st-intro">{cur.intro}</p>{/if}
      <div class="card">{#each cur.rows as r, i (cur.id + i)}{@render row(r)}{/each}</div>
    {/if}
  </main>
</div>

{#snippet row(r: SRow)}
  <div class="row" class:stack={r.kind === "choice" && r.style !== "select"} class:wide={r.kind === "range"}>
    <div class="rt"><span class="rl">{r.label}</span>{#if r.desc}<span class="rd">{r.desc}</span>{/if}</div>
    {#if r.kind === "toggle"}
      {@const on = r.get()}
      <button class="sw" class:on role="switch" aria-checked={on} aria-label={r.label} onclick={() => r.set(!on)}><i></i></button>
    {:else if r.kind === "choice"}
      {@const v = r.get()}
      {#if r.style === "select"}
        <select value={v} onchange={(e) => r.set((e.target as HTMLSelectElement).value)} aria-label={r.label}>
          {#each r.options as o (o.v)}<option value={o.v}>{o.label}</option>{/each}
        </select>
      {:else if r.style === "swatch"}
        <div class="sws" role="radiogroup" aria-label={r.label}>
          {#each r.options as o (o.v)}<button role="radio" aria-checked={v === o.v} class:on={v === o.v} style:--c={o.color} title={o.label} aria-label={o.label} onclick={() => r.set(o.v)}></button>{/each}
        </div>
      {:else if r.style === "cards"}
        <div class="cards" role="radiogroup" aria-label={r.label}>
          {#each r.options as o (o.v)}
            <button role="radio" aria-checked={v === o.v} class:on={v === o.v} onclick={() => r.set(o.v)}>
              <span class="pv" style:background={o.preview ?? o.color}></span><span>{o.label}</span>
            </button>
          {/each}
        </div>
      {:else}
        <div class="radios" role="radiogroup" aria-label={r.label}>
          {#each r.options as o (o.v)}
            <button role="radio" aria-checked={v === o.v} class:on={v === o.v} onclick={() => r.set(o.v)}><i></i><span>{o.label}</span></button>
          {/each}
        </div>
      {/if}
    {:else if r.kind === "range"}
      <div class="rng"><input type="range" min={r.min} max={r.max} step={r.step} value={r.get()} oninput={(e) => r.set(+(e.target as HTMLInputElement).value)} aria-label={r.label} /><output>{r.fmt(r.get())}</output></div>
    {:else if r.kind === "button"}
      <button class="btn" class:danger={r.danger} onclick={r.act}>{r.button}</button>
    {:else if r.kind === "color"}
      <input class="clr" type="color" value={r.get()} oninput={(e) => r.set((e.target as HTMLInputElement).value)} aria-label={r.label} />
    {/if}
  </div>
{/snippet}

<style>
  .st { display: flex; height: 100%; min-height: 0; background: var(--st-bg, var(--k-bg, #f7f7f7)); color: var(--k-ink, #1b1b1b); font-size: 14px; container-type: inline-size; }
  .st-nav { flex: none; width: 260px; padding: 18px 12px; overflow: auto; }
  h1 { font-size: 22px; font-weight: 600; margin: 4px 10px 14px; font-family: var(--st-head-font, inherit); }
  .st-q { display: flex; align-items: center; gap: 8px; margin: 0 4px 12px; padding: 0 12px; height: 36px; border-radius: var(--st-q-r, 999px); background: var(--st-q-bg, var(--k-field, #fff)); border: 1px solid var(--k-line, rgba(0, 0, 0, .1)); color: var(--k-mut); }
  .st-q input { flex: 1; min-width: 0; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; }
  ul { list-style: none; margin: 0; padding: 0; }
  .st-nav button { width: 100%; display: flex; align-items: center; gap: 12px; padding: 9px 12px; border: 0; border-radius: var(--st-nav-r, 8px); background: transparent; text-align: left; cursor: pointer; font-size: 14px; position: relative; }
  .st-nav button :global(.ic) { font-size: 18px; color: var(--k-mut); }
  .st-nav button:hover { background: var(--k-hi, rgba(0, 0, 0, .05)); }
  .st-nav button.on { background: var(--st-nav-on, var(--k-sel, rgba(0, 0, 0, .07))); font-weight: 600; color: var(--st-nav-on-ink, inherit); }
  .st-nav button.on::before { content: ""; position: absolute; left: 0; top: 9px; bottom: 9px; width: 3px; border-radius: 3px; background: var(--st-bar, var(--k-acc)); }
  .st-nav button.on :global(.ic) { color: var(--k-acc); }
  .st-main { flex: 1; min-width: 0; overflow: auto; padding: 22px 28px 60px; }
  h2 { font-size: 18px; font-weight: 600; margin: 8px 0 12px; max-width: 760px; }
  .st-intro, .st-none { color: var(--k-mut); max-width: 760px; margin: -4px 0 14px; }
  .card { max-width: 760px; background: var(--st-card, var(--k-pop, #fff)); border: 1px solid var(--st-card-line, var(--k-line, rgba(0, 0, 0, .08))); border-radius: var(--st-card-r, 12px); margin-bottom: 18px; overflow: hidden; }
  .row { display: flex; align-items: center; gap: 16px; padding: 14px 18px; min-height: 56px; }
  .row + .row { border-top: 1px solid var(--k-line, rgba(0, 0, 0, .08)); }
  .row.stack { flex-direction: column; align-items: stretch; gap: 10px; }
  .rt { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
  .rd { font-size: 12.5px; color: var(--k-mut); line-height: 1.4; }
  .sw { flex: none; width: 40px; height: 22px; border-radius: 999px; border: 1px solid var(--st-sw-off-line, color-mix(in srgb, var(--k-ink) 55%, transparent)); background: var(--st-sw-off, transparent); padding: 0; position: relative; cursor: pointer; transition: background .15s; }
  .sw i { position: absolute; top: 3px; left: 3px; width: 14px; height: 14px; border-radius: 50%; background: var(--st-knob-off, color-mix(in srgb, var(--k-ink) 70%, transparent)); transition: transform .15s, background .15s; }
  .sw.on { background: var(--st-sw-on, var(--k-acc)); border-color: var(--st-sw-on, var(--k-acc)); }
  .sw.on i { transform: translateX(18px); background: #fff; }
  select { height: 34px; padding: 0 10px; border-radius: var(--k-r, 6px); border: 1px solid var(--k-line, rgba(0, 0, 0, .15)); background: var(--k-field, #fff); color: var(--k-ink); font: inherit; max-width: 50%; }
  .radios { display: flex; flex-direction: column; gap: 2px; }
  .radios button { display: flex; align-items: center; gap: 12px; padding: 7px 4px; border: 0; background: transparent; cursor: pointer; text-align: left; font-size: 14px; border-radius: 6px; }
  .radios button:hover { background: var(--k-hi); }
  .radios i { flex: none; width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid color-mix(in srgb, var(--k-ink) 55%, transparent); display: grid; place-items: center; }
  .radios .on i { border-color: var(--k-acc); }
  .radios .on i::after { content: ""; width: 9px; height: 9px; border-radius: 50%; background: var(--k-acc); }
  .sws { display: flex; flex-wrap: wrap; gap: 10px; }
  .sws button { width: 30px; height: 30px; border-radius: 50%; border: 2px solid var(--k-bg, #fff); background: var(--c); box-shadow: 0 0 0 1px var(--k-line); cursor: pointer; }
  .sws button.on { box-shadow: 0 0 0 2px var(--k-ink); }
  .cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(118px, 1fr)); gap: 10px; }
  .cards button { display: flex; flex-direction: column; gap: 6px; padding: 6px; border: 1px solid var(--k-line); border-radius: 10px; background: transparent; cursor: pointer; font-size: 12.5px; text-align: left; }
  .cards button.on { border-color: var(--k-acc); box-shadow: 0 0 0 1px var(--k-acc); }
  .pv { height: 58px; border-radius: 6px; border: 1px solid var(--k-line); }
  .rng { display: flex; align-items: center; gap: 10px; flex: none; width: min(320px, 50%); }
  .row.wide { flex-wrap: wrap; }
  .rng input { flex: 1; accent-color: var(--k-acc); }
  output { min-width: 56px; text-align: right; font-variant-numeric: tabular-nums; color: var(--k-mut); font-size: 13px; }
  .btn { flex: none; height: 32px; padding: 0 14px; border-radius: var(--st-btn-r, 6px); border: 1px solid var(--k-line, rgba(0, 0, 0, .15)); background: var(--k-field, #fff); cursor: pointer; font-size: 13px; }
  .btn:hover { border-color: var(--k-acc); }
  .btn.danger { color: #c42b1c; }
  .clr { width: 44px; height: 30px; padding: 0; border: 1px solid var(--k-line); border-radius: 6px; background: transparent; cursor: pointer; }
  @container (max-width: 720px) {
    .st { flex-direction: column; }
    .st-nav { width: auto; padding: 12px 10px 4px; overflow: visible; }
    h1 { margin: 0 6px 10px; font-size: 19px; }
    ul { display: flex; gap: 4px; overflow-x: auto; padding-bottom: 6px; scrollbar-width: none; }
    .st-nav button { width: auto; white-space: nowrap; padding: 8px 12px; min-height: 40px; }
    .st-nav button.on::before { display: none; }
    .st-main { padding: 10px 12px 40px; }
    .rng { width: 100%; }
    .row { padding: 12px 14px; }
  }
</style>
