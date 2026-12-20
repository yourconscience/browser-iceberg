<!-- GX Control: RAM, CPU and network limiters with live graphs, Hot Tabs Killer, GX Cleaner. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { NET, netLabel, type Gx } from "./gx.svelte";
  import { tabTitle } from "./kit";
  interface Props { sim: Sim; gx: Gx; names: Record<string, [string, string]>; dls: number; onclean: (w: { hist: boolean; dls: boolean; closed: boolean }) => void; onclose?: () => void }
  let { sim, gx, names, dls, onclean, onclose }: Props = $props();
  const L = (ru: string, en: string) => sim.t(ru, en);
  const ru = $derived(sim.lang === "ru");
  let hot = $state<"cpu" | "ram">("ram");
  let clean = $state({ hist: true, dls: false, closed: true });
  let done = $state(false);
  const gb = (mb: number) => (mb / 1024).toFixed(2).replace(".", ru ? "," : ".") + (ru ? " ГБ" : " GB");
  const tabs = $derived(sim.tabs.map((t, i) => ({ i, id: t.id, title: tabTitle(sim, i, names), ram: gx.tabRam(i), cpu: gx.tabCpu(i), off: gx.asleep.includes(t.id) })).sort((a, b) => (hot === "ram" ? b.ram - a.ram : b.cpu - a.cpu)));
  const top = $derived(Math.max(1, ...tabs.map((t) => (hot === "ram" ? t.ram : t.cpu))));
  const netTop = $derived(gx.p.v.netOn ? gx.p.v.net * 1.25 : 9000);
  function path(a: number[], max: number) { return a.map((v, i) => `${(i / (a.length - 1)) * 240},${56 - Math.min(1, v / max) * 50}`).join(" "); }
  const junk = $derived((clean.hist ? sim.visits.length : 0) + (clean.dls ? dls : 0) + (clean.closed ? sim.closed.length : 0));
</script>

<section class="gc" aria-label="GX Control">
  <header><Icon name="faders" /><b>GX CONTROL</b>{#if onclose}<button class="ib" aria-label={L("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}</header>

  {@render limiter(L("Ограничитель ОЗУ", "RAM limiter"), gx.p.v.ramOn, (v) => gx.p.patch({ ramOn: v }), gb(gx.ram), gx.ramH, Math.max(gx.p.v.ramOn ? gx.p.v.ram * 1024 * 1.15 : 0, gx.wanted * 1.3), gx.p.v.ramOn ? gx.p.v.ram * 1024 : null, ramBody)}
  {@render limiter(L("Ограничитель процессора", "CPU limiter"), gx.p.v.cpuOn, (v) => gx.p.patch({ cpuOn: v }), Math.round(gx.cpu) + "%", gx.cpuH, 60, gx.p.v.cpuOn ? gx.p.v.cpu : null, cpuBody)}
  {@render limiter(L("Ограничитель сети", "Network limiter"), gx.p.v.netOn, (v) => gx.p.patch({ netOn: v }), netLabel(Math.round(gx.netH[gx.netH.length - 1] * 10) / 10 >= 1024 ? Math.round(gx.netH[gx.netH.length - 1] / 102.4) * 102.4 : Math.round(gx.netH[gx.netH.length - 1]), ru), gx.netH, netTop, gx.p.v.netOn ? gx.p.v.net : null, netBody)}

  <div class="box">
    <div class="hd"><Icon name="fire" /><b>Hot Tabs Killer</b></div>
    <div class="seg" role="radiogroup" aria-label={L("Сортировка", "Sort by")}>{#each [["ram", L("ОЗУ", "RAM")], ["cpu", L("Процессор", "CPU")]] as [k, lab] (k)}<button role="radio" aria-checked={hot === k} class:on={hot === k} onclick={() => (hot = k as typeof hot)}>{lab}</button>{/each}</div>
    {#each tabs as t (t.id)}
      <div class="ht" class:off={t.off}>
        <button class="hm" onclick={() => sim.switchTab(t.i)}><span class="hn">{t.title}</span><span class="hv">{t.off ? L("выгружена", "dropped") : hot === "ram" ? `${t.ram} ${L("МБ", "MB")}` : `${t.cpu.toFixed(1)}%`}</span><i style:transform="scaleX({(hot === "ram" ? t.ram : t.cpu) / top})"></i></button>
        <button class="kill" aria-label={L("Закрыть горячую вкладку: ", "Kill tab: ") + t.title} title={L("Закрыть вкладку", "Kill tab")} onclick={() => sim.closeTab(t.i)}><Icon name="x" /></button>
      </div>
    {/each}
  </div>

  <div class="box">
    <div class="hd"><Icon name="magic-wand" /><b>GX Cleaner</b></div>
    {#each [["hist", L("Журнал", "Browsing history"), sim.visits.length], ["closed", L("Закрытые вкладки", "Closed tabs"), sim.closed.length], ["dls", L("Список загрузок", "Downloads list"), dls]] as [k, lab, n] (k)}
      {@const on = clean[k as "hist"]}
      <button class="ck" role="checkbox" aria-checked={on} onclick={() => (clean = { ...clean, [k as string]: !on })}><i class:on>{#if on}<Icon name="check" />{/if}</i><span>{lab}</span><em>{n}</em></button>
    {/each}
    <button class="go" disabled={!junk} onclick={() => { onclean(clean); done = true; sim.later(() => (done = false), 2000); }}>{done && !junk ? L("Чисто", "All clean") : L(`Очистить (${junk})`, `Clean (${junk})`)}</button>
  </div>
</section>

{#snippet limiter(title: string, on: boolean, set: (v: boolean) => void, value: string, data: number[], max: number, lim: number | null, body: import("svelte").Snippet)}
  <div class="box" class:live={on}>
    <div class="hd"><b>{title}</b><button class="sw" class:on role="switch" aria-checked={on} aria-label={title} onclick={() => set(!on)}><i></i></button></div>
    <div class="gr">
      <svg viewBox="0 0 240 58" preserveAspectRatio="none" aria-hidden="true">
        <polygon points="0,58 {path(data, max)} 240,58" /><polyline points={path(data, max)} />
        {#if lim !== null}<line x1="0" x2="240" y1={56 - Math.min(1, lim / max) * 50} y2={56 - Math.min(1, lim / max) * 50} />{/if}
      </svg>
      <strong>{value}</strong>
    </div>
    {@render body()}
  </div>
{/snippet}
{#snippet ramBody()}
  <label class="sl"><input type="range" min="1" max="16" step="0.5" value={gx.p.v.ram} oninput={(e) => gx.p.patch({ ram: +e.currentTarget.value, ramOn: true })} aria-label={L("Лимит ОЗУ", "RAM limit")} /><output>{gb(gx.p.v.ram * 1024)}</output></label>
  <div class="ln"><span>{L("Жёсткий лимит", "Hard limit")}<small>{L("Выгружать фоновые вкладки сверх лимита", "Drop background tabs above the limit")}</small></span><button class="sw" class:on={gx.p.v.hard} role="switch" aria-checked={gx.p.v.hard} aria-label={L("Жёсткий лимит", "Hard limit")} onclick={() => gx.p.patch({ hard: !gx.p.v.hard })}><i></i></button></div>
  {#if gx.over}<p class="warn">{L(`Вкладкам нужно ${gb(gx.wanted)}. Кэш урезан.`, `Tabs want ${gb(gx.wanted)}. Caches are squeezed.`)}</p>{/if}
{/snippet}
{#snippet cpuBody()}
  <label class="sl"><input type="range" min="5" max="100" step="5" value={gx.p.v.cpu} oninput={(e) => gx.p.patch({ cpu: +e.currentTarget.value, cpuOn: true })} aria-label={L("Лимит процессора", "CPU limit")} /><output>{gx.p.v.cpu}%</output></label>
{/snippet}
{#snippet netBody()}
  <label class="sl"><input type="range" min="0" max={NET.length - 1} step="1" value={Math.max(0, NET.indexOf(gx.p.v.net))} oninput={(e) => gx.p.patch({ net: NET[+e.currentTarget.value], netOn: true })} aria-label={L("Лимит скорости", "Speed limit")} /><output>{netLabel(gx.p.v.net, ru)}</output></label>
  {#if gx.p.v.netOn}<div class="ln"><small>{L(`Страница теперь идёт на ${(gx.delay / 1000).toFixed(1)} с дольше`, `A page now takes ${(gx.delay / 1000).toFixed(1)} s longer`)}</small><button class="try" onclick={() => sim.reload()}>{L("Проверить", "Try it")}</button></div>{/if}
{/snippet}

<style>
  .gc { height: 100%; overflow: auto; padding: 0 12px 20px; background: var(--k-bg); color: var(--k-ink); font-size: 13px; }
  header { position: sticky; top: 0; z-index: 2; display: flex; align-items: center; gap: 10px; min-height: 50px; background: var(--k-bg); color: var(--k-acc); letter-spacing: .12em; font-size: 14px; } header b { flex: 1; }
  .ib, .kill { width: 32px; height: 32px; display: grid; place-items: center; border: 0; background: transparent; cursor: pointer; } .ib:hover, .kill:hover { background: var(--k-hi); color: var(--k-acc) !important; }
  .box { margin-bottom: 10px; padding: 12px; background: var(--k-pop); border: 1px solid var(--k-line); clip-path: polygon(0 0, 100% 0, 100% calc(100% - 12px), calc(100% - 12px) 100%, 0 100%); } .box.live { border-color: color-mix(in srgb, var(--k-acc) 60%, transparent); }
  .hd { display: flex; align-items: center; gap: 8px; margin-bottom: 8px; } .hd b { flex: 1; } .hd :global(.ic) { color: var(--k-acc); }
  .sw { flex: none; width: 38px; height: 20px; padding: 0; border: 1px solid var(--k-mut); border-radius: 3px; background: transparent; position: relative; cursor: pointer; } .sw i { position: absolute; left: 3px; top: 3px; width: 12px; height: 12px; border-radius: 1px; background: var(--k-mut); transition: transform .15s; }
  .sw.on { border-color: var(--k-acc); background: color-mix(in srgb, var(--k-acc) 30%, transparent); box-shadow: 0 0 12px -2px var(--k-acc); } .sw.on i { transform: translateX(18px); background: var(--k-acc); }
  .gr { position: relative; height: 62px; background: rgba(0, 0, 0, .28); border: 1px solid var(--k-line); } svg { width: 100%; height: 100%; display: block; }
  polygon { fill: color-mix(in srgb, var(--k-acc) 24%, transparent); } polyline { fill: none; stroke: var(--k-acc); stroke-width: 1.6; vector-effect: non-scaling-stroke; } line { stroke: #ffd34d; stroke-width: 1; stroke-dasharray: 4 4; vector-effect: non-scaling-stroke; }
  strong { position: absolute; right: 8px; top: 5px; font-size: 15px; font-variant-numeric: tabular-nums; color: #fff; text-shadow: 0 1px 4px #000; }
  .sl { display: flex; align-items: center; gap: 10px; margin-top: 10px; } input { flex: 1; min-width: 0; accent-color: var(--k-acc); } output { min-width: 66px; text-align: right; font-variant-numeric: tabular-nums; }
  .ln { display: flex; align-items: center; justify-content: space-between; gap: 10px; margin-top: 10px; } .ln span { display: flex; flex-direction: column; } small { color: var(--k-mut); font-size: 12px; } .warn { margin: 8px 0 0; color: #ffd34d; font-size: 12px; }
  .try { flex: none; height: 28px; padding: 0 12px; border: 1px solid var(--k-acc); background: transparent; color: var(--k-acc) !important; cursor: pointer; } .try:hover { background: color-mix(in srgb, var(--k-acc) 18%, transparent); }
  .seg { display: flex; margin-bottom: 8px; } .seg button { flex: 1; height: 30px; border: 1px solid var(--k-line); background: transparent; cursor: pointer; } .seg .on { border-color: var(--k-acc); color: var(--k-acc); background: color-mix(in srgb, var(--k-acc) 12%, transparent); }
  .ht { display: flex; align-items: center; } .hm { position: relative; flex: 1; min-width: 0; display: flex; justify-content: space-between; gap: 10px; min-height: 34px; align-items: center; padding: 0 8px; border: 0; background: transparent; text-align: left; cursor: pointer; overflow: hidden; } .hm:hover { background: var(--k-hi); }
  .hm i { position: absolute; left: 0; bottom: 2px; width: 100%; height: 2px; background: var(--k-acc); transform-origin: left; transition: transform .4s; } .hn { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .hv { flex: none; color: var(--k-mut); font-variant-numeric: tabular-nums; } .off .hn { opacity: .5; }
  .ck { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 34px; border: 0; background: transparent; text-align: left; cursor: pointer; } .ck span { flex: 1; } .ck em { font-style: normal; color: var(--k-mut); } .ck i { width: 18px; height: 18px; display: grid; place-items: center; border: 1px solid var(--k-mut); font-size: 12px; } .ck i.on { border-color: var(--k-acc); background: var(--k-acc); color: #fff; }
  .go { width: 100%; height: 36px; margin-top: 8px; border: 0; background: var(--k-acc); color: var(--k-acc-ink, #fff) !important; font-weight: 700; cursor: pointer; } .go:disabled { opacity: .4; cursor: default; }
  @media (pointer: coarse) { .ib, .kill { width: 42px; height: 42px; } .hm, .ck { min-height: 42px; } }
</style>
