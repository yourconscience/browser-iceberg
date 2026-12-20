<!-- Speed Dial: tiles of favourite sites, folders, a plus tile. "Edit" picks tiles to delete, move or put in a folder. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import { hold } from "../parts/hold";
  import { host } from "../../oldphones/kit/pages";
  import { PAGES } from "$sim/skins/distinct/kit";
  export interface Site { url: string; title: string }
  export interface Tile extends Partial<Site> { id: string; dir?: string; items?: Site[] }
  let { m, tiles, set, onzine }: { m: Mob<any>; tiles: Tile[]; set: (l: Tile[]) => void; onzine: () => void } = $props();
  let edit = $state(false);
  let picked = $state<string[]>([]);
  let dir = $state<string | null>(null);
  let adding = $state(false);
  let url = $state("");
  const folder = $derived(tiles.find((x) => x.id === dir));
  const known = $derived(new Set(tiles.flatMap((x) => (x.items ? x.items.map((s) => s.url) : [x.url]))));
  const offer = $derived([...new Map([...m.sim.bookmarks, ...m.top(9), ...m.sim.visits].map((x) => [x.url, { url: x.url, title: x.title }])).values()].filter((x) => !known.has(x.url)).slice(0, 8));
  // Sites and the folder of the first start follow the language of the interface.
  const label = (x: Tile) => (x.dir ? (/^(Справка|Reference)$/.test(x.dir) ? m.t("Справка", "Reference") : x.dir) : siteName(x.url!, x.title!));
  const siteName = (u: string, title: string) => { const k = PAGES.find((y) => y[0] === u); return k ? m.t(k[1], k[2]) : title; };
  const id = () => "t" + Date.now() + Math.random().toString(36).slice(2, 5);
  function tap(x: Tile) { if (edit) picked = picked.includes(x.id) ? picked.filter((p) => p !== x.id) : [...picked, x.id]; else if (x.items) dir = x.id; else m.go(x.url!); }
  function add(u: string, title?: string) { const v = u.trim().replace(/^https?:\/\//, ""); if (!v) return; const full = v.includes("/") ? v : v + "/"; set([...tiles, { id: id(), url: full, title: title ?? m.pageName(full) }]); adding = false; url = ""; }
  function drop() { set(tiles.filter((x) => !picked.includes(x.id))); picked = []; }
  function group() {
    const ids = picked, items = tiles.filter((x) => ids.includes(x.id)).flatMap((x) => x.items ?? [{ url: x.url!, title: x.title! }]);
    m.sim.prompt(m.t("Название папки", "Folder name"), m.t("Папка", "Folder"), (v) => { const at = tiles.findIndex((x) => ids.includes(x.id)), l = tiles.filter((x) => !ids.includes(x.id)); l.splice(at, 0, { id: id(), dir: v.trim() || m.t("Папка", "Folder"), items }); set(l); picked = []; edit = false; }, { title: m.t("В папку", "Move to a folder") });
  }
  function shift(d: number) { const i = tiles.findIndex((x) => x.id === picked[0]), j = i + d; if (i < 0 || j < 0 || j >= tiles.length) return; const l = [...tiles]; [l[i], l[j]] = [l[j], l[i]]; set(l); }
  function out(s: Site) { const l = folder!.items!.filter((x) => x.url !== s.url); set([...tiles.flatMap((x) => (x.id === dir ? (l.length ? [{ ...x, items: l }] : []) : [x])), { id: id(), ...s }]); if (!l.length) dir = null; }
</script>

<div class="dial">
  <div class="cap"><b>Speed Dial</b><button class="zn" onclick={onzine}><Icon name="newspaper" size="17px" />Webzine</button><button onclick={() => { edit = !edit; picked = []; }} class:on={edit} aria-pressed={edit}>{edit ? m.t("Готово", "Done") : m.t("Изменить", "Edit")}</button></div>
  <div class="grid">
    {#each tiles as x (x.id)}
      {@const f = x.url ? m.fav(x.url) : null}
      <button class="tile" class:pk={picked.includes(x.id)} use:hold={() => { edit = true; picked = [x.id]; }} onclick={() => tap(x)} aria-label={x.dir ? m.t("Папка", "Folder") + ": " + label(x) : label(x)}>
        {#if x.items}<span class="fd">{#each x.items.slice(0, 4) as s (s.url)}<i style:background={m.fav(s.url)?.color ?? "#777"}>{m.fav(s.url)?.letter ?? "W"}</i>{/each}</span>{:else}<span class="pic" style:--c={f?.color ?? "#6b7280"}>{f?.letter ?? (x.title?.[0] ?? "W").toUpperCase()}</span>{/if}
        <span class="nm">{label(x)}</span>{#if edit}<em>{#if picked.includes(x.id)}<Icon name="check" size="18px" />{/if}</em>{/if}
      </button>
    {/each}
    {#if !edit}<button class="tile plus" onclick={() => (adding = true)} aria-label={m.t("Добавить сайт", "Add a site")}><span class="pic"><Icon name="plus" size="34px" /></span><span class="nm">{m.t("Добавить", "Add")}</span></button>{/if}
  </div>
  {#if edit}<div class="tools"><button disabled={picked.length !== 1} onclick={() => shift(-1)} aria-label={m.t("Левее", "Move left")}><Icon name="arrow-left" size="22px" /></button><button disabled={picked.length !== 1} onclick={() => shift(1)} aria-label={m.t("Правее", "Move right")}><Icon name="arrow-right" size="22px" /></button><button disabled={picked.length < 2} onclick={group}><Icon name="folder" size="20px" />{m.t("В папку", "Folder")}</button><button disabled={!picked.length} onclick={drop}><Icon name="trash" size="20px" />{m.t("Удалить", "Delete")}</button></div>{/if}

  {#if folder}
    <button class="h-scrim" onclick={() => (dir = null)} aria-label={m.t("Закрыть папку", "Close the folder")}></button>
    <div class="h-dlg" role="dialog" aria-label={label(folder)}><h2>{label(folder)}</h2><div class="h-list">{#each folder.items! as s (s.url)}<div class="h-row"><button class="h-go" onclick={() => m.go(s.url)}><span class="h-fv" style:background={m.fav(s.url)?.color ?? "#777"}>{m.fav(s.url)?.letter ?? "W"}</span><span class="tx"><b>{siteName(s.url, s.title)}</b><small>{host(s.url)}</small></span></button><button class="h-x" onclick={() => out(s)} aria-label="{m.t('Вынуть из папки', 'Take out of the folder')}: {s.title}"><Icon name="sign-out" /></button></div>{/each}</div></div>
  {/if}
  {#if adding}
    <button class="h-scrim" onclick={() => (adding = false)} aria-label={m.t("Отмена", "Cancel")}></button>
    <div class="h-dlg" role="dialog" aria-label={m.t("Добавить сайт", "Add a site")}><h2>{m.t("Добавить сайт", "Add a site")}</h2>
      <form class="h-row" onsubmit={(e) => { e.preventDefault(); add(url); }}><input class="h-inp" bind:value={url} placeholder="wiki.ice/firefox" aria-label={m.t("Адрес", "Address")} autocapitalize="off" spellcheck="false" /><button class="h-btn pri" disabled={!url.trim()}>OK</button></form>
      <div class="h-list">{#each offer as s (s.url)}<button class="h-row" onclick={() => add(s.url, s.title)}><span class="h-fv" style:background={m.fav(s.url)?.color ?? "#777"}>{m.fav(s.url)?.letter ?? "W"}</span><span class="tx"><b>{s.title}</b><small>{host(s.url)}</small></span></button>{/each}</div></div>
  {/if}
</div>

<style>
  .dial { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; background: radial-gradient(rgba(0, 0, 0, .05) 1px, transparent 1.3px) 0 0 / 6px 6px, #ececea; color: #222; }
  .cap { flex: none; display: flex; align-items: center; gap: 8px; padding: 12px 12px 8px; } .cap b { flex: 1; font: 300 22px/1 var(--a-font); } .cap button { display: flex; align-items: center; gap: 6px; min-height: 36px; padding: 0 11px; border: 1px solid #c2c2be; border-radius: 2px; background: #f8f8f6; font-size: 14px; } .cap .on { background: var(--h-acc); border-color: transparent; color: #fff; }
  .grid { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); align-content: start; gap: 10px; padding: 2px 12px 70px; }
  .tile { position: relative; min-width: 0; padding: 0; border: 0; border-radius: 3px; background: #fff; box-shadow: 0 1px 3px rgba(0, 0, 0, .35); overflow: hidden; } .tile:active { filter: brightness(.9); } .pic, .fd { display: grid; place-items: center; height: 72px; background: linear-gradient(160deg, rgba(255, 255, 255, .25), transparent 60%), var(--c); color: #fff; font: 700 34px/1 var(--a-font); } .fd { grid-template-columns: 1fr 1fr; gap: 4px; padding: 8px 18px; background: #454a43; } .fd i { width: 100%; height: 26px; display: grid; place-items: center; border-radius: 2px; font: 700 14px/1 var(--a-font); }
  .nm { display: block; padding: 6px 6px 7px; font-size: 12.5px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .plus { background: transparent; box-shadow: inset 0 0 0 2px #c9c9c4; } .plus .pic { background: transparent; color: #a3a39d; } .plus .nm { color: #777; }
  .tile em { position: absolute; right: 5px; top: 5px; width: 24px; height: 24px; display: grid; place-items: center; background: rgba(255, 255, 255, .9); border: 2px solid #777; border-radius: 2px; color: #fff; } .pk em { background: var(--h-acc); border-color: #fff; } .pk { box-shadow: 0 0 0 3px var(--h-acc); }
  .tools { position: sticky; bottom: 0; z-index: 8; flex: none; display: flex; height: 52px; background: #3a3a3a; color: #fff; } .tools button { flex: 1; display: flex; align-items: center; justify-content: center; gap: 7px; border: 0; background: transparent; font-size: 14.5px; } .tools button:nth-child(-n + 2) { flex: .55; } .tools button:disabled { opacity: .35; } .tools button:active:not(:disabled) { background: var(--h-acc); }
  form .h-inp { flex: 1; min-width: 0; }
</style>
