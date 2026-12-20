<!--
  Safari's tab overview on iOS 26: two columns of live previews, the bar with plus, the switcher
  between Private, tabs and tab groups, and the blue check. Cards swipe away or close with the cross.
-->
<script lang="ts">
  import type { Sim, Tab } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { hostOf, copyText } from "$sim/skins/webkit/wk.svelte";
  import IosThumb from "./IosThumb.svelte";
  import IosFav from "./IosFav.svelte";
  import IosMenu, { type IosItem } from "./IosMenu.svelte";
  import { drag, hold, type TabSets } from "./phone.svelte";
  interface Props { sim: Sim; sets: TabSets; onclose: () => void; flash: (m: string) => void }
  let { sim, sets, onclose, flash }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let q = $state("");
  let menu = $state<"more" | "groups" | number | null>(null);
  let gone = $state<Record<number, number>>({});
  const title = (t: Tab) => (t.page?.kind === "newtab" ? T("Начальная страница", "Start Page") : t.title || hostOf(t.h[t.i] ?? ""));
  const shown = $derived(sim.tabs.map((t, i) => ({ t, i })).filter(({ t }) => !q || (title(t) + " " + t.h[t.i]).toLowerCase().includes(q.toLowerCase())));
  const cnt = $derived(sets.tabsOf(0).length);
  const N = (n: number) => T(n % 10 === 1 && n % 100 !== 11 ? `${n} вкладка` : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 > 20) ? `${n} вкладки` : `${n} вкладок`, n === 1 ? "1 Tab" : `${n} Tabs`);
  const heading = $derived(sets.priv ? T("Частные вкладки", "Private Tabs") : sets.set.kind === "group" ? sets.set.name : N(cnt));
  function pick(i: number) { sim.switchTab(i); onclose(); }
  function swipe(t: Tab) {
    return { axis: "x" as const, move: (d: number) => (gone[t.id] = Math.min(0, d)), end: (d: number, _a: "x" | "y", v: number) => {
      if (d < -70 || v < -0.6) { gone[t.id] = -420; setTimeout(() => { sim.closeTab(sim.tabs.findIndex((x) => x.id === t.id)); delete gone[t.id]; }, 180); } else gone[t.id] = 0;
    } };
  }
  function group(urls: string[]) {
    sim.prompt(T("Название", "Name"), "", (v) => { const i = sets.addGroup(v || T("Новая группа", "New Group"), urls); sets.to(i); }, { title: T("Новая группа вкладок", "New Tab Group") });
  }
  const closeAll = () => { const keep = sim.tabs.length; for (let k = 0; k < keep; k++) sim.closeTab(0); flash(T("Вкладки закрыты", "Tabs closed")); };
  const more = $derived<IosItem[]>([
    { label: T("Новая группа из этих вкладок", "New Group from These Tabs"), icon: "squares-four", act: () => group(sim.tabs.map((t) => t.h[t.i]).filter((u) => u !== "newtab")) },
    { label: T("Вернуть закрытую вкладку", "Reopen Closed Tab"), icon: "arrow-counter-clockwise", disabled: !sim.closed.length, act: () => sim.reopenClosed() },
    { label: T("Упорядочить по названию", "Arrange Tabs by Title"), icon: "sort-ascending", disabled: sim.tabs.length < 2, act: () => { const cur = sim.tab; sim.tabs = [...sim.tabs].sort((a, b) => title(a).localeCompare(title(b))); sim.ti = sim.tabs.findIndex((t) => t.id === cur.id); flash(T("Вкладки упорядочены", "Tabs arranged")); } },
    { label: "", sep: true },
    { label: T(`Закрыть все: ${sim.tabs.length}`, `Close All ${sim.tabs.length} Tabs`), icon: "x", danger: true, act: closeAll },
  ]);
  const groups = $derived<IosItem[]>([
    { label: T("Частный доступ", "Private"), icon: "lock-simple", checked: sets.priv, act: () => sets.toPrivate() },
    { label: N(cnt), icon: "device-mobile", checked: sets.cur === 0, act: () => sets.toMain() },
    ...sets.groups.map(({ s, i }) => ({ label: s.name, icon: "squares-four", note: N(sets.tabsOf(i).length), checked: sets.cur === i, act: () => sets.to(i) })),
    { label: "", sep: true },
    { label: T("Новая пустая группа", "New Empty Tab Group"), icon: "plus", act: () => group([]) },
    ...(sets.set.kind === "group" ? [{ label: T("Удалить группу", "Delete Tab Group"), icon: "trash", danger: true, act: () => sets.removeGroup(sets.cur) }] : []),
  ]);
  const cardMenu = (i: number): IosItem[] => {
    const t = sim.tabs[i];
    if (!t) return [];
    const url = t.h[t.i];
    return [
      { label: T("Скопировать ссылку", "Copy Link"), icon: "copy", disabled: url === "newtab", act: () => { copyText("http://" + url); flash(T("Ссылка скопирована", "Link copied")); } },
      { label: t.pinned ? T("Открепить вкладку", "Unpin Tab") : T("Закрепить вкладку", "Pin Tab"), icon: "push-pin", act: () => { t.pinned = !t.pinned; if (t.pinned) sim.moveTab(i, 0); } },
      { label: T("Дублировать", "Duplicate Tab"), icon: "copy", act: () => sim.duplicateTab(i) },
      { label: T("Переместить в группу", "Move to Tab Group"), icon: "arrow-right", items: [
        ...sets.list.map((s, j) => ({ s, j })).filter(({ s, j }) => j !== sets.cur && s.kind !== "private").map(({ s, j }) => ({ label: s.kind === "main" ? T("Вкладки", "Tabs") : s.name, icon: "squares-four", act: () => { sets.move(i, j); flash(T("Вкладка перемещена", "Tab moved")); } })),
        { label: T("Новая группа", "New Tab Group"), icon: "plus", act: () => group([url].filter((u) => u !== "newtab")) },
      ] },
      { label: "", sep: true },
      { label: T("Закрыть другие вкладки", "Close Other Tabs"), icon: "x-square", danger: true, disabled: sim.tabs.length < 2, act: () => { for (let j = sim.tabs.length - 1; j >= 0; j--) if (sim.tabs[j].id !== t.id) sim.closeTab(j); } },
      { label: T("Закрыть вкладку", "Close Tab"), icon: "x", danger: true, act: () => sim.closeTab(i) },
    ];
  };
</script>

<div class="ov" class:priv={sets.priv} role="dialog" aria-label={T("Обзор вкладок", "Tab Overview")}>
  <div class="scroll">
    <header><h1>{heading}</h1><button class="i26-glass i26-round" onclick={() => (menu = "more")} aria-label={T("Действия с вкладками", "Tab actions")}><Icon name="dots-three" size="24px" /></button></header>
    <label class="q"><Icon name="magnifying-glass" size="17px" /><input bind:value={q} placeholder={T("Поиск по вкладкам", "Search Tabs")} autocomplete="off" spellcheck="false" /></label>
    <div class="grid">
      {#each shown as { t, i } (t.id)}
        <div class="card" class:on={i === sim.ti} style:transform={gone[t.id] ? `translateX(${gone[t.id]}px)` : null} style:opacity={gone[t.id] ? 1 + gone[t.id] / 420 : 1}>
          <button class="pv" use:drag={swipe(t)} use:hold={() => (menu = i)} onclick={() => pick(i)} aria-label={title(t)}><IosThumb {sim} tab={t} dark={sim.dark || sets.priv} /></button>
          <button class="x" onclick={() => sim.closeTab(i)} aria-label={T("Закрыть вкладку", "Close Tab") + ": " + title(t)}><span><Icon name="x" size="13px" /></span></button>
          <span class="tt">{#if t.pinned}<Icon name="push-pin" size="13px" />{:else}<IosFav url={t.h[t.i]} size={16} />{/if}<em>{title(t)}</em></span>
        </div>
      {:else}<p class="none">{T("Таких вкладок нет", "No matching tabs")}</p>{/each}
    </div>
  </div>
  <footer>
    <button class="i26-glass i26-round" onclick={() => { sim.newTab(); onclose(); }} aria-label={T("Новая вкладка", "New Tab")}><Icon name="plus" size="24px" /></button>
    <div class="sw i26-glass" role="tablist">
      <button role="tab" aria-selected={sets.priv} onclick={() => sets.toPrivate()} aria-label={T("Частный доступ", "Private")}><Icon name="lock-simple" size="19px" /></button>
      <button role="tab" aria-selected={sets.cur === 0} onclick={() => sets.toMain()}>{N(cnt)}</button>
      <button role="tab" aria-selected={sets.set.kind === "group"} onclick={() => (menu = "groups")} aria-label={T("Группы вкладок", "Tab Groups")}>{#if sets.set.kind === "group"}<em>{sets.set.name}</em>{:else}<Icon name="squares-four" size="20px" />{/if}<Icon name="caret-down" size="11px" /></button>
    </div>
    <button class="i26-round i26-blue" onclick={onclose} aria-label={T("Готово", "Done")}><Icon name="check" size="22px" /></button>
  </footer>
  {#if menu === "more"}<IosMenu items={more} at="top:calc(var(--ios-top) + 56px);right:16px" origin="top right" width={300} onclose={() => (menu = null)} />
  {:else if menu === "groups"}<IosMenu items={groups} at="bottom:calc(var(--ios-bottom) + 58px);left:56px" origin="bottom center" onclose={() => (menu = null)} />
  {:else if typeof menu === "number"}<IosMenu items={cardMenu(menu)} at="top:28%;left:60px" origin="center" width={280} onclose={() => (menu = null)} />{/if}
</div>

<style>
  .ov { position: absolute; inset: 0; z-index: 30; background: color-mix(in srgb, var(--c-group) 78%, transparent); backdrop-filter: blur(40px); animation: f .22s; }
  @keyframes f { from { opacity: 0; } }
  .ov.priv { background: #161618; }
  .scroll { position: absolute; inset: 0; overflow: auto; scrollbar-width: none; padding: calc(var(--ios-top) + 4px) 16px calc(var(--ios-bottom) + 76px); }
  header { display: flex; align-items: center; justify-content: space-between; } h1 { margin: 0 4px; font: 700 30px/1.15 var(--ios-font); letter-spacing: -.02em; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } header .i26-round { width: 44px; height: 44px; }
  .q { display: flex; align-items: center; gap: 8px; height: 42px; margin: 12px 0 16px; padding: 0 14px; border-radius: 99px; background: var(--c-fill); color: var(--c-ink2); } .q input { flex: 1; min-width: 0; border: 0; background: none; color: var(--c-ink); outline: 0 !important; font-size: 16px; }
  .grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px 14px; }
  .card { position: relative; min-width: 0; transition: transform .18s, opacity .18s; animation: in .3s cubic-bezier(.2, .9, .3, 1); } @keyframes in { from { transform: scale(1.12); } }
  .pv { display: block; width: 100%; height: 222px; padding: 0; border: 0; border-radius: 22px; overflow: hidden; background: var(--c-bg); box-shadow: 0 0 0 .5px var(--c-sep), 0 8px 24px -8px rgba(0, 0, 0, .22); }
  .on .pv { box-shadow: 0 0 0 3px var(--c-blue), 0 8px 24px -8px rgba(0, 0, 0, .22); }
  .x { position: absolute; top: 0; right: 0; width: 44px; height: 44px; padding: 0; border: 0; background: none; display: grid; place-items: center; } .x span { width: 27px; height: 27px; border-radius: 50%; display: grid; place-items: center; background: rgba(120, 120, 128, .72); color: #fff; backdrop-filter: blur(8px); }
  .tt { display: flex; align-items: center; justify-content: center; gap: 6px; margin-top: 8px; font-size: 13px; } .tt em { font-style: normal; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .none { grid-column: span 2; text-align: center; color: var(--c-ink2); margin: 60px 0; }
  footer { position: absolute; left: 20px; right: 20px; bottom: var(--ios-bottom); display: flex; align-items: center; justify-content: space-between; gap: 10px; }
  .sw { flex: 0 1 auto; min-width: 0; display: flex; padding: 4px; border-radius: 99px; } .sw button { display: flex; align-items: center; justify-content: center; gap: 5px; min-width: 52px; height: 42px; padding: 0 14px; border: 0; border-radius: 99px; background: none; font-size: 15px !important; font-weight: 500 !important; white-space: nowrap; } .sw em { font-style: normal; max-width: 84px; overflow: hidden; text-overflow: ellipsis; } .sw [aria-selected="true"] { background: var(--c-fill); font-weight: 600 !important; }
</style>
