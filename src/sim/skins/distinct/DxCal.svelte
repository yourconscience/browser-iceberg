<!-- The calendar: month grid, the day's events, adding and removing them. Grows from a side panel to a full page. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { tx, iso, type Cal } from "./office.svelte";
  interface Props { sim: Sim; cal: Cal; title: string; onclose?: () => void; class?: string }
  let { sim, cal, title, onclose, class: cls = "" }: Props = $props();
  const now = new Date();
  let y = $state(now.getFullYear());
  let mo = $state(now.getMonth());
  let sel = $state(iso(now));
  let w = $state(0);
  let name = $state("");
  let time = $state("");
  let color = $state("#3f8fbf");
  const COLORS = ["#3f8fbf", "#2e9e6b", "#c0392b", "#7b5cff", "#e08a00"];
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-GB");
  const page = $derived(w > 640);
  const days = $derived.by(() => {
    const lead = (new Date(y, mo, 1).getDay() + 6) % 7;
    return Array.from({ length: Math.ceil((lead + new Date(y, mo + 1, 0).getDate()) / 7) * 7 }, (_, i) => new Date(y, mo, i - lead + 1));
  });
  const wd = $derived(sim.lang === "ru" ? ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]);
  const today = iso(now);
  const evs = $derived(cal.on(sel));
  const next = $derived(cal.ev.v.filter((e) => e.d > sel).sort((a, b) => (a.d + a.t).localeCompare(b.d + b.t)).slice(0, 4));
  function turn(d: number) { const x = new Date(y, mo + d, 1); y = x.getFullYear(); mo = x.getMonth(); }
  function go(d: string) { sel = d; const x = new Date(d + "T12:00"); y = x.getFullYear(); mo = x.getMonth(); }
  function add(e: Event) { e.preventDefault(); if (!name.trim()) return; cal.add({ d: sel, t: time, title: name.trim(), color }); name = ""; time = ""; }
  const long = (d: string) => new Date(d + "T12:00").toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" });
</script>

<section class="cl {cls}" class:page bind:clientWidth={w} aria-label={title}>
  <header><b>{title}</b>{#if onclose}<button class="ib" aria-label={sim.t("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}</header>
  <div class="body">
    <div class="month">
      <div class="nav"><b>{new Date(y, mo, 1).toLocaleDateString(loc, { month: "long", year: "numeric" })}</b>
        <button class="td" disabled={sel === today && mo === now.getMonth() && y === now.getFullYear()} onclick={() => go(today)}>{sim.t("Сегодня", "Today")}</button>
        <button class="ib" aria-label={sim.t("Предыдущий месяц", "Previous month")} onclick={() => turn(-1)}><Icon name="caret-left" /></button>
        <button class="ib" aria-label={sim.t("Следующий месяц", "Next month")} onclick={() => turn(1)}><Icon name="caret-right" /></button></div>
      <div class="grid">
        {#each wd as d (d)}<span class="wd">{d}</span>{/each}
        {#each days as d (d.getTime())}
          {@const k = iso(d)}
          {@const es = cal.on(k)}
          <button class="d" class:out={d.getMonth() !== mo} class:today={k === today} class:on={k === sel} aria-label={long(k)} onclick={() => go(k)}>
            <span>{d.getDate()}</span>
            {#if page}{#each es.slice(0, 3) as e (e.id)}<em style:--c={e.color}>{e.t} {tx(sim, e.title)}</em>{/each}{:else if es.length}<i>{#each es.slice(0, 3) as e (e.id)}<u style:background={e.color}></u>{/each}</i>{/if}
          </button>
        {/each}
      </div>
    </div>
    <div class="side">
      <h3>{long(sel)}</h3>
      {#each evs as e (e.id)}<div class="ev" style:--c={e.color}><time>{e.t || sim.t("Весь день", "All day")}</time><span>{tx(sim, e.title)}</span><button class="ib" aria-label={sim.t("Удалить событие", "Delete event")} onclick={() => cal.remove(e.id)}><Icon name="trash" /></button></div>{:else}<p>{sim.t("Событий нет.", "No events.")}</p>{/each}
      <form onsubmit={add}>
        <input bind:value={name} placeholder={sim.t("Новое событие", "New event")} aria-label={sim.t("Новое событие", "New event")} />
        <div><input type="time" bind:value={time} aria-label={sim.t("Время", "Time")} /><span class="cs">{#each COLORS as c (c)}<button type="button" class:on={color === c} style:background={c} aria-label={sim.t("Цвет ", "Colour ") + c} aria-pressed={color === c} onclick={() => (color = c)}></button>{/each}</span><button class="pri" disabled={!name.trim()}>{sim.t("Добавить", "Add")}</button></div>
      </form>
      {#if next.length}<h3>{sim.t("Дальше", "Coming up")}</h3>{#each next as e (e.id)}<button class="ev nx" style:--c={e.color} onclick={() => go(e.d)}><time>{new Date(e.d + "T12:00").toLocaleDateString(loc, { day: "numeric", month: "short" })}</time><span>{tx(sim, e.title)}</span></button>{/each}{/if}
    </div>
  </div>
</section>

<style>
  .cl { display: flex; flex-direction: column; height: 100%; min-height: 0; background: var(--k-bg); color: var(--k-ink); font-size: 13.5px; }
  header { display: flex; align-items: center; justify-content: space-between; min-height: 50px; padding: 6px 8px 6px 14px; font-size: 15px; }
  button { cursor: pointer; }
  .ib { width: 32px; height: 32px; display: grid; place-items: center; border: 0; border-radius: var(--k-r, 8px); background: transparent; font-size: 15px; } .ib:hover { background: var(--k-hi); }
  .body { flex: 1; min-height: 0; overflow: auto; padding: 0 12px 16px; } .page .body { display: grid; grid-template-columns: 1fr 300px; gap: 18px; overflow: hidden; }
  .month { display: flex; flex-direction: column; min-height: 0; }
  .nav { display: flex; align-items: center; gap: 2px; padding: 4px 4px 8px; } .nav b { flex: 1; font-size: 15px; text-transform: capitalize; } .page .nav b { font-size: 20px; }
  .td { height: 28px; padding: 0 12px; border: 1px solid var(--k-line); border-radius: 999px; background: transparent; font-size: 12.5px; } .td:disabled { opacity: .4; }
  .grid { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); } .page .grid { flex: 1; min-height: 0; grid-template-rows: 26px; grid-auto-rows: minmax(0, 1fr); border-top: 1px solid var(--k-line); border-left: 1px solid var(--k-line); border-radius: 10px; overflow: hidden; }
  .wd { display: grid; place-items: center; height: 26px; font-size: 11.5px; color: var(--k-mut); }
  .d { position: relative; aspect-ratio: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px; padding: 0; border: 0; border-radius: 10px; background: transparent; min-width: 0; } .d:hover { background: var(--k-hi); }
  .d span { width: 28px; height: 28px; display: grid; place-items: center; border-radius: 50%; } .d.out { opacity: .38; } .d.today span { background: var(--k-acc); color: var(--k-acc-ink, #fff); font-weight: 700; } .d.on { box-shadow: inset 0 0 0 1.5px var(--k-acc); }
  .d i { position: absolute; bottom: 3px; display: flex; gap: 3px; } u { width: 5px; height: 5px; border-radius: 50%; }
  .page .d { aspect-ratio: auto; align-items: stretch; justify-content: flex-start; padding: 4px; border-radius: 0; border-right: 1px solid var(--k-line); border-bottom: 1px solid var(--k-line); overflow: hidden; } .page .d span { margin-left: auto; width: 24px; height: 24px; font-size: 12.5px; }
  .d em { font-style: normal; font-size: 11.5px; text-align: left; padding: 2px 6px; border-radius: 5px; background: color-mix(in srgb, var(--c) 24%, transparent); border-left: 3px solid var(--c); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .side { overflow: auto; } h3 { margin: 16px 2px 8px; font-size: 13px; } h3::first-letter { text-transform: uppercase; } p { margin: 0 2px 8px; color: var(--k-mut); }
  .ev { width: 100%; display: flex; align-items: center; gap: 10px; min-height: 40px; padding: 4px 4px 4px 12px; margin-bottom: 6px; border: 0; border-left: 4px solid var(--c); border-radius: 8px; background: var(--k-hi); text-align: left; } .ev span { flex: 1; } time { flex: none; min-width: 52px; color: var(--k-mut); font-size: 12px; }
  form { display: flex; flex-direction: column; gap: 8px; margin-top: 10px; padding: 10px; border: 1px solid var(--k-line); border-radius: 12px; } form div { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  input { height: 34px; min-width: 0; padding: 0 10px; border: 1px solid var(--k-line); border-radius: var(--k-r, 8px); background: var(--k-field); color: var(--k-ink); font: inherit; outline: 0; } input:focus { border-color: var(--k-acc); }
  .cs { display: flex; gap: 5px; flex: 1; } .cs button { width: 20px; height: 20px; padding: 0; border: 2px solid transparent; border-radius: 50%; background-clip: padding-box; } .cs .on { box-shadow: 0 0 0 2px var(--k-ink); }
  .pri { height: 34px; padding: 0 14px; border: 0; border-radius: var(--k-r, 8px); background: var(--k-acc); color: var(--k-acc-ink, #fff) !important; font-weight: 600; } .pri:disabled { opacity: .45; cursor: default; }
  @media (pointer: coarse) { .ib, .td { min-width: 40px; height: 40px; } .cs button { width: 28px; height: 28px; } }
</style>
