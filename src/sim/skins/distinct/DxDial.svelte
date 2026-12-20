<!--
  Speed dial: tiles of sites that can be added, renamed, removed and dragged. Kept per browser.
  look="card" draws wide cards (Opera, Vivaldi), look="icon" a round icon with a name (Whale).
-->
<script lang="ts" module>
  export interface Tile { url: string; title?: string }
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display, normalize } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import type { Persist } from "./store.svelte";
  import { fav, pageName, hash, PAGES } from "./kit";

  interface Props { sim: Sim; dial: Persist<Tile[]>; look?: "card" | "icon"; class?: string; addLabel?: string; plus?: boolean }
  let { sim, dial, look = "card", class: cls = "", addLabel, plus = true }: Props = $props();
  let form = $state<{ i: number; url: string; title: string } | null>(null);
  let drag = $state(-1);
  let over = $state(-1);
  let bad = $state(false);

  const name = (t: Tile) => t.title || pageName(sim, t.url);
  const color = (u: string) => fav(u, sim.lang)?.color ?? `hsl(${hash(u) % 360} 45% 42%)`;
  const letter = (t: Tile) => fav(t.url, sim.lang)?.letter ?? (name(t)[0] ?? "?").toUpperCase();
  const ideas = $derived([...PAGES.map((p) => p[0]), ...[...sim.visits].reverse().map((v) => v.url)].filter((u, i, a) => a.indexOf(u) === i && !dial.v.some((t) => t.url === u)).slice(0, 8));
  export function add() { form = { i: -1, url: "", title: "" }; bad = false; }
  function save(e?: Event) {
    e?.preventDefault();
    if (!form) return;
    const u = normalize(form.url);
    if (!u || u.startsWith("search.ice/?q=")) { bad = true; return; }
    const t: Tile = form.title.trim() ? { url: u, title: form.title.trim() } : { url: u };
    dial.v = form.i < 0 ? [...dial.v.filter((x) => x.url !== u), t] : dial.v.map((x, k) => (k === form!.i ? t : x));
    form = null;
  }
  function drop(to: number) {
    if (drag >= 0 && drag !== to) { const l = [...dial.v]; const [x] = l.splice(drag, 1); l.splice(to, 0, x); dial.v = l; }
    drag = -1; over = -1;
  }
</script>

<div class="dial {look} {cls}">
  {#each dial.v as t, i (t.url)}
    <div class="d" class:over={over === i && drag !== i} role="listitem" draggable="true" ondragstart={() => (drag = i)} ondragover={(e) => { e.preventDefault(); over = i; }} ondragend={() => { drag = -1; over = -1; }} ondrop={(e) => { e.preventDefault(); drop(i); }}>
      <button class="d-b" onclick={() => sim.go(t.url)} title={display(t.url, true)} style:--c={color(t.url)}>
        <span class="d-i"><b>{letter(t)}</b></span><span class="d-n">{name(t)}</span>
      </button>
      <span class="d-t">
        <button aria-label={sim.t("Изменить: ", "Edit: ") + name(t)} title={sim.t("Изменить", "Edit")} onclick={() => { form = { i, url: display(t.url, true), title: t.title ?? "" }; bad = false; }}><Icon name="pencil-simple" /></button>
        <button aria-label={sim.t("Удалить: ", "Remove: ") + name(t)} title={sim.t("Удалить", "Remove")} onclick={() => (dial.v = dial.v.filter((_, k) => k !== i))}><Icon name="x" /></button>
      </span>
    </div>
  {/each}
  {#if plus}
    <div class="d"><button class="d-b d-add" onclick={add}><span class="d-i"><Icon name="plus" /></span><span class="d-n">{addLabel ?? sim.t("Добавить сайт", "Add a site")}</span></button></div>
  {/if}
</div>

{#if form}
  <div class="scrim" role="presentation" onclick={(e) => { if (e.target === e.currentTarget) form = null; }}>
    <form class="f" onsubmit={save} onkeydown={(e) => { if (e.key === "Escape") { e.stopPropagation(); form = null; } }} role="dialog" aria-label={sim.t("Экспресс-панель", "Speed dial")} tabindex="-1">
      <h3>{form.i < 0 ? sim.t("Добавить на экспресс-панель", "Add to Speed Dial") : sim.t("Изменить плитку", "Edit speed dial")}</h3>
      <label>{sim.t("Адрес", "Address")}<input bind:value={form.url} oninput={() => (bad = false)} placeholder="wiki.ice" class:bad {@attach (el) => (el as HTMLInputElement).focus()} /></label>
      {#if bad}<p class="err">{sim.t("Введите адрес сайта, например news.ice", "Enter a site address, for example news.ice")}</p>{/if}
      <label>{sim.t("Название", "Name")}<input bind:value={form.title} placeholder={normalize(form.url) ? pageName(sim, normalize(form.url)!) : ""} /></label>
      {#if form.i < 0 && ideas.length}
        <p class="hint">{sim.t("Предложения", "Suggestions")}</p>
        <div class="ideas">{#each ideas as u (u)}<button type="button" onclick={() => { form!.url = display(u, true); save(); }}><i style:background={color(u)}>{fav(u, sim.lang)?.letter ?? "?"}</i>{pageName(sim, u)}</button>{/each}</div>
      {/if}
      <div class="foot"><button type="button" onclick={() => (form = null)}>{sim.t("Отмена", "Cancel")}</button><button class="pri">{form.i < 0 ? sim.t("Добавить", "Add") : sim.t("Сохранить", "Save")}</button></div>
    </form>
  </div>
{/if}

<style>
  .dial { display: grid; justify-content: center; gap: var(--dial-gap, 16px); grid-template-columns: repeat(auto-fit, var(--dial-w, 132px)); }
  .d { position: relative; }
  .d.over { outline: 2px dashed var(--k-acc); outline-offset: 4px; border-radius: 14px; }
  .d-b { width: 100%; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; }
  .d-i { width: 100%; height: var(--dial-h, 84px); display: grid; place-items: center; border-radius: var(--dial-r, 16px); color: #fff; transition: transform .16s, box-shadow .16s;
    background: radial-gradient(120% 120% at 20% 0%, color-mix(in srgb, var(--c) 60%, #fff), var(--c) 46%, color-mix(in srgb, var(--c) 72%, #000)); box-shadow: 0 10px 22px -14px rgba(0, 0, 0, .55), inset 0 1px 0 rgba(255, 255, 255, .25); }
  .d-i b { font: 800 calc(var(--dial-h, 84px) * .42)/1 var(--font-d, system-ui); text-shadow: 0 2px 10px rgba(0, 0, 0, .25); }
  .d-b:hover .d-i { transform: translateY(-3px); }
  .d-n { max-width: 100%; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; font-size: var(--dial-fs, 13px); color: var(--dial-ink, inherit); text-shadow: var(--dial-shadow, none); }
  .d-add .d-i { background: var(--dial-add, var(--k-hi, rgba(128, 128, 128, .16))); color: var(--dial-ink, inherit); font-size: 24px; box-shadow: inset 0 0 0 1px var(--k-line, rgba(0, 0, 0, .1)); }
  .d-t { position: absolute; top: 5px; right: 5px; display: flex; gap: 4px; opacity: 0; transition: opacity .12s; }
  .d:hover .d-t, .d:focus-within .d-t { opacity: 1; }
  .d-t button { width: 24px; height: 24px; display: grid; place-items: center; border: 0; border-radius: 50%; background: rgba(0, 0, 0, .5); color: #fff; font-size: 12px; cursor: pointer; backdrop-filter: blur(4px); }
  .d-t button:hover { background: rgba(0, 0, 0, .8); }
  .icon .d-i { width: var(--dial-h, 56px); border-radius: var(--dial-r, 50%); }
  .icon .d-t { top: -6px; right: 0; }
  .scrim { position: absolute; inset: 0; z-index: 60; display: grid; place-items: center; background: rgba(0, 0, 0, .4); animation: dx-fade .12s; text-shadow: none; }
  .f { width: min(420px, 92%); display: flex; flex-direction: column; gap: 10px; padding: 20px; border-radius: var(--k-r-lg, 16px); background: var(--k-pop, #fff); color: var(--k-ink, #111); border: 1px solid var(--k-pop-line, rgba(0, 0, 0, .1)); box-shadow: 0 30px 80px -20px rgba(0, 0, 0, .6); text-align: left; }
  h3 { margin: 0 0 2px; font-size: 17px; }
  label { display: grid; gap: 5px; font-size: 12.5px; color: var(--k-mut); }
  input { height: 38px; padding: 0 12px; border: 1px solid var(--k-line, rgba(0, 0, 0, .2)); border-radius: var(--k-r, 8px); background: var(--k-field, #f5f5f5); color: var(--k-ink); font: inherit; font-size: 14px; outline: 0; }
  input:focus { border-color: var(--k-acc); }
  input.bad { border-color: #d33; }
  .err { margin: 0; color: #e0452f; font-size: 12.5px; }
  .hint { margin: 4px 0 0; font-size: 12px; font-weight: 600; color: var(--k-mut); }
  .ideas { display: flex; flex-wrap: wrap; gap: 6px; }
  .ideas button { display: flex; align-items: center; gap: 7px; padding: 5px 11px 5px 6px; border: 1px solid var(--k-line); border-radius: 999px; background: transparent; font-size: 12.5px; cursor: pointer; }
  .ideas button:hover { border-color: var(--k-acc); }
  .ideas i { width: 18px; height: 18px; border-radius: 5px; display: grid; place-items: center; color: #fff; font: 700 10px/1 system-ui; }
  .foot { display: flex; justify-content: flex-end; gap: 8px; margin-top: 6px; }
  .foot button { height: 36px; padding: 0 18px; border: 1px solid var(--k-line); border-radius: var(--k-r, 8px); background: transparent; cursor: pointer; }
  .foot .pri { background: var(--k-acc); border-color: transparent; color: var(--k-acc-ink, #fff); font-weight: 600; }
  @media (pointer: coarse) { .d-t { opacity: 1; } .d-t button { width: 30px; height: 30px; } .ideas button { min-height: 40px; } .foot button { height: 42px; } }
</style>
