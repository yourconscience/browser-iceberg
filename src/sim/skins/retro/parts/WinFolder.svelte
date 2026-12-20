<!--
  A folder window: 95 has a menu, icons and a status bar; XP adds the address bar and the blue task
  pane; 7 the breadcrumb bar, the navigation pane and the details strip. Opens folders, programs,
  saved pages and documents; files can be deleted to the Recycle Bin and restored from it.
-->
<script lang="ts">
  import type { WinShell, Entry } from "../win.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, type Menu } from "$sim/parts/menus";
  import { os, type Aux } from "../os.svelte";

  let { win, w, compact }: { win: WinShell; w: Aux; compact: boolean } = $props();
  const t = (ru: string, en: string) => win.t(ru, en);
  // svelte-ignore state_referenced_locally
  let key = $state<string>(w.data.key);
  let past = $state<string[]>([]);
  let fut = $state<string[]>([]);
  let sel = $state("");
  let view = $state<"icons" | "list" | "details">("icons");
  let bar = $state(true);
  const list = $derived(win.entries(key));
  const cur = $derived(list.find((e) => e.id === sel));
  const up = $derived(win.parent(key));
  function show(k: string) { key = k; sel = ""; const x = os.win(w.id); if (x) { x.title = win.folderName(k); x.icon = win.folderIcon(k); x.data.key = k; } }
  function nav(k: string) { past.push(key); fut = []; show(k); }
  function back() { const k = past.pop(); if (k) { fut.push(key); show(k); } }
  function fwd() { const k = fut.pop(); if (k) { past.push(key); show(k); } }
  function open(e: Entry) { if (e.id.startsWith("dir:")) nav(e.id.slice(4)); else e.open(); }
  const pick = (e: Entry) => { if (compact || sel === e.id && matchMedia("(pointer: coarse)").matches) open(e); else sel = e.id; };
  const del = () => { cur?.del?.(); sel = ""; };
  const showProps = (e?: Entry) => win.open("props", e ? { name: e.name, type: e.type, size: e.size, icon: e.icon, where: e.info ?? win.path(key) } : { name: win.folderName(key), type: t("Папка", "Folder"), icon: win.folderIcon(key), where: win.path(key), size: `${list.length} ${t("объектов", "objects")}` });
  const menus = $derived<Menu[]>([
    { label: t("Файл", "File"), items: [
      { label: key === "bin" ? t("Восстановить", "Restore") : t("Открыть", "Open"), act: () => cur && open(cur), disabled: !cur },
      ...(key === "bin" ? [{ label: t("Очистить корзину", "Empty Recycle Bin"), act: () => win.emptyBin(), disabled: !list.length }] : [{ label: t("Удалить", "Delete"), act: del, disabled: !cur?.del }]),
      { label: t("Свойства", "Properties"), act: () => showProps(cur) }, SEP,
      { label: t("Закрыть", "Close"), act: () => os.close(w.id) },
    ] },
    { label: t("Вид", "View"), items: [
      { label: t("Крупные значки", "Large Icons"), checked: view === "icons", act: () => (view = "icons") }, { label: t("Список", "List"), checked: view === "list", act: () => (view = "list") }, { label: t("Таблица", "Details"), checked: view === "details", act: () => (view = "details") }, SEP,
      { label: t("Строка состояния", "Status Bar"), checked: bar, act: () => (bar = !bar) },
    ] },
    { label: t("Переход", "Go"), items: [
      { label: t("Назад", "Back"), act: back, disabled: !past.length }, { label: t("Вперёд", "Forward"), act: fwd, disabled: !fut.length }, { label: t("Вверх", "Up One Level"), act: () => up && nav(up), disabled: !up }, SEP,
      ...["computer", "docs", "net", "control", "bin"].map((k) => ({ label: win.folderName(k), checked: k === key, act: () => k !== key && nav(k) })),
    ] },
    { label: t("Справка", "Help"), items: [{ label: t("Вызов справки", "Help Topics"), act: () => win.open("help") }, SEP, { label: t("О программе Windows", "About Windows"), act: () => win.open("about") }] },
  ]);
  const places = $derived(["computer", "docs", "net", "control", "bin"].filter((k) => k !== key));
</script>

<div class="fw k-{win.kind}">
  {#if win.kind === "w7"}
    <div class="w7nav">
      <button class="orb" disabled={!past.length} onclick={back} aria-label={t("Назад", "Back")}><svg viewBox="0 0 16 16"><path d="M9 3L4 8l5 5M4.500 8H13" /></svg></button>
      <button class="orb" disabled={!fut.length} onclick={fwd} aria-label={t("Вперёд", "Forward")}><svg viewBox="0 0 16 16"><path d="M7 3l5 5-5 5M11.500 8H3" /></svg></button>
      <div class="crumbs">{@html win.folderIcon(key)}<button onclick={() => key !== "computer" && nav("computer")} disabled={key === "computer"}>{win.folderName("computer")}</button>{#if key !== "computer"}<i>▸</i><span>{win.folderName(key)}</span>{/if}</div>
    </div>
  {/if}
  <MenuBar {menus} />
  {#if win.kind === "xp"}
    <div class="xptools">
      <button disabled={!past.length} onclick={back}><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#3da63a" stroke="#1c6a1a"/><path d="M11 5l-5 5 5 5M6.500 10H15" fill="none" stroke="#fff" stroke-width="2.200"/></svg>{t("Назад", "Back")}</button>
      <button disabled={!fut.length} onclick={fwd} aria-label={t("Вперёд", "Forward")}><svg viewBox="0 0 20 20"><circle cx="10" cy="10" r="9" fill="#3da63a" stroke="#1c6a1a"/><path d="M9 5l5 5-5 5M13.500 10H5" fill="none" stroke="#fff" stroke-width="2.200"/></svg></button>
      <button disabled={!up} onclick={() => up && nav(up)} aria-label={t("Вверх", "Up")}><svg viewBox="0 0 20 20"><path d="M2 6h6l1.500 2H18v9H2z" fill="#ffd560" stroke="#a87512"/><path d="M10 15V9M7.500 11.500L10 9l2.500 2.500" fill="none" stroke="#1c7a1a" stroke-width="1.800"/></svg></button>
      <button onclick={() => win.open("find")}>{@html win.icons.find}{t("Поиск", "Search")}</button>
    </div>
    <div class="xpaddr"><span>{t("Адрес", "Address")}</span><span class="f">{@html win.folderIcon(key)}{win.path(key)}</span></div>
  {/if}
  <div class="mid">
    {#if win.kind === "xp" && !compact}
      <div class="task">
        <div class="tp"><b>{key === "bin" ? t("Задачи корзины", "Recycle Bin Tasks") : t("Задачи для файлов и папок", "File and Folder Tasks")}</b>
          {#if key === "bin"}<button disabled={!list.length} onclick={() => win.emptyBin()}>{@html win.icons.bin}{t("Очистить корзину", "Empty the Recycle Bin")}</button>
          {:else}<button disabled={!cur} onclick={() => cur && open(cur)}>{@html win.icons.folder}{t("Открыть", "Open this item")}</button><button disabled={!cur?.del} onclick={del}>{@html win.icons.bin}{t("Удалить", "Delete this file")}</button>{/if}
        </div>
        <div class="tp"><b>{t("Другие места", "Other Places")}</b>{#each places as k (k)}<button onclick={() => nav(k)}>{@html win.folderIcon(k)}{win.folderName(k)}</button>{/each}</div>
        <div class="tp"><b>{t("Подробно", "Details")}</b><p><strong>{cur?.name ?? win.folderName(key)}</strong><br />{cur?.type ?? t("Папка", "Folder")}{#if cur?.info}<br />{cur.info}{/if}</p></div>
      </div>
    {:else if win.kind === "w7" && !compact}
      <div class="nav">{#each ["docs", "computer", "c", "net", "control", "bin"] as k (k)}<button class:on={k === key} onclick={() => k !== key && nav(k)} disabled={k === key}>{@html win.folderIcon(k)}<span>{win.folderName(k)}</span></button>{/each}</div>
    {/if}
    <div class="list v-{view} {win.kind === 'w95' ? 'w95-sunken' : ''} {win.kind}-sb" role="listbox" tabindex="-1" aria-label={win.folderName(key)} onpointerdown={(e) => { if (e.target === e.currentTarget) sel = ""; }}>
      {#if view === "details" && list.length}<div class="dh"><span>{t("Имя", "Name")}</span><span>{t("Размер", "Size")}</span><span>{t("Тип", "Type")}</span></div>{/if}
      {#each list as e (e.id)}
        <button class="e" class:sel={sel === e.id} role="option" aria-selected={sel === e.id} title={e.info} onclick={() => pick(e)} ondblclick={() => !compact && open(e)} onkeydown={(ev) => { if (ev.key === "Enter") { ev.preventDefault(); ev.stopPropagation(); open(e); } if (ev.key === "Delete" && e.del) { ev.stopPropagation(); e.del(); } }}
          oncontextmenu={(ev) => { ev.preventDefault(); ev.stopPropagation(); sel = e.id; showProps(e); }}>
          <span class="ei">{@html e.icon}</span><span class="en">{e.name}</span>{#if view === "details"}<span>{e.size ?? ""}</span><span>{e.type}</span>{/if}
        </button>
      {:else}
        <p class="none">{key === "bin" ? t("Корзина пуста.", "The Recycle Bin is empty.") : t("Здесь нет файлов.", "There are no files here.")}</p>
      {/each}
    </div>
  </div>
  {#if bar}
    <div class="st">{#if win.kind === "w7"}<span class="big">{@html cur?.icon ?? win.folderIcon(key)}</span>{/if}<span>{cur ? `${cur.name}, ${cur.type}` : `${t("Объектов", "Objects")}: ${list.length}`}</span>{#if cur?.info && win.kind !== "w95"}<span class="dim">{cur.info}</span>{/if}</div>
  {/if}
</div>

<style>
  .fw { flex: 1; min-height: 0; display: flex; flex-direction: column; }
  .mid { flex: 1; min-height: 0; display: flex; }
  .list { flex: 1; min-width: 0; background: #fff; color: #000; overflow: auto; padding: 8px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 6px; }
  .e { border: 0; background: transparent; color: inherit; font: inherit; cursor: default; text-align: left; padding: 2px; }
  .ei :global(svg), .ei :global(.w-mk) { width: 32px; height: 32px; display: grid; }
  .v-icons .e { width: 82px; display: flex; flex-direction: column; align-items: center; gap: 4px; text-align: center; }
  .v-icons .en { max-height: 42px; overflow: hidden; padding: 1px 3px; overflow-wrap: anywhere; }
  .v-list { flex-direction: column; flex-wrap: nowrap; gap: 0; } .v-details { flex-direction: column; flex-wrap: nowrap; gap: 0; }
  .v-list .e, .v-details .e { display: flex; align-items: center; gap: 5px; }
  .v-list .ei :global(svg), .v-details .ei :global(svg), .v-list .ei :global(.w-mk), .v-details .ei :global(.w-mk) { width: 16px; height: 16px; font-size: 9px; }
  .v-details .e, .dh { display: grid; grid-template-columns: 18px 1fr 60px 130px; } .dh { grid-template-columns: 1fr 60px 130px; padding: 1px 4px; background: #d8d4c8; margin-bottom: 3px; }
  .e.sel .en { background: #000080; color: #fff; } .k-xp .e.sel .en { background: #316ac5; } .k-w7 .e.sel { background: linear-gradient(#ebf4fe, #cfe4fe); border-radius: 3px; box-shadow: inset 0 0 0 1px #84acdd; } .k-w7 .e.sel .en { background: none; color: #000; } .k-w7 .e:hover:not(.sel) { background: #f1f7fe; box-shadow: inset 0 0 0 1px #d0e4fb; border-radius: 3px; }
  .none { margin: 20px auto; color: #707070; }
  .st { display: flex; align-items: center; gap: 10px; padding: 3px 6px; min-height: 18px; } .k-w95 .st { box-shadow: inset 1px 1px #808080, inset -1px -1px #fff; margin-top: 2px; }
  .k-w7 .st { background: linear-gradient(#f1f5fb, #dfe9f5); border-top: 1px solid #c9d6e6; padding: 8px 12px; flex-wrap: wrap; } .big :global(svg), .big :global(.w-mk) { width: 32px; height: 32px; display: block; } .dim { color: #5a6b80; }
  .xptools { display: flex; gap: 2px; padding: 3px 6px; border-top: 1px solid #fff; border-bottom: 1px solid #d0ccba; }
  .xptools button { display: flex; align-items: center; gap: 5px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; padding: 3px 6px; cursor: default; } .xptools button:hover:not(:disabled) { border-color: #cecbb9; background: #f7f6f0; } .xptools button:disabled { color: #a1a192; } .xptools button:disabled svg { filter: grayscale(1); opacity: .5; } .xptools :global(svg) { width: 22px; height: 22px; }
  .xpaddr { display: flex; align-items: center; gap: 6px; padding: 3px 6px; color: #6b6b5c; } .xpaddr .f { flex: 1; display: flex; align-items: center; gap: 5px; background: #fff; border: 1px solid #7f9db9; padding: 2px 4px; color: #000; } .xpaddr :global(svg) { width: 16px; height: 16px; }
  .task { width: 176px; flex: none; overflow: auto; padding: 10px; background: linear-gradient(#7ba2e7, #6375d6); display: flex; flex-direction: column; gap: 10px; }
  .tp { background: #d6dff7; border-radius: 6px 6px 0 0; overflow: hidden; display: flex; flex-direction: column; padding-bottom: 6px; } .tp b { padding: 5px 10px; background: linear-gradient(90deg, #fff, #c6d3f7); color: #215dc6; margin-bottom: 4px; }
  .tp button { display: flex; align-items: center; gap: 6px; border: 0; background: none; font: inherit; color: #215dc6; padding: 3px 10px; text-align: left; cursor: pointer; } .tp button:hover:not(:disabled) { text-decoration: underline; color: #428eff; } .tp button:disabled { color: #8d9cc4; cursor: default; } .tp :global(svg) { width: 16px; height: 16px; flex: none; } .tp p { margin: 2px 10px; overflow-wrap: anywhere; }
  .w7nav { display: flex; align-items: center; gap: 4px; padding: 6px 8px; background: linear-gradient(#dce9f7, #c3d7ee); }
  .orb { width: 26px; height: 26px; border-radius: 50%; border: 1px solid #3c6ea8; padding: 4px; background: linear-gradient(#a8d0f5, #3a80c8 50%, #1f62a8 51%, #4fa3e0); cursor: default; } .orb:disabled { filter: grayscale(.8); opacity: .5; } .orb svg { width: 100%; height: 100%; display: block; fill: none; stroke: #fff; stroke-width: 2; }
  .crumbs { flex: 1; display: flex; align-items: center; gap: 5px; background: #fff; border: 1px solid #8ba4c3; padding: 3px 6px; min-height: 16px; } .crumbs :global(svg) { width: 16px; height: 16px; } .crumbs button { border: 0; background: none; padding: 0 3px; font: inherit; cursor: default; color: #000; } .crumbs button:hover:not(:disabled) { background: #cfe4fe; } .crumbs i { font-style: normal; font-size: 9px; }
  .nav { width: 150px; flex: none; background: #fff; border-right: 1px solid #d9e3ef; padding: 10px 6px; display: flex; flex-direction: column; gap: 1px; } .nav button { display: flex; align-items: center; gap: 6px; border: 1px solid transparent; border-radius: 3px; background: none; font: inherit; padding: 3px 6px; text-align: left; cursor: default; color: #1e3287; } .nav button:hover:not(:disabled) { background: #e8f2fe; border-color: #c4dcf8; } .nav button.on { background: linear-gradient(#f2f8ff, #d5e7fb); border-color: #a9cbf0; } .nav :global(svg) { width: 16px; height: 16px; }
  :global(.compact) .v-icons .e { width: 92px; min-height: 76px; } :global(.compact) .v-list .e, :global(.compact) .v-details .e { min-height: 40px; }
</style>
