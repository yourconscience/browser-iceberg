<!-- The start page: see-through tiles over a background picture; four icons at the bottom switch between most visited, favourites, Puffin World and the background. -->
<script lang="ts" module>
  export const SKIES: [string, string, string][] = [
    ["Фьорд", "Fjord", "radial-gradient(60% 34% at 22% 12%,#d5f4ff,transparent 70%),linear-gradient(163deg,transparent 0 52%,#f2fbff 52.3% 62%,transparent 62.3%),linear-gradient(200deg,transparent 0 56%,#4f8fb8 56.3%),linear-gradient(#4aa8dd,#16496f)"],
    ["Закат", "Sunset", "radial-gradient(34% 18% at 50% 58%,#fff1b8,transparent 70%),linear-gradient(176deg,transparent 0 64%,#25122f 64.3%),linear-gradient(#3b2667,#bc4f7a 46%,#ff9a56 62%,#48204d)"],
    ["Луг", "Meadow", "radial-gradient(40% 20% at 78% 14%,#fffbe0,transparent 70%),linear-gradient(172deg,transparent 0 60%,#3f8f3a 60.3%),linear-gradient(188deg,transparent 0 54%,#7cbf4b 54.3%),linear-gradient(#6fc3f3,#d9f1fb)"],
    ["Ночь", "Night", "radial-gradient(circle at 74% 16%,#fdf6d8 0 5%,transparent 5.5%),radial-gradient(circle at 20% 30%,#fff 0 1px,transparent 1.6px) 0 0/47px 61px,linear-gradient(170deg,transparent 0 70%,#05070f 70.3%),linear-gradient(#0a1030,#27406e)"],
    ["Дюны", "Dunes", "linear-gradient(168deg,transparent 0 58%,#c9874a 58.3%),linear-gradient(194deg,transparent 0 50%,#e2ab69 50.3%),linear-gradient(#f3d9a8,#f7b77a)"],
    ["Сияние", "Aurora", "linear-gradient(174deg,transparent 0 74%,#0b1c24 74.3%),radial-gradient(80% 22% at 30% 34%,rgba(95,255,180,.75),transparent 70%),radial-gradient(70% 18% at 76% 24%,rgba(120,160,255,.6),transparent 70%),linear-gradient(#041021,#0e3a4b)"],
    ["Бумага", "Paper", "repeating-linear-gradient(45deg,rgba(0,0,0,.025) 0 2px,transparent 2px 7px),linear-gradient(#f1ece1,#d9d2c2)"],
    ["Графит", "Graphite", "repeating-linear-gradient(90deg,rgba(255,255,255,.03) 0 1px,transparent 1px 5px),linear-gradient(#59616c,#2a2f36)"],
  ];
</script>
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import { host } from "../../oldphones/kit/pages";
  interface Props { m: Mob<any>; sky: number; photo: string; set: (p: { sky?: number; photo?: string }) => void; play: () => void }
  let { m, sky, photo, set, play }: Props = $props();
  let tab = $state<"top" | "fav" | "world" | "sky">("top");
  let edit = $state(false);
  const WORLD = $derived<{ name: string; icon: string; col: string; kind: string; act: () => void }[]>([
    { name: m.t("Рыбный дождь", "Fish rain"), icon: "game-controller", col: "#d9662b", kind: m.t("Игра", "Game"), act: play },
    { name: m.t("Энциклопедия", "Encyclopedia"), icon: "graduation-cap", col: "#3a6ea5", kind: m.t("Учёба", "Learning"), act: () => m.go("wiki.ice/") }, { name: m.t("Древо браузеров", "Family tree"), icon: "tree-structure", col: "#3b8f5a", kind: m.t("Учёба", "Learning"), act: () => m.go("wiki.ice/tree") },
    { name: m.t("Ведомости", "Gazette"), icon: "newspaper", col: "#8a5a2b", kind: m.t("Новости", "News"), act: () => m.go("news.ice/") }, { name: m.t("Тест", "Rendering test"), icon: "cpu", col: "#7a4fb5", kind: m.t("Инструмент", "Tool"), act: () => m.go("test.ice/") },
    { name: m.t("Ледоруб", "Icepick"), icon: "magnifying-glass", col: "#2f8f9d", kind: m.t("Поиск", "Search"), act: () => m.go("search.ice/") }, { name: m.t("Пингвин", "Penguin"), icon: "smiley-wink", col: "#1b2a8f", kind: m.t("Общение", "Social"), act: () => m.go("penguin.ice/") },
  ]);
  const TABS = $derived<[typeof tab, string, string][]>([["top", "clock-counter-clockwise", m.t("Частые", "Most visited")], ["fav", "heart", m.t("Избранное", "Favourites")], ["world", "globe-hemisphere-west", "Puffin World"], ["sky", "image", m.t("Фон", "Background")]]);
  /** An own picture, made small enough to be kept. */
  async function own(e: Event) {
    const f = (e.currentTarget as HTMLInputElement).files?.[0];
    if (!f) return;
    try {
      const b = await createImageBitmap(f), k = Math.min(1, 900 / Math.max(b.width, b.height)), c = document.createElement("canvas");
      c.width = Math.round(b.width * k); c.height = Math.round(b.height * k);
      c.getContext("2d")!.drawImage(b, 0, 0, c.width, c.height);
      set({ photo: c.toDataURL("image/jpeg", 0.7), sky: -1 });
    } catch { m.say(m.t("Этот файл не картинка", "This file is not a picture")); }
  }
</script>

<div class="st" style:--bg={sky < 0 && photo ? `url(${photo}) center / cover` : (SKIES[sky] ?? SKIES[0])[2]}>
  <div class="cap"><b>{TABS.find((x) => x[0] === tab)![2]}</b>{#if tab === "fav" && m.sim.bookmarks.length}<button class:on={edit} aria-pressed={edit} onclick={() => (edit = !edit)}>{edit ? m.t("Готово", "Done") : m.t("Изменить", "Edit")}</button>{/if}</div>
  <div class="sc">
    {#if tab === "top" || tab === "fav"}
      <div class="grid">{#each tab === "top" ? m.top(9) : m.sim.bookmarks as x (x.url)}<button class="tile" onclick={() => (edit && tab === "fav" ? m.sim.toggleBookmark(x.url) : m.go(x.url))} aria-label="{edit && tab === 'fav' ? m.t('Удалить', 'Delete') + ': ' : ''}{x.title}"><span style:background={m.fav(x.url)?.color ?? "#5b6470"}>{m.fav(x.url)?.letter ?? "W"}</span><b>{x.title}</b><small>{host(x.url)}</small>{#if edit && tab === "fav"}<em><Icon name="x" size="16px" /></em>{/if}</button>{:else}<p>{m.t("Нажмите сердечко в меню страницы.", "Tap the heart in a page's menu.")}</p>{/each}</div>
    {:else if tab === "world"}
      <div class="grid">{#each WORLD as x (x.name)}<button class="tile" onclick={x.act}><span style:background={x.col}><Icon name={x.icon} size="27px" /></span><b>{x.name}</b><small>{x.kind}</small></button>{/each}</div>
    {:else}
      <div class="grid skies">{#each SKIES as s, i (s[1])}<button class:on={sky === i} onclick={() => set({ sky: i })} aria-label={m.t(s[0], s[1])} style:background={s[2]}><b>{m.t(s[0], s[1])}</b></button>{/each}<label class:on={sky < 0} style:background={photo ? `url(${photo}) center / cover` : null}><Icon name="plus" size="26px" /><b>{m.t("Своя", "Your own")}</b><input type="file" accept="image/*" onchange={own} /></label></div>
    {/if}
  </div>
  <div class="row" role="tablist">{#each TABS as x (x[0])}<button role="tab" aria-selected={tab === x[0]} class:on={tab === x[0]} aria-label={x[2]} onclick={() => { tab = x[0]; edit = false; }}><Icon name={x[1]} size="26px" /></button>{/each}</div>
</div>

<style>
  .st { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: var(--bg); color: #fff; } .cap { flex: none; display: flex; align-items: center; justify-content: space-between; min-height: 48px; padding: 8px 14px 0; text-shadow: 0 1px 3px rgba(0, 0, 0, .7); } .cap b { font: 300 22px/1.2 var(--a-font); color: #fff; } .cap button { min-height: 36px; padding: 0 12px; border: 1px solid rgba(255, 255, 255, .6); border-radius: 2px; background: rgba(0, 0, 0, .35); color: #fff; font-size: 14px; } .cap .on { background: var(--h-acc); }
  .sc { flex: 1; min-height: 0; overflow-y: auto; } .grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 9px; padding: 6px 12px 14px; } .grid p { grid-column: 1 / -1; padding: 24px; text-align: center; }
  .tile { position: relative; display: grid; justify-items: center; align-content: center; gap: 3px; min-width: 0; height: 112px; padding: 8px 6px; border: 1px solid rgba(255, 255, 255, .28); border-radius: 3px; background: rgba(15, 22, 32, .48); color: #fff; } .tile:active { background: var(--h-acc); } .tile span { width: 46px; height: 46px; display: grid; place-items: center; border-radius: 6px; font: 700 23px/1 var(--a-font); margin-bottom: 3px; } .tile b, .tile small { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .tile b { font-weight: 400; font-size: 13px; } .tile small { font-size: 11.5px; opacity: .75; } .tile em { position: absolute; right: 4px; top: 4px; width: 24px; height: 24px; border-radius: 50%; display: grid; place-items: center; background: #cc3b30; }
  .skies > * { position: relative; display: grid; place-items: center; height: 104px; padding: 0; border: 2px solid rgba(255, 255, 255, .6); border-radius: 3px; background-color: rgba(15, 22, 32, .5); color: #fff; overflow: hidden; cursor: pointer; } .skies .on { border-color: var(--h-acc); box-shadow: 0 0 0 2px var(--h-acc); } .skies b { position: absolute; left: 0; right: 0; bottom: 0; padding: 3px; background: rgba(0, 0, 0, .5); color: #fff; font-weight: 400; font-size: 12.5px; text-align: center; } .skies input { position: absolute; inset: 0; opacity: 0; cursor: pointer; font-size: 0; }
  .row { flex: none; display: flex; height: 56px; background: rgba(12, 18, 27, .58); } .row button { flex: 1; border: 0; border-top: 3px solid transparent; background: transparent; color: #fff; display: grid; place-items: center; opacity: .75; } .row .on { opacity: 1; border-color: var(--h-acc); background: rgba(255, 255, 255, .12); } .row button:active { background: var(--h-acc); }
</style>
