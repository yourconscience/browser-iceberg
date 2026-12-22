<!--
  The site's own controls over a running simulation: back to the iceberg, the browser's relatives,
  its card, sounds and the CRT switch. It hides after a moment so the simulated browser owns the
  whole screen, and comes back from the grip at the top edge (or by moving the pointer there).
-->
<script lang="ts">
  import type { Browser } from "$lib/catalog";
  import type { Sim } from "$lib/sim.svelte";
  import { nameOf, parentsOf, childrenOf, KINDS } from "$lib/catalog";
  import { prefs, tr } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import Icon from "$lib/Icon.svelte";
  import { mark } from "$lib/icons.js";
  import { bridge, isReal, LIVE, onShow, schemeAt, schemeOf, hostOf } from "$lib/web/real";
  import { canFull } from "$lib/live";

  interface Props { b: Browser; sim: Sim; onexit: () => void; oninfo: () => void; onfamily: (id: string) => void }
  let { b, sim, onexit, oninfo, onfamily }: Props = $props();

  let shown = $state(true);
  let fam = $state(false);
  let hideTimer: ReturnType<typeof setTimeout> | undefined;
  const ps = $derived(parentsOf(b.id));
  const cs = $derived(childrenOf(b.id));

  function show(ms = 2600) {
    shown = true;
    clearTimeout(hideTimer);
    hideTimer = setTimeout(() => { if (!fam) shown = false; }, ms);
  }
  $effect(() => { b; fam = false; show(3200); return () => clearTimeout(hideTimer); });

  function onpointermove(e: PointerEvent) { if (e.pointerType === "mouse" && e.clientY < 10) show(); }
  // What really happens behind the simulated address bar and its padlock (desktop app).
  const scheme = $derived(isReal(sim.url) ? schemeOf(sim.url, schemeAt(sim.tab)) : "");
  const drawn = $derived(sim.page?.kind === "error" ? "" : sim.page?.live ? `, Chromium ${bridge?.chromium}` : tr(", только разметка", ", markup only"));
  const truth = $derived(scheme && `${scheme}//${hostOf(sim.url)}${drawn}`);
  $effect(() => { if (scheme) onShow(sim.url, schemeAt(sim.tab)); });
  function toggleSound() { prefs.setSound(!prefs.sound); if (prefs.sound) play("chime"); show(); }
</script>

<svelte:window {onpointermove} />

<div class="hud" class:shown role="toolbar" tabindex="-1" aria-label={tr("Управление симуляцией", "Simulation controls")}
  onpointerenter={() => { clearTimeout(hideTimer); shown = true; }} onpointerleave={() => show(1200)}>
  <button class="hb back" onclick={onexit} title={tr("Назад к айсбергу (Esc)", "Back to the iceberg (Esc)")}>
    <Icon name="arrow-left" /><span>{tr("Айсберг", "Iceberg")}</span>
  </button>
  <div class="who">
    {@html mark(b, "hud-mk")}
    <div><b>{nameOf(b, prefs.lang)}</b><small>{truth || `${b.sim.ver}, ${b.sim.year}`}</small></div>
  </div>
  {#if ps.length || cs.length}
    <div class="famw">
      <button class="hb" class:on={fam} onclick={() => { fam = !fam; show(); }} aria-expanded={fam}>
        <Icon name="tree-structure" /><span>{tr("Родня", "Family")}</span>
      </button>
      {#if fam}
        <div class="fam" role="menu">
          {#if ps.length}<p>{tr("Родители", "Parents")}</p>{/if}
          {#each ps as { b: p, kind } (p.id)}
            <button role="menuitem" onclick={() => { fam = false; onfamily(p.id); }}>{@html mark(p, "hud-mk sm")}<span>{nameOf(p, prefs.lang)}</span><small>{KINDS[kind][prefs.lang]}</small></button>
          {/each}
          {#if cs.length}<p>{tr("Потомки", "Children")}</p>{/if}
          {#each cs as { b: c, kind } (c.id)}
            <button role="menuitem" onclick={() => { fam = false; onfamily(c.id); }}>{@html mark(c, "hud-mk sm")}<span>{nameOf(c, prefs.lang)}</span><small>{KINDS[kind][prefs.lang]}</small></button>
          {/each}
        </div>
      {/if}
    </div>
  {/if}
  {#if LIVE && canFull(b)}
    <button class="hb" class:on={sim.engine === "period"} onclick={() => { sim.setEngine(sim.engine === "full" ? "period" : "full"); show(); }} aria-pressed={sim.engine === "period"}
      title={tr("Чем рисовать настоящие сайты: Chromium или возможностями браузера того года", "What draws real sites: Chromium, or the abilities of this browser's year")}>
      <Icon name="clock-counter-clockwise" /><span>{b.sim.year}</span>
    </button>
  {/if}
  <button class="hb ic" onclick={oninfo} title={tr("Карточка браузера", "Browser card")} aria-label={tr("Карточка браузера", "Browser card")}><Icon name="info" /></button>
  <button class="hb ic" onclick={toggleSound} aria-pressed={prefs.sound} title={tr("Звук и музыка", "Sound and music")} aria-label={tr("Звук и музыка", "Sound and music")}>
    <Icon name={prefs.sound ? "speaker-high" : "speaker-slash"} />
  </button>
  {#if b.sim.year < 2000 && b.sim.screen}
    <button class="hb ic" onclick={() => { prefs.setCrt(!prefs.crt); show(); }} aria-pressed={prefs.crt} title={tr("Эффект ЭЛТ-монитора", "CRT monitor effect")} aria-label={tr("Эффект ЭЛТ-монитора", "CRT monitor effect")}>
      <Icon name="television" />
    </button>
  {/if}
</div>
{#if scheme === "http:"}
  <!-- Skins draw their padlock for any page; on the real web that must not stand alone. -->
  <div class="plain" role="status"><Icon name="lock-simple-open" />{tr(`Без шифрования: http://${hostOf(sim.url)}`, `Not encrypted: http://${hostOf(sim.url)}`)}</div>
{/if}
<button class="grip" class:gone={shown} onclick={() => show(4000)} aria-label={tr("Показать управление", "Show controls")}><i></i></button>

<style>
  .hud { position: fixed; z-index: 3000; top: 10px; left: 50%; display: flex; align-items: center; gap: 4px; padding: 5px; max-width: calc(100vw - 20px);
    transform: translate(-50%, calc(-100% - 20px)); transition: transform .35s cubic-bezier(.2, .9, .25, 1);
    background: rgba(16, 18, 24, .82); color: #f3f4f6; border: 1px solid rgba(255, 255, 255, .12); border-radius: 999px;
    backdrop-filter: blur(16px) saturate(1.4); box-shadow: 0 14px 40px -12px rgba(0, 0, 0, .6);
    font: 500 13px/1.2 var(--font-b, system-ui), sans-serif; }
  .hud.shown { transform: translate(-50%, 0); }
  .hb { display: inline-flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 12px; border: 0; border-radius: 999px; background: transparent; color: inherit; font: inherit; cursor: pointer; white-space: nowrap; }
  .hb:hover, .hb.on { background: rgba(255, 255, 255, .12); }
  .hb[aria-pressed="true"] { color: #ffb38a; }
  .hb.ic { width: 36px; padding: 0; justify-content: center; }
  .hb :global(.ic) { width: 18px; height: 18px; }
  .back { background: #ff7a45; color: #1d0b03; font-weight: 700; }
  .back:hover { background: #ff925f; }
  .who { display: flex; align-items: center; gap: 8px; padding: 0 8px; min-width: 0; }
  .who div { display: grid; min-width: 0; }
  .who b { font-weight: 700; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .who small { opacity: .65; font-size: 11px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hud :global(.hud-mk) { width: 26px; height: 26px; flex: none; display: grid; place-items: center; border-radius: 8px; background: var(--mk-bg); color: var(--mk-fg); font: 800 11px/1 var(--font-d, system-ui); }
  .hud :global(.hud-mk.sm) { width: 22px; height: 22px; font-size: 9px; border-radius: 6px; }
  .hud :global(.mk-c) { border-radius: 50%; }
  .famw { position: relative; }
  .fam { position: absolute; top: calc(100% + 8px); left: 50%; transform: translateX(-50%); min-width: 240px; max-height: 60vh; overflow: auto; padding: 6px; display: grid; gap: 2px;
    background: rgba(16, 18, 24, .96); border: 1px solid rgba(255, 255, 255, .12); border-radius: 16px; box-shadow: 0 20px 50px -10px rgba(0, 0, 0, .7); }
  .fam p { margin: 6px 10px 2px; font-size: 11px; text-transform: uppercase; letter-spacing: .06em; opacity: .55; }
  .fam button { display: grid; grid-template-columns: 22px 1fr auto; align-items: center; gap: 10px; min-height: 40px; padding: 0 10px; border: 0; border-radius: 10px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; }
  .fam button:hover { background: rgba(255, 255, 255, .1); }
  .fam small { opacity: .55; }
  .plain { position: fixed; z-index: 2998; left: 10px; bottom: 10px; display: flex; align-items: center; gap: 6px; max-width: calc(100vw - 20px); padding: 5px 10px; border-radius: 999px; pointer-events: none;
    background: #7a1f14; color: #fff; font: 600 12px/1.3 var(--font-b, system-ui), sans-serif; overflow-wrap: anywhere; }
  .plain :global(.ic) { width: 14px; height: 14px; flex: none; }
  .grip { position: fixed; z-index: 2999; top: 0; left: 50%; transform: translateX(-50%); width: 88px; height: 22px; border: 0; padding: 0; background: transparent; cursor: pointer; display: grid; place-items: center; transition: opacity .2s; }
  .grip i { width: 56px; height: 5px; border-radius: 0 0 6px 6px; background: rgba(255, 122, 69, .9); box-shadow: 0 2px 8px rgba(0, 0, 0, .4); }
  .grip.gone { opacity: 0; pointer-events: none; }
  @media (max-width: 640px) {
    .hud { top: 6px; gap: 2px; }
    .who small, .hb span { display: none; }
    .back span { display: inline; }
    .grip { height: 30px; }
  }
  @media (prefers-reduced-motion: reduce) { .hud { transition: none; } }
</style>
