<!--
  One view of Konqueror. A window has one per tab, two when split. Depending on the address it is the
  KHTML page area, a folder in one of four view modes, an embedded viewer for a text, picture or
  sound, a manual page, the trash, the list of disks, the settings modules or the start page.
-->
<script lang="ts">
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { play, type SoundName } from "$lib/audio";
  import Viewport from "$sim/Viewport.svelte";
  import { os } from "$sim/skins/retro/os.svelte";
  import type { WkItem } from "../WkMenu.svelte";
  import KIcon from "./KIcon.svelte";
  import { KdeFs, HOME, MAN, ART, iconOf, sizeOf, humanSize, dateOf, perms, kindOf, type FNode } from "./fs.svelte";
  import { pathOf } from "./addr";

  export type ViewMode = "icon" | "column" | "detail" | "tree";
  interface Props {
    v: Sim; main: Sim; fs: KdeFs; mode: ViewMode; isize: number; hidden: boolean; sort: "name" | "size" | "date";
    go: (url: string) => void; sel: string[]; onsel: (s: string[]) => void; onmenu: (e: MouseEvent, items: WkItem[]) => void; folderMenu: () => WkItem[]; fileMenu: (path: string, n: FNode) => WkItem[]; oninfo: (path: string, n: FNode) => void; compact: boolean;
  }
  let { v, main, fs, mode, isize, hidden, sort, go, sel, onsel, onmenu, folderMenu, fileMenu, oninfo, compact }: Props = $props();
  const T = (ru: string, en: string) => main.t(ru, en);
  const url = $derived(v.url);
  const shown = $derived(v.page ? url : "");
  const path = $derived(pathOf(url));
  const node = $derived(path !== null ? fs.get(path) : null);
  const order = (l: FNode[]) => (sort === "name" ? l : [...l].sort((a, b) => +(b.type === "dir") - +(a.type === "dir") || (sort === "size" ? sizeOf(b) - sizeOf(a) : a.age - b.age)));
  const items = $derived(node?.type === "dir" ? order(fs.list(path!, hidden)) : []);
  let expanded = $state<Record<string, boolean>>({});
  const rows = $derived.by(() => {
    const out: { n: FNode; p: string; d: number }[] = [];
    const walk = (dir: string, d: number) => { for (const n of order(fs.list(dir, hidden))) { const p = fs.join(dir, n.name); out.push({ n, p, d }); if (mode === "tree" && n.type === "dir" && expanded[p]) walk(p, d + 1); } };
    if (node?.type === "dir" && (mode === "detail" || mode === "tree")) walk(fs.real(path!), 0);
    return out;
  });

  function open(n: FNode, p: string, e?: MouseEvent) {
    if (e && (e.ctrlKey || e.metaKey)) { onsel(sel.includes(p) ? sel.filter((x) => x !== p) : [...sel, p]); return; }
    main.sound("click-retro");
    onsel([]);
    if (n.type === "link") go(n.url!);
    else if (n.type === "bin") {
      const run: Record<string, string> = { kcalc: "run:kcalc", konsole: "run:konsole", kwrite: "run:kwrite", bash: "run:konsole", man: "" };
      if (n.name === "konqueror" || n.name === "kfmclient") go("about:konqueror"); else if (n.name === "man") go("man:"); else if (run[n.name]) os.ask = run[n.name]; else oninfo(p, n);
    } else go("file:" + p);
  }
  function ctxFile(e: MouseEvent, n: FNode, p: string) { e.preventDefault(); e.stopPropagation(); if (!sel.includes(p)) onsel([p]); onmenu(e, fileMenu(p, n)); }

  // ---------- sound viewer ----------
  let playing = $state(false);
  let pos = $state(0);
  const LEN: Record<string, number> = { modem: 4, whoosh: 2, chime: 2 };
  function toggle(art: string) {
    if (playing) { playing = false; return; }
    playing = true; pos = 0;
    play(art as SoundName);
  }
  $effect(() => { if (!playing) return; const t = setInterval(() => untrack(() => { pos += 0.1; if (pos >= (LEN[node?.art ?? ""] ?? 2)) { playing = false; pos = 0; } }), 100); return () => clearInterval(t); });
  $effect(() => { url; untrack(() => { playing = false; pos = 0; zoom = 1; }); });
  let zoom = $state(1);

  // ---------- settings:/ ----------
  const MODS = $derived<[string, string, string][]>([["control", "settings", T("Центр управления KDE", "KDE Control Centre")], ["config", "konqueror", T("Настройка Konqueror", "Configure Konqueror")], ["find", "find", T("Поиск файлов", "Find Files")]]);
  let fishOk = $state(false);
</script>

{#snippet name(n: FNode)}{n.name.replace(/\.desktop$/, "")}{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions, a11y_click_events_have_key_events -->
<div class="kv" oncontextmenu={(e) => { if (e.defaultPrevented) return; e.preventDefault(); onmenu(e, node?.type === "dir" ? folderMenu() : []); }}>
  {#if shown === "about:konqueror"}
    <div class="intro">
      <header><KIcon name="konqueror" size={64} /><div><h1>Konqueror</h1><p>{T("Веб-браузер, файловый менеджер и просмотрщик всего подряд", "Web browser, file manager and viewer of just about anything")}</p></div></header>
      <div class="ig">
        {#each [["folder-home", "file:" + HOME, T("Личная папка", "Home Folder"), T("Ваши документы, картинки и музыка", "Your documents, pictures and music")], ["globe", "home.ice", T("Льдина", "The Floe"), T("Стартовая страница сети", "The start page of the network")], ["hdd", "media:/", T("Диски", "Storage Media"), T("Жёсткий диск и съёмные носители", "The hard disk and removable media")], ["trash", "trash:/", T("Корзина", "Trash"), T("Посмотреть и вернуть удалённое", "Browse and restore deleted files")], ["text", "man:", T("Справочные страницы", "Manual Pages"), T("Описания команд, в браузере", "Command reference, inside the browser")], ["settings", "settings:/", T("Настройки", "Settings"), T("Настройка рабочего стола", "Desktop configuration")]] as [ic, u, t, d] (u)}
          <button onclick={() => go(u)}><KIcon name={ic} size={40} /><span><b>{t}</b><small>{d}</small></span></button>
        {/each}
      </div>
      <p class="next"><button onclick={() => go("about:konqueror/tips")}>{T("Дальше: чем Konqueror отличается от других", "Next: what makes Konqueror different")} ▸</button></p>
    </div>
  {:else if shown === "about:konqueror/tips"}
    <div class="intro">
      <header><KIcon name="info" size={56} /><div><h1>{T("Советы", "Tips")}</h1><p>{T("Всё это можно попробовать прямо здесь", "Try every one of these right here")}</p></div></header>
      <ul class="tips">
        <li><button onclick={() => go("gg:netscape")}>gg:netscape</button> {T("ищет в Ледорубе прямо из адресной строки", "searches Icepick straight from the location bar")}</li>
        <li><button onclick={() => go("wp:safari")}>wp:safari</button> {T("открывает статью энциклопедии", "opens an encyclopedia article")}</li>
        <li><button onclick={() => go("man:ls")}>man:ls</button> {T("показывает справочную страницу команды", "shows the manual page of a command")}</li>
        <li><button onclick={() => go("fish://floe/")}>fish://floe/</button> {T("открывает файлы другого компьютера по SSH", "opens files on another computer over SSH")}</li>
        <li><button onclick={() => go("file:/etc")}>file:/etc</button> {T("показывает папки и файлы этого компьютера", "shows folders and files of this computer")}</li>
        <li>{T("Ctrl+Shift+L делит окно пополам: слева сеть, справа файлы.", "Ctrl+Shift+L splits the window: the web on the left, files on the right.")}</li>
        <li>{T("Профили в меню «Настройка» меняют весь вид окна разом.", "Profiles in the Settings menu change the whole window at once.")}</li>
      </ul>
      <p class="next"><button onclick={() => go("about:konqueror")}>◂ {T("Назад к началу", "Back to the start")}</button></p>
    </div>
  {:else if path !== null && shown}
    {#if !node}
      <div class="err"><KIcon name="stop" size={48} /><div><h2>{T("Файл или папка не найдены", "The file or folder does not exist")}</h2><p>{path}</p><button class="kbtn" onclick={() => go("file:" + HOME)}><KIcon name="folder-home" size={18} />{T("Личная папка", "Home Folder")}</button></div></div>
    {:else if node.type === "dir"}
      {#if mode === "icon" || mode === "column"}
        <div class="fv {mode}" style:--is="{isize}px" onclick={(e) => { if (e.target === e.currentTarget) onsel([]); }}>
          {#each items as n (n.name)}
            {@const p = fs.join(fs.real(path), n.name)}
            <button class="fi" class:on={sel.includes(p)} class:cut={fs.clip?.cut && fs.clip.path === p} class:hid={n.name.startsWith(".")} onclick={(e) => open(n, p, e)} oncontextmenu={(e) => ctxFile(e, n, p)} title="{n.name}, {kindOf(n, T)}">
              {#if n.type === "image" && mode === "icon"}<svg class="pv" viewBox="0 0 320 200" style:width="{isize * 1.25}px" aria-hidden="true">{@html ART[n.art ?? "berg"]}</svg>{:else}<KIcon name={iconOf(n, p)} size={mode === "icon" ? isize : 18} />{/if}
              <span>{@render name(n)}</span>
            </button>
          {:else}<p class="empty">{T("Папка пуста. Правый щелчок: создать файл или папку.", "This folder is empty. Right click to create a file or a folder.")}</p>{/each}
        </div>
      {:else}
        <div class="dt">
          <table>
            <thead><tr><th>{T("Имя", "Name")}</th><th>{T("Размер", "Size")}</th><th>{T("Тип", "File Type")}</th><th>{T("Изменён", "Modified")}</th><th>{T("Права", "Permissions")}</th><th>{T("Владелец", "Owner")}</th></tr></thead>
            <tbody>
              {#each rows as r (r.p)}
                <tr class:on={sel.includes(r.p)} oncontextmenu={(e) => ctxFile(e, r.n, r.p)}>
                  <td style:padding-left="{4 + r.d * 18}px"><span class="nm">{#if mode === "tree"}{#if r.n.type === "dir"}<button class="pm" onclick={() => (expanded[r.p] = !expanded[r.p])} aria-label={expanded[r.p] ? T("Свернуть", "Collapse") : T("Развернуть", "Expand")}>{expanded[r.p] ? "-" : "+"}</button>{:else}<i class="pm0"></i>{/if}{/if}<button class="lk" onclick={(e) => open(r.n, r.p, e)}><KIcon name={iconOf(r.n, r.p)} size={18} />{@render name(r.n)}</button></span></td>
                  <td class="num">{r.n.type === "dir" ? "" : humanSize(sizeOf(r.n), T)}</td><td>{kindOf(r.n, T)}</td><td>{dateOf(r.n, main.year)}</td><td class="mono">{perms(r.n)}</td><td>{r.n.root ? "root" : "penguin"}</td>
                </tr>
              {/each}
            </tbody>
          </table>
        </div>
      {/if}
    {:else if node.type === "text"}
      <div class="part"><button class="kbtn" onclick={() => (os.ask = "kwrite:" + fs.real(path))}><KIcon name="kwrite" size={18} />{T("Править в KWrite", "Edit in KWrite")}</button><span>{humanSize(sizeOf(node), T)}, {T("строк", "lines")}: {(node.text ?? "").split("\n").length}</span></div>
      <div class="txt"><pre class="ln" aria-hidden="true">{(node.text ?? "").split("\n").map((_, i) => i + 1).join("\n")}</pre><pre>{node.text}</pre></div>
    {:else if node.type === "image"}
      <div class="part"><button class="kbtn" onclick={() => (zoom = Math.min(3, zoom * 1.25))}><KIcon name="zoom-in" size={18} />{T("Крупнее", "Zoom In")}</button><button class="kbtn" onclick={() => (zoom = Math.max(.3, zoom / 1.25))}><KIcon name="zoom-out" size={18} />{T("Мельче", "Zoom Out")}</button><span>640 x 400, {Math.round(zoom * 100)}%</span></div>
      <div class="pic"><svg viewBox="0 0 320 200" style:width="{640 * zoom}px">{@html ART[node.art ?? "berg"]}</svg></div>
    {:else if node.type === "audio"}
      {@const len = LEN[node.art ?? ""] ?? 2}
      <div class="aud"><KIcon name="audio" size={72} /><h2>{node.name}</h2>
        <div class="bar"><i style:width="{(pos / len) * 100}%"></i></div>
        <div class="ctl"><button class="kbtn" onclick={() => toggle(node.art ?? "chime")}>{playing ? "■ " + T("Стоп", "Stop") : "▶ " + T("Слушать", "Play")}</button><span>0:{String(Math.floor(pos)).padStart(2, "0")} / 0:{String(len).padStart(2, "0")}</span></div>
      </div>
    {/if}
  {:else if shown.startsWith("about:man:")}
    {@const key = shown.slice(10)}
    <div class="man">
      {#if MAN[key]}
        <p class="mh"><b>{key.toUpperCase()}(1)</b><b>{key.toUpperCase()}(1)</b></p>
        {#each MAN[key][main.lang] as [h, t], i (i)}<h2>{h}</h2><pre>{t}</pre>{/each}
        <p><button class="al" onclick={() => go("man:")}>{T("Все страницы", "Index of pages")}</button></p>
      {:else}
        <h1>{T("Справочные страницы UNIX", "UNIX Manual Index")}</h1>
        {#if key && key !== "/"}<p class="bad">{T(`Страницы «${key}» нет.`, `No man page matching to ${key} found.`)}</p>{/if}
        <h2>{T("Раздел 1: команды", "Section 1: user commands")}</h2>
        <dl>{#each Object.entries(MAN) as [k, m] (k)}<dt><button class="al" onclick={() => go("man:" + k)}>{k}</button></dt><dd>{m.brief[main.lang === "ru" ? 0 : 1]}</dd>{/each}</dl>
      {/if}
    </div>
  {:else if shown.startsWith("about:trash:")}
    <div class="part"><button class="kbtn" disabled={!fs.trash.length} onclick={() => main.confirm(T("Удалить всё из корзины насовсем?", "Permanently delete everything in the trash?"), () => fs.empty(), { title: T("Очистить корзину", "Empty Trash"), icon: "warn" })}><KIcon name="trash" size={18} />{T("Очистить корзину", "Empty Trash")}</button><span>{T("Объектов", "Items")}: {fs.trash.length}</span></div>
    <div class="dt"><table><thead><tr><th>{T("Имя", "Name")}</th><th>{T("Где лежал", "Original Path")}</th><th></th></tr></thead><tbody>
      {#each fs.trash as t, i (t.node.name + i)}<tr><td><span class="nm"><KIcon name={iconOf(t.node)} size={18} />{t.node.name}</span></td><td>{t.from}</td><td><button class="kbtn sm" onclick={() => fs.restore(i)}>{T("Восстановить", "Restore")}</button></td></tr>
      {:else}<tr><td colspan="3" class="empty">{T("Корзина пуста.", "The trash is empty.")}</td></tr>{/each}
    </tbody></table></div>
  {:else if shown.startsWith("about:media:") || shown.startsWith("about:system:")}
    <div class="fv icon" style:--is="48px">
      {#each [["hdd", "/", T("Жёсткий диск (hda1)", "Hard Disk (hda1)")], ["folder-home", HOME, T("Личная папка", "Home Folder")], ["cdrom", "/media/cdrom", T("Компакт-диск", "CD-ROM")], ["floppy", "/media/floppy", T("Дискета", "Floppy")]] as [ic, p, l] (p)}<button class="fi" onclick={() => go("file:" + p)}><KIcon name={ic} size={48} /><span>{l}</span></button>{/each}
      <button class="fi" onclick={() => go("trash:/")}><KIcon name={fs.trash.length ? "trash-full" : "trash"} size={48} /><span>{T("Корзина", "Trash")}</span></button>
    </div>
  {:else if shown.startsWith("about:settings:")}
    <div class="fv icon" style:--is="48px">{#each MODS as [k, ic, l] (k)}<button class="fi" onclick={() => (os.ask = k === "config" ? "konqconfig" : "run:" + k)}><KIcon name={ic} size={48} /><span>{l}</span></button>{/each}</div>
  {:else if shown.startsWith("about:bookmarks:")}
    <div class="part"><span>{T("Закладок", "Bookmarks")}: {main.bookmarks.length}</span></div>
    <div class="dt"><table><thead><tr><th>{T("Закладка", "Bookmark")}</th><th>URL</th><th></th></tr></thead><tbody>
      {#each main.bookmarks as bm (bm.url)}<tr><td><button class="lk" onclick={() => go(bm.url)}><KIcon name="html" size={18} />{bm.title}</button></td><td>http://{bm.url}</td><td><button class="kbtn sm" onclick={() => main.toggleBookmark(bm.url)}>{T("Удалить", "Delete")}</button></td></tr>{/each}
    </tbody></table></div>
  {:else if shown.startsWith("about:fish:")}
    {#if fishOk}
      <div class="part"><span>{T("Соединение SSH установлено: penguin@floe", "SSH connection open: penguin@floe")}</span><button class="kbtn" onclick={() => (fishOk = false)}>{T("Отключиться", "Disconnect")}</button></div>
      <div class="fv icon" style:--is="48px">{#each [["folder", "/var/log", "log"], ["folder", "/etc", "etc"], ["folder-home", HOME, "penguin"]] as [ic, p, l] (p)}<button class="fi" onclick={() => go("file:" + p)}><KIcon name={ic} size={48} /><span>{l}</span></button>{/each}</div>
    {:else}
      <form class="fish" onsubmit={(e) => { e.preventDefault(); fishOk = true; }}><KIcon name="lock" size={48} /><div><b>{T("Авторизация: penguin@floe", "Authorization for penguin@floe")}</b><label>{T("Пароль:", "Password:")} <input class="kin" type="password" autocomplete="off" /></label><small>{T("Подойдёт любой пароль.", "Any password will do.")}</small><button class="kbtn" type="submit">OK</button></div></form>
    {/if}
  {:else}
    <Viewport sim={v} ua="classic" />
  {/if}
</div>

<style>
  .kv { position: relative; height: 100%; display: flex; flex-direction: column; background: #fff; overflow: hidden; }
  .kv > :global(.vp) { flex: 1; min-height: 0; }
  button { cursor: pointer; }
  .intro { flex: 1; overflow: auto; background: linear-gradient(#dcebfa, #fff 220px); padding: 20px clamp(14px, 5%, 60px) 30px; }
  .intro header { display: flex; align-items: center; gap: 18px; padding: 16px 20px; border-radius: 8px; color: #fff; background: linear-gradient(100deg, #17488e, #4a8fd6 65%, #9ccbf2); box-shadow: 0 2px 8px rgba(20, 50, 100, .35); }
  .intro h1 { margin: 0; font-size: 30px; text-shadow: 1px 2px 3px rgba(0, 20, 60, .5); } .intro header p { margin: 4px 0 0; font-size: 13px; }
  .ig { display: grid; grid-template-columns: repeat(auto-fill, minmax(270px, 1fr)); gap: 10px; margin: 20px 0; }
  .ig button { display: flex; gap: 14px; align-items: center; padding: 10px 12px; border: 1px solid transparent; border-radius: 6px; background: none; text-align: left; }
  .ig button:hover { background: #e6f0fa; border-color: #9dbddd; }
  .ig b { display: block; color: #00429c; text-decoration: underline; font-size: 13.5px; } .ig small { font-size: 12px; color: #333; }
  .next { text-align: right; } .next button, .al, .tips button { border: 0; padding: 2px 0; background: none; color: #0000c0; text-decoration: underline; }
  .tips { line-height: 2.1; font-size: 13px; padding-left: 22px; } .tips button { font-family: "DejaVu Sans Mono", Menlo, "JetBrains Mono", monospace; }
  .fv { flex: 1; overflow: auto; align-content: flex-start; padding: 10px; }
  .fv.icon { display: flex; flex-wrap: wrap; gap: 8px; }
  .fv.column { display: flex; flex-flow: column wrap; gap: 1px; }
  .fi { border: 1px solid transparent; border-radius: 2px; background: none; color: #000; text-align: center; }
  .icon .fi { width: calc(var(--is) + 64px); display: grid; justify-items: center; align-content: start; gap: 5px; padding: 6px 3px; }
  .column .fi { display: flex; gap: 6px; align-items: center; padding: 1px 12px 1px 3px; max-width: 260px; text-align: left; }
  .fi span { overflow-wrap: anywhere; padding: 0 3px; } .column .fi span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .fi:hover span { text-decoration: underline; } .fi:hover { filter: brightness(1.06); }
  .fi.on span { background: #678db2; color: #fff; } .fi.cut, .fi.hid { opacity: .55; }
  .pv { border: 1px solid #555; box-shadow: 1px 2px 3px rgba(0, 0, 0, .3); margin: 4px 0; }
  .empty { color: #666; padding: 14px; width: 100%; text-align: center; }
  .dt { flex: 1; overflow: auto; } table { border-collapse: collapse; width: 100%; white-space: nowrap; }
  th { position: sticky; top: 0; z-index: 1; padding: 3px 8px; text-align: left; font-weight: 400; background: linear-gradient(#fbfcfd, #d9dde3); border: 1px solid #a5adb9; border-top: 0; }
  td { padding: 2px 8px; vertical-align: middle; } td > :global(*) { vertical-align: middle; } tbody tr:nth-child(even) { background: #edf4f9; } tr.on { background: #678db2 !important; color: #fff; }
  .num { text-align: right; } .mono { font-family: "DejaVu Sans Mono", Menlo, "JetBrains Mono", monospace; }
  .nm, .lk { display: inline-flex; align-items: center; gap: 6px; } .lk { border: 0; padding: 0; background: none; color: inherit; } .lk:hover { text-decoration: underline; }
  .pm { width: 13px; height: 13px; display: grid; place-items: center; padding: 0; border: 1px solid #7f8894; background: #fff; font: 10px/1 monospace !important; } .pm0 { width: 13px; }
  .part { flex: none; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; padding: 4px 8px; background: #efefef; border-bottom: 1px solid #c4c4c4; } .part span { color: #444; } .sm { min-height: 20px; padding: 0 8px; }
  .txt { flex: 1; overflow: auto; display: flex; font: 12.5px/1.45 "DejaVu Sans Mono", Menlo, "JetBrains Mono", monospace; } .txt pre { margin: 0; padding: 6px 10px; font: inherit; } .ln { background: #e9edf2; color: #778; text-align: right; border-right: 1px solid #c4c4c4; }
  .pic { flex: 1; overflow: auto; display: grid; place-items: center; background: #777; padding: 14px; } .pic svg { flex: none; box-shadow: 0 4px 16px rgba(0, 0, 0, .5); max-width: none; }
  .aud { flex: 1; display: grid; place-content: center; justify-items: center; gap: 12px; text-align: center; padding: 14px; } .aud h2 { margin: 0; font-size: 15px; } .bar { width: min(320px, 76%); height: 14px; border: 1px solid #7f8894; background: #fff; } .bar i { display: block; height: 100%; background: linear-gradient(#9cc0e4, #4d7fb2); } .ctl { display: flex; align-items: center; gap: 14px; }
  .man { flex: 1; overflow: auto; padding: 14px clamp(14px, 6%, 70px) 40px; background: #fffdf7; } .man h1 { font-size: 20px; } .man h2 { font-size: 13.5px; margin: 16px 0 4px; color: #17488e; } .man pre { margin: 0 0 0 22px; white-space: pre-wrap; font: 12.5px/1.5 "DejaVu Sans Mono", Menlo, "JetBrains Mono", monospace; } .mh { display: flex; justify-content: space-between; border-bottom: 1px solid #b7a; border-color: #c9b98a; padding-bottom: 6px; } .man dl { display: grid; grid-template-columns: auto 1fr; gap: 6px 18px; } .man dd { margin: 0; } .bad { color: #a3200f; }
  .err, .fish { display: flex; gap: 18px; padding: 36px clamp(16px, 8%, 80px); } .err h2 { margin: 0 0 6px; font-size: 16px; } .fish > div { display: grid; gap: 10px; justify-items: start; } .fish small { color: #555; }
  @media (pointer: coarse) { .column .fi { min-height: 40px; } td { padding: 8px; } .sm { min-height: 36px; } .pm { width: 26px; height: 26px; } }
</style>
