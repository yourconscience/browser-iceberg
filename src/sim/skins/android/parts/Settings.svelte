<!--
  Android settings: a list of categories, each opening its own page with switches, choices in a
  dialog, sliders and buttons. Sections come from the skin (types shared with the desktop kit).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import Icon from "$lib/Icon.svelte";
  import type { SSection, SRow } from "$sim/skins/distinct/kit";
  import type { Mob } from "./mob.svelte";
  interface Props { m: Mob<any>; sections: SSection[]; title?: string; head?: Snippet; /** Sections drawn by the skin itself. */ own?: Record<string, Snippet>; class?: string }
  let { m, sections, title, head, own = {}, class: cls = "" }: Props = $props();
  const id = $derived(m.view?.startsWith("settings/") ? m.view.slice(9) : null);
  const sec = $derived(sections.find((s) => s.id === id));
  let pick = $state<Extract<SRow, { kind: "choice" }> | null>(null);
  let q = $state("");
  let searching = $state(false);
  $effect(() => { id; pick = null; searching = false; q = ""; });
  const label = (r: Extract<SRow, { kind: "choice" }>) => r.options.find((o) => o.v === r.get())?.label ?? "";
  const hits = $derived(q.trim() ? sections.flatMap((s) => s.rows.filter((r) => (r.label + " " + (r.desc ?? "")).toLowerCase().includes(q.trim().toLowerCase())).map((r) => ({ s, r }))) : []);
  const sum = (s: SSection) => s.intro ?? s.rows.slice(0, 3).map((r) => r.label).join(", ");
</script>

{#snippet rowOf(r: SRow)}
  {#if r.kind === "toggle"}
    {@const on = r.get()}
    <button class="row" class:on role="switch" aria-checked={on} onclick={() => r.set(!on)}><span class="rt"><span>{r.label}</span>{#if r.desc}<small>{r.desc}</small>{/if}</span><i class="sw"></i></button>
  {:else if r.kind === "choice"}
    {#if r.style === "swatch"}
      <div class="row col"><span class="rt"><span>{r.label}</span></span><div class="sws">{#each r.options as o (o.v)}<button class:on={r.get() === o.v} style:background={o.color} aria-label={o.label} aria-pressed={r.get() === o.v} onclick={() => r.set(o.v)}></button>{/each}</div></div>
    {:else if r.style === "cards"}
      <div class="row col"><span class="rt"><span>{r.label}</span>{#if r.desc}<small>{r.desc}</small>{/if}</span>
        <div class="crds">{#each r.options as o (o.v)}<button class:on={r.get() === o.v} aria-pressed={r.get() === o.v} onclick={() => r.set(o.v)}><i style:background={o.preview}></i><span>{o.label}</span></button>{/each}</div></div>
    {:else}
      <button class="row" onclick={() => (pick = r)}><span class="rt"><span>{r.label}</span><small>{r.desc ? r.desc + " · " : ""}{label(r)}</small></span></button>
    {/if}
  {:else if r.kind === "range"}
    {@const v = r.get()}
    <div class="row col"><span class="rl"><span>{r.label}</span><b>{r.fmt(v)}</b></span>{#if r.desc}<small class="ds">{r.desc}</small>{/if}
      <input type="range" min={r.min} max={r.max} step={r.step} value={v} style:--p="{((v - r.min) / (r.max - r.min)) * 100}%" aria-label={r.label} oninput={(e) => r.set(+e.currentTarget.value)} /></div>
  {:else if r.kind === "button"}
    <button class="row" onclick={r.act}><span class="rt"><span class:dng={r.danger}>{r.label}</span>{#if r.desc}<small>{r.desc}</small>{/if}</span><span class="go">{r.button}</span></button>
  {:else if r.kind === "color"}
    <label class="row"><span class="rt"><span>{r.label}</span>{#if r.desc}<small>{r.desc}</small>{/if}</span><input type="color" value={r.get()} oninput={(e) => r.set(e.currentTarget.value)} /></label>
  {:else}
    <div class="row"><span class="rt"><span>{r.label}</span>{#if r.desc}<small>{r.desc}</small>{/if}</span></div>
  {/if}
{/snippet}

<div class="view st {cls}">
  <header class="vh">
    <button class="ib" onclick={() => (searching ? ((searching = false), (q = "")) : m.pop())} aria-label={m.t("Назад", "Back")}><Icon name="arrow-left" /></button>
    {#if searching}
      <!-- svelte-ignore a11y_autofocus -->
      <input class="sq" bind:value={q} autofocus placeholder={m.t("Поиск в настройках", "Search settings")} aria-label={m.t("Поиск в настройках", "Search settings")} />
    {:else}
      <h1>{sec?.label ?? title ?? m.t("Настройки", "Settings")}</h1>
      {#if !sec}<button class="ib" onclick={() => (searching = true)} aria-label={m.t("Поиск в настройках", "Search settings")}><Icon name="magnifying-glass" /></button>{/if}
    {/if}
  </header>
  <div class="vb">
    {#if searching}
      {#each hits as h, i (i)}<div class="box"><p class="cap">{h.s.label}</p>{@render rowOf(h.r)}</div>{/each}
      {#if q.trim() && !hits.length}<div class="empty"><span class="eic"><Icon name="magnifying-glass" /></span><b>{m.t("Ничего не найдено", "No results")}</b></div>{/if}
    {:else if sec}
      {#if sec.intro}<p class="intro">{sec.intro}</p>{/if}
      {#if own[sec.id]}{@render own[sec.id]()}{/if}
      {#if sec.rows.length}<div class="box">{#each sec.rows as r, i (i)}{@render rowOf(r)}{/each}</div>{/if}
    {:else}
      {@render head?.()}
      <div class="box">
        {#each sections as s (s.id)}
          <button class="row cat" onclick={() => m.open("settings/" + s.id)}><span class="ri"><Icon name={s.icon} /></span><span class="rt"><span>{s.label}</span><small class="one">{sum(s)}</small></span></button>
        {/each}
      </div>
    {/if}
  </div>
  {#if pick}
    <button class="scrim" aria-label={m.t("Закрыть", "Close")} onclick={() => (pick = null)}></button>
    <div class="pk" role="dialog" aria-label={pick.label}>
      <b>{pick.label}</b>
      <div class="po">{#each pick.options as o (o.v)}<button class="row" class:on={pick.get() === o.v} role="radio" aria-checked={pick.get() === o.v} onclick={() => { pick!.set(o.v); pick = null; }}><i class="radio"></i><span class="rt"><span>{o.label}</span></span></button>{/each}</div>
      <button class="btn txt" onclick={() => (pick = null)}>{m.t("Отмена", "Cancel")}</button>
    </div>
  {/if}
</div>

<style>
  .box { background: var(--st-box, transparent); border-radius: var(--st-r, 0); margin: var(--st-m, 0); overflow: hidden; }
  .box .row + .row { border-top: var(--st-line, 0 solid transparent); }
  .intro { margin: 4px 22px 12px; color: var(--a-mut); font-size: 14.5px; line-height: 1.45; }
  .cat { min-height: 68px; }
  .col { flex-direction: column; align-items: stretch; gap: 8px; padding-right: 20px; justify-content: center; }
  .rl { display: flex; justify-content: space-between; font-size: 16px; } .rl b { font-weight: 500; color: var(--a-acc); font-variant-numeric: tabular-nums; }
  .ds { color: var(--a-mut); }
  .dng { color: #d93025; }
  .go { flex: none; color: var(--a-acc); font-weight: 500; font-size: 14.5px; padding: 0 8px; max-width: 40%; text-align: right; }
  .sws { display: flex; flex-wrap: wrap; gap: 12px; } .sws button { width: 40px; height: 40px; border-radius: 50%; border: 0; } .sws .on { box-shadow: 0 0 0 3px var(--a-bg), 0 0 0 5px var(--a-acc); }
  .crds { display: flex; gap: 10px; } .crds button { flex: 1; border: 0; background: transparent; padding: 0 0 6px; display: grid; gap: 8px; justify-items: center; font-size: 13.5px; }
  .crds i { width: 100%; height: 84px; border-radius: 14px; border: 1px solid var(--a-line); } .crds .on i { box-shadow: 0 0 0 3px var(--a-acc); } .crds .on { color: var(--a-acc); font-weight: 500; }
  input[type="color"] { width: 48px; height: 40px; border: 0; background: transparent; padding: 0; }
  .sq { flex: 1; min-width: 0; height: 46px; border: 0; outline: 0; background: transparent; font-size: 18px; }
  .pk { position: absolute; z-index: 62; left: 24px; right: 24px; top: 50%; transform: translateY(-50%); max-height: 78%; display: flex; flex-direction: column; border-radius: var(--a-dlg-r, 26px); background: var(--a-pop); padding: 20px 0 12px; animation: an-fade .15s; }
  .pk > b { padding: 0 24px 10px; font-size: 20px; font-weight: 500; } .po { overflow: auto; } .po .row { min-height: 52px; padding-left: 24px; }
  .pk .btn { align-self: flex-end; margin: 4px 14px 0 0; }
</style>
