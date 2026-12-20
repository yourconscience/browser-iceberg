<!--
  A Unix workstation of 1995 with the Common Desktop Environment: a textured backdrop per
  workspace and the front panel at the bottom (clock, calendar, home folder, editor, mail, the lock
  and EXIT buttons around the four workspace switches, printer, Style Manager, Application Manager,
  help and trash). Every control opens its window or does its job.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { printPage } from "$sim/parts/menus";
  import RWin from "$sim/skins/retro/parts/RWin.svelte";
  import { os, ticker, launch, type Rect } from "$sim/skins/retro/os.svelte";
  import { letters, newLetter, parts, type Letter } from "$sim/skins/retro/mail";
  import "$sim/skins/retro/retro.css";

  let { sim, b, compact, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  os.reset("motif");
  // svelte-ignore state_referenced_locally
  const clock = ticker(b.sim.year);
  const en = (ru: string, e: string) => sim.t(ru, e);

  // ---------- palettes (Style Manager) ----------
  const PALETTES: Record<string, { panel: string; frame: string; bg: string }> = {
    Default: { panel: "#aeb2c3", frame: "#8c5a70", bg: "#5e6b85" },
    Broica: { panel: "#c6b79b", frame: "#8a6a4a", bg: "#6f604a" },
    Charcoal: { panel: "#a3a3a3", frame: "#4f5a66", bg: "#3c3f44" },
    Olive: { panel: "#b2b88f", frame: "#6f7a3e", bg: "#55603c" },
    Sand: { panel: "#d2c4a0", frame: "#9b6b3c", bg: "#8a7652" },
  };
  // svelte-ignore state_referenced_locally
  let palette = $state<string>(sim.getState("cde-palette", "Default"));
  const pal = $derived(PALETTES[palette] ?? PALETTES.Default);
  const WS_BG = $derived([pal.bg, "#3f6f6a", "#7a4b45", "#4d5a7a"]);
  const WS = ["One", "Two", "Three", "Four"];

  // ---------- startup ----------
  let boot = $state(!prefs.reducedMotion);
  $effect(() => { if (!boot) return; const t = setTimeout(() => (boot = false), 1100); return () => clearTimeout(t); });

  // ---------- windows of the desktop ----------
  const R: Record<string, Rect> = {
    cal: { x: 40, y: 240, w: 300, h: 290 }, files: { x: 120, y: 120, w: 460, h: 340 }, edit: { x: 200, y: 90, w: 480, h: 380 },
    mail: { x: 80, y: 60, w: 640, h: 500 }, style: { x: 300, y: 160, w: 360, h: 300 }, apps: { x: 260, y: 120, w: 440, h: 300 },
    trash: { x: 520, y: 220, w: 360, h: 240 }, help: { x: 180, y: 70, w: 560, h: 440 },
  };
  const TITLES: Record<string, string> = { cal: "Calendar", files: "File Manager - Home", edit: "Text Editor - (UNTITLED)", mail: "Mailer - Inbox", style: "Style Manager - Color", apps: "Application Manager", trash: "Trash Can", help: "Help Viewer" };
  function open(k: string) { os.open(k, TITLES[k], R[k]); }
  const wins = $derived(os.wins.filter((w) => w.owner === "desk" && !w.min));
  let lockedFor = $state(false);
  let lockPw = $state("");

  // ---------- applications ----------
  // svelte-ignore state_referenced_locally
  let editText = $state(sim.getState("dtpad", ""));
  // svelte-ignore state_referenced_locally
  let inbox = $state<Letter[]>(sim.getState("cde-mail", null) ?? letters(sim.lang, b.sim.year));
  let cur = $state(0);
  let fsel = $state(-1);
  function getMail() {
    if (inbox.some((l) => l.id === "gazette")) { mailMsg = en("Новых писем нет.", "No new mail."); return; }
    inbox = [newLetter(sim.lang, b.sim.year), ...inbox];
    cur = 0;
    sim.setState("cde-mail", $state.snapshot(inbox));
    mailMsg = en("Пришло 1 новое письмо.", "1 new message.");
  }
  let mailMsg = $state("");
  const mailRead = (i: number) => { cur = i; if (!inbox[i].read) { inbox[i].read = true; sim.setState("cde-mail", $state.snapshot(inbox)); } };
  function openUrl(u: string) { os.raiseApp(); os.ws = 1; sim.go(u); }

  const cal = $derived.by(() => {
    const n = clock.now, first = new Date(n.getFullYear(), n.getMonth(), 1);
    const days = new Date(n.getFullYear(), n.getMonth() + 1, 0).getDate();
    return { lead: first.getDay(), days, today: n.getDate(), title: n.toLocaleDateString("en-US", { month: "long", year: "numeric" }) };
  });
  const MON = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const hand = (v: number, max: number) => (v / max) * 360;

  function exitCde() {
    sim.dialog = { title: "Logout Confirmation", icon: "question", text: en("Завершить сеанс?\n\nВсе окна будут закрыты.", "Continue with logout?\n\nAll windows will be closed."),
      buttons: [{ label: "OK", primary: true, act: () => sim.exit() }, { label: en("Отмена", "Cancel") }] };
  }
  const APPS = [
    { id: "mosaic", name: "NCSA Mosaic", act: () => { os.raiseApp(); os.ws = 1; } },
    { id: "netscape", name: "Netscape Navigator", act: () => launch("netscape") },
    { id: "lynx", name: "Lynx", act: () => launch("lynx") },
    { id: "linemode", name: "Line Mode Browser", act: () => launch("linemode") },
  ];
  const appHidden = $derived(os.ws !== 1 && !os.allWs);
  const busy = $derived(!!sim.tab?.busy);
</script>

{#snippet icon(kind: string)}
  {#if kind === "cal"}
    <svg viewBox="0 0 40 40"><rect x="5" y="6" width="30" height="29" fill="#fff" stroke="#000"/><rect x="5" y="6" width="30" height="8" fill="#b33"/><text x="20" y="12.5" font-size="6" font-family="Helvetica" font-weight="700" text-anchor="middle" fill="#fff">{MON[clock.now.getMonth()].toUpperCase()}</text><text x="20" y="30" font-size="14" font-family="Helvetica" font-weight="700" text-anchor="middle">{clock.now.getDate()}</text></svg>
  {:else if kind === "files"}
    <svg viewBox="0 0 40 40"><path d="M6 10h11l3 3h14v20H6z" fill="#e8c86a" stroke="#000"/><path d="M6 15h28v18H6z" fill="#f3da8a" stroke="#000"/><path d="M13 20l7-5 7 5v8H13z" fill="#fff" stroke="#000"/><rect x="18" y="23" width="4" height="5" fill="#8a5a2a"/></svg>
  {:else if kind === "edit"}
    <svg viewBox="0 0 40 40"><path d="M9 5h17l6 6v24H9z" fill="#fff" stroke="#000"/><path d="M13 14h14M13 18h14M13 22h14M13 26h9" stroke="#555"/><path d="M24 33l10-14 3 2-10 14-4 1z" fill="#d9b44a" stroke="#000"/></svg>
  {:else if kind === "mail"}
    <svg viewBox="0 0 40 40"><rect x="5" y="11" width="30" height="20" fill="#fff" stroke="#000"/><path d="M5 11l15 11 15-11" fill="none" stroke="#000"/><rect x="27" y="13" width="6" height="7" fill="#c33"/></svg>
  {:else if kind === "print"}
    <svg viewBox="0 0 40 40"><rect x="11" y="5" width="18" height="11" fill="#fff" stroke="#000"/><rect x="5" y="15" width="30" height="13" fill="#bbb" stroke="#000"/><rect x="11" y="24" width="18" height="11" fill="#fff" stroke="#000"/><rect x="29" y="18" width="3" height="2" fill="#0a0"/></svg>
  {:else if kind === "style"}
    <svg viewBox="0 0 40 40"><path d="M6 8h28v26H6z" fill="#ddd" stroke="#000"/><rect x="9" y="11" width="10" height="9" fill="#c33"/><rect x="21" y="11" width="10" height="9" fill="#36c"/><rect x="9" y="22" width="10" height="9" fill="#3a3"/><rect x="21" y="22" width="10" height="9" fill="#ec3"/></svg>
  {:else if kind === "apps"}
    <svg viewBox="0 0 40 40"><path d="M5 9h12l3 3h15v22H5z" fill="#9fb0c8" stroke="#000"/><rect x="10" y="16" width="8" height="7" fill="#fff" stroke="#000"/><rect x="22" y="16" width="8" height="7" fill="#fff" stroke="#000"/><rect x="10" y="25" width="8" height="6" fill="#fff" stroke="#000"/><rect x="22" y="25" width="8" height="6" fill="#fff" stroke="#000"/></svg>
  {:else if kind === "help"}
    <svg viewBox="0 0 40 40"><path d="M8 6h22l3 3v26H8z" fill="#3a5fb0" stroke="#000"/><path d="M11 6v29" stroke="#8fa8e0"/><text x="21" y="28" font-size="18" font-family="Times New Roman" font-weight="700" text-anchor="middle" fill="#fff">?</text></svg>
  {:else if kind === "trash"}
    <svg viewBox="0 0 40 40"><path d="M10 11h20l-2 24H12z" fill="#ccc" stroke="#000"/><rect x="8" y="8" width="24" height="4" fill="#aaa" stroke="#000"/><path d="M16 15v17M20 15v17M24 15v17" stroke="#777"/></svg>
  {:else if kind === "lock"}
    <svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0110 0v3" fill="none" stroke="#000" stroke-width="2"/><rect x="5" y="11" width="14" height="10" fill="#d9b44a" stroke="#000"/></svg>
  {:else if kind === "mosaic"}
    <svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="14" fill="#2f6fd0" stroke="#000"/><path d="M10 15c4-2 8 0 8 3s3 5-1 7-6-2-8-4-2-5 1-6zM24 11c4 0 8 3 7 6s-4 2-6 1-4-6-1-7z" fill="#3c9a3a"/></svg>
  {:else if kind === "netscape"}
    <svg viewBox="0 0 40 40"><rect x="6" y="6" width="28" height="28" fill="#0b2a5a" stroke="#000"/><text x="20" y="29" font-size="22" font-family="Times New Roman" font-weight="700" text-anchor="middle" fill="#9fd0ff">N</text></svg>
  {:else}
    <svg viewBox="0 0 40 40"><rect x="5" y="7" width="30" height="22" fill="#000" stroke="#777"/><path d="M9 13l4 3-4 3M15 20h7" stroke="#3f3" stroke-width="1.6" fill="none"/><rect x="13" y="29" width="14" height="4" fill="#999" stroke="#000"/></svg>
  {/if}
{/snippet}

<div class="cde mo" class:compact style="--cde-frame:{pal.frame};--cde-frame-off:{pal.panel};--cde-panel:{pal.panel};--ws-bg:{WS_BG[os.ws - 1]}">
  <div class="app" class:gone={appHidden} style:z-index={os.appZ} onpointerdown={() => os.raiseApp()} role="presentation">{@render children()}</div>

  {#each wins as w (w.id)}
    <RWin os="motif" title={w.title} rect={w.rect} z={w.z} {compact} active={os.isFront(w.id)} resizable={w.kind === "edit" || w.kind === "mail" || w.kind === "help"}
      onclose={() => os.close(w.id)} onmin={() => (w.min = true)} onfocus={() => os.raise(w.id)}>
      {#if w.kind === "cal"}
        <div class="pane">
          <b class="ctitle">{cal.title}</b>
          <div class="grid">
            {#each ["S", "M", "T", "W", "T", "F", "S"] as d, i (i)}<span class="dh">{d}</span>{/each}
            {#each Array(cal.lead) as _, i (i)}<span></span>{/each}
            {#each Array(cal.days) as _, i (i)}<span class="dd" class:today={i + 1 === cal.today}>{i + 1}</span>{/each}
          </div>
          <span class="note">{clock.now.toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span>
        </div>
      {:else if w.kind === "files"}
        <div class="pane">
          <span class="path mo-sunken">/home/{sim.lang === "ru" ? "morzh" : "walrus"}/.mosaic-hotlist</span>
          <div class="files mo-sunken">
            {#each sim.bookmarks as bm, i (bm.url)}
              <button class="file" class:sel={fsel === i} onclick={() => (fsel = i)} ondblclick={() => openUrl(bm.url)}>
                <svg viewBox="0 0 32 32"><path d="M7 3h13l6 6v20H7z" fill="#fff" stroke="#000"/><path d="M20 3v6h6" fill="#ccc" stroke="#000"/><path d="M10 14h12M10 18h12M10 22h8" stroke="#36c"/></svg>
                <span>{bm.url.replace(/\/$/, "").replace(/\//g, "_")}.html</span>
              </button>
            {/each}
          </div>
          <div class="row"><span class="note">{fsel >= 0 ? sim.bookmarks[fsel]?.title : en("Двойной щелчок откроет файл в Mosaic", "Double-click opens a file in Mosaic")}</span><button class="mo-btn" disabled={fsel < 0} onclick={() => openUrl(sim.bookmarks[fsel].url)}>{en("Открыть", "Open")}</button></div>
        </div>
      {:else if w.kind === "edit"}
        <textarea class="mo-field ta" bind:value={editText} oninput={() => sim.setState("dtpad", editText)} spellcheck="false" placeholder={en("Текст сохранится до следующего визита.", "The text is kept until your next visit.")}></textarea>
      {:else if w.kind === "mail"}
        <div class="pane mail">
          <div class="row"><button class="mo-btn" onclick={getMail}>{en("Проверить почту", "Check for New Mail")}</button><button class="mo-btn" disabled={cur >= inbox.length - 1} onclick={() => mailRead(cur + 1)}>Next</button><button class="mo-btn" disabled={cur <= 0} onclick={() => mailRead(cur - 1)}>Previous</button><span class="note">{mailMsg}</span></div>
          <div class="mlist mo-sunken">
            {#each inbox as l, i (l.id)}
              <button class:sel={cur === i} class:unread={!l.read} onclick={() => mailRead(i)}><span>{l.from}</span><span>{l.subject}</span><span>{l.date}</span></button>
            {/each}
          </div>
          {#if inbox[cur]}
            <div class="mbody mo-sunken mo-sb">
              <div class="mh">From: {inbox[cur].from} &lt;{inbox[cur].addr}&gt;<br />Subject: {inbox[cur].subject}<br />Date: {inbox[cur].date}</div>
              <p>{#each parts(inbox[cur].body) as p, k (k)}{#if p.url}<button class="lnk" onclick={() => openUrl(p.url!)}>{p.t}</button>{:else}{p.t}{/if}{/each}</p>
            </div>
          {/if}
        </div>
      {:else if w.kind === "style"}
        <div class="pane">
          <span class="note">{en("Палитра", "Palette")}</span>
          <div class="pals mo-sunken">
            {#each Object.entries(PALETTES) as [name, p] (name)}
              <button class:sel={palette === name} onclick={() => { palette = name; sim.setState("cde-palette", name); }}>
                <i style:background={p.frame}></i><i style:background={p.panel}></i><i style:background={p.bg}></i><span>{name}</span>
              </button>
            {/each}
          </div>
        </div>
      {:else if w.kind === "apps"}
        <div class="pane">
          <span class="path mo-sunken">Desktop_Apps / Web</span>
          <div class="files mo-sunken">
            {#each APPS as a (a.id)}
              <button class="file" onclick={a.act}>{@render icon(a.id)}<span>{a.name}</span></button>
            {/each}
          </div>
        </div>
      {:else if w.kind === "trash"}
        <div class="pane"><div class="files mo-sunken empty">{en("Корзина пуста.", "The Trash Can is empty.")}</div></div>
      {:else if w.kind === "help"}
        <div class="pane help mo-sb">
          <h3>{en("Рабочий стол", "The desktop")}</h3>
          <p>{en("Внизу передняя панель. Слева часы и календарь, папка с хотлистом Mosaic, текстовый редактор и почта. В центре четыре рабочих стола: окно Mosaic живёт на первом. Замок блокирует экран, EXIT завершает сеанс. Справа принтер (печатает текущий документ), Style Manager (цвета), Application Manager (другие браузеры), справка и корзина.", "The front panel is at the bottom. On the left: the clock and calendar, a folder with Mosaic's hotlist, a text editor and mail. In the middle, four workspaces: the Mosaic window lives on the first one. The lock locks the screen, EXIT logs out. On the right: the printer (prints the current document), the Style Manager (colours), the Application Manager (other browsers), help and the trash.")}</p>
          <h3>NCSA Mosaic</h3>
          <p>{sim.lang === "ru" ? b.ru.h : b.en.h}</p>
          <div class="row"><button class="mo-btn" onclick={() => openUrl("wiki.ice/mosaic")}>{en("Статья в энциклопедии", "Encyclopedia article")}</button></div>
        </div>
      {/if}
    </RWin>
  {/each}

  <!-- the front panel -->
  <div class="fp" class:mini={compact} role="toolbar" aria-label="Front Panel">
    {#if !compact}
      <span class="cell clock" title={clock.now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}>
        <svg viewBox="0 0 40 40" aria-hidden="true"><circle cx="20" cy="20" r="16" fill="#e8e8e8" stroke="#000"/>{#each Array(12) as _, i (i)}<path d="M20 6v3" stroke="#000" transform="rotate({i * 30} 20 20)"/>{/each}
          <path d="M20 20V11" stroke="#000" stroke-width="2.4" stroke-linecap="round" transform="rotate({hand((clock.now.getHours() % 12) + clock.now.getMinutes() / 60, 12)} 20 20)"/>
          <path d="M20 20V7" stroke="#000" stroke-width="1.5" stroke-linecap="round" transform="rotate({hand(clock.now.getMinutes(), 60)} 20 20)"/><circle cx="20" cy="20" r="1.6"/></svg>
      </span>
      <button class="cell" aria-label="Calendar" title="Calendar" onclick={() => open("cal")}>{@render icon("cal")}</button>
      <button class="cell" aria-label="Home Folder" title="Home Folder" onclick={() => open("files")}>{@render icon("files")}</button>
      <button class="cell" aria-label="Text Editor" title="Text Editor" onclick={() => open("edit")}>{@render icon("edit")}</button>
      <button class="cell" aria-label="Mail" title="Mail" onclick={() => open("mail")}>{@render icon("mail")}</button>
    {/if}
    <div class="sw">
      <div class="sw-l">
        <button class="sm" aria-label="Lock" title="Lock" onclick={() => { lockedFor = true; lockPw = ""; }}>{@render icon("lock")}</button>
        <span class="busy" class:on={busy} title="Busy"></span>
      </div>
      <div class="wsb">
        {#each WS as name, i (name)}
          <button class="ws" class:on={os.ws === i + 1} style:--wc={["#8c9bbf", "#7fb0a4", "#c08a7a", "#9a9ac2"][i]} onclick={() => (os.ws = i + 1)}>{name}</button>
        {/each}
      </div>
      <div class="sw-r">
        <button class="exit" onclick={exitCde}>EXIT</button>
      </div>
    </div>
    {#if !compact}
      <button class="cell" aria-label="Printer" title={en("Печать текущего документа", "Print the current document")} onclick={() => printPage(sim)}>{@render icon("print")}</button>
      <button class="cell" aria-label="Style Manager" title="Style Manager" onclick={() => open("style")}>{@render icon("style")}</button>
      <button class="cell" aria-label="Application Manager" title="Application Manager" onclick={() => open("apps")}>{@render icon("apps")}</button>
      <button class="cell" aria-label="Help Manager" title="Help Manager" onclick={() => open("help")}>{@render icon("help")}</button>
      <button class="cell" aria-label="Trash Can" title="Trash Can" onclick={() => open("trash")}>{@render icon("trash")}</button>
    {/if}
  </div>

  {#if lockedFor}
    <div class="lock">
      <form class="lockbox mo-raised" onsubmit={(e) => { e.preventDefault(); lockedFor = false; }}>
        <b>{en("Экран заблокирован", "Display locked")}</b>
        <span>{en("Введите пароль, чтобы разблокировать (подойдёт любой).", "Enter your password to unlock (any will do).")}</span>
        <label>Password: <input class="mo-field" type="password" bind:value={lockPw} autocomplete="off" /></label>
        <button class="mo-btn def" type="submit">{en("Разблокировать", "Unlock")}</button>
      </form>
    </div>
  {/if}

  {#if boot}
    <button class="boot" onclick={() => (boot = false)} aria-label={en("Пропустить загрузку", "Skip startup")}>
      <span class="bootbox mo-raised"><b>Common Desktop Environment</b><span>{en("Запуск рабочего стола...", "Starting the desktop...")}</span><i></i></span>
    </button>
  {/if}
</div>

<style>
  .cde { position: absolute; inset: 0; overflow: hidden;
    background: repeating-linear-gradient(45deg, rgba(255, 255, 255, .07) 0 2px, transparent 2px 7px), repeating-linear-gradient(-45deg, rgba(0, 0, 0, .12) 0 2px, transparent 2px 7px), var(--ws-bg); }
  .app { position: absolute; left: 0; top: 0; width: 100%; height: calc(100% - 92px); }
  .app.gone { visibility: hidden; }
  .compact .app { height: calc(100% - 52px); }
  .fp { position: absolute; left: 50%; bottom: 4px; transform: translateX(-50%); z-index: 5000; display: flex; align-items: stretch; gap: 0; padding: 4px; height: 84px;
    background: var(--cde-panel); box-shadow: inset 2px 2px rgba(255, 255, 255, .65), inset -2px -2px rgba(0, 0, 0, .45), 3px 3px 0 rgba(0, 0, 0, .3); }
  .cell { width: 66px; display: grid; place-items: center; padding: 0; border: 0; background: var(--cde-panel); box-shadow: inset 2px 2px rgba(255, 255, 255, .6), inset -2px -2px rgba(0, 0, 0, .4); cursor: default; }
  .cell:active { box-shadow: inset 2px 2px rgba(0, 0, 0, .4), inset -2px -2px rgba(255, 255, 255, .6); }
  .cell :global(svg) { width: 42px; height: 42px; }
  .sw { display: flex; gap: 4px; padding: 4px 6px; margin: 0 4px; box-shadow: inset 2px 2px rgba(0, 0, 0, .35), inset -2px -2px rgba(255, 255, 255, .55); }
  .sw-l, .sw-r { display: flex; flex-direction: column; justify-content: space-between; align-items: center; gap: 4px; }
  .sm { width: 36px; height: 34px; padding: 0; border: 0; display: grid; place-items: center; background: var(--cde-panel); box-shadow: inset 2px 2px rgba(255, 255, 255, .6), inset -2px -2px rgba(0, 0, 0, .4); cursor: default; }
  .sm :global(svg) { width: 22px; height: 22px; }
  .busy { width: 30px; height: 12px; background: #4a3a1a; box-shadow: inset 1px 1px rgba(0, 0, 0, .6), inset -1px -1px rgba(255, 255, 255, .5); }
  .busy.on { background: #ffd23a; animation: blinkb .5s steps(1) infinite; }
  @keyframes blinkb { 50% { background: #4a3a1a; } }
  @media (prefers-reduced-motion: reduce) { .busy.on { animation: none; } }
  .wsb { display: grid; grid-template-columns: 1fr 1fr; gap: 3px; }
  .ws { width: 70px; border: 0; padding: 0; font: 700 11px/1 Helvetica, Arial, sans-serif; color: #000; background: var(--wc); box-shadow: inset 2px 2px rgba(255, 255, 255, .55), inset -2px -2px rgba(0, 0, 0, .4); cursor: default; }
  .ws.on { box-shadow: inset 2px 2px rgba(0, 0, 0, .45), inset -2px -2px rgba(255, 255, 255, .55); filter: brightness(1.12); }
  .exit { width: 40px; flex: 1; border: 0; padding: 0; font: 700 10px/1 Helvetica, Arial, sans-serif; color: #000; background: var(--cde-panel); box-shadow: inset 2px 2px rgba(255, 255, 255, .6), inset -2px -2px rgba(0, 0, 0, .4); cursor: default; writing-mode: horizontal-tb; }
  .exit:active, .sm:active { box-shadow: inset 2px 2px rgba(0, 0, 0, .4), inset -2px -2px rgba(255, 255, 255, .6); }
  .fp.mini { left: 0; right: 0; bottom: 0; transform: none; height: 52px; justify-content: center; padding: 3px; }
  .fp.mini .sw { margin: 0; padding: 2px 6px; flex: 1; }
  .fp.mini .sw-l { flex-direction: row; }
  .fp.mini .sm { width: 44px; height: 44px; }
  .fp.mini .wsb { flex: 1; grid-template-columns: repeat(4, 1fr); }
  .fp.mini .ws { width: auto; min-height: 44px; }
  .fp.mini .exit { width: 52px; min-height: 44px; }

  .pane { display: flex; flex-direction: column; gap: 8px; padding: 10px; flex: 1; min-height: 0; overflow: auto; }
  .row { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .note { font-weight: 400; font-size: 12px; flex: 1; }
  .pane > .note { flex: none; }
  .ctitle { text-align: center; font-size: 14px; }
  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 2px; text-align: center; }
  .dh { font-size: 11px; }
  .dd { padding: 4px 0; font-weight: 400; background: #d8d8d8; }
  .dd.today { background: var(--cde-frame); color: #fff; font-weight: 700; }
  .path { padding: 4px 8px; background: #d8d8d8; font-weight: 400; }
  .files { flex: 1; min-height: 80px; display: flex; flex-wrap: wrap; align-content: flex-start; gap: 8px; padding: 10px; background: #d8d8d8; overflow: auto; }
  .files.empty { align-items: center; justify-content: center; font-weight: 400; }
  .file { width: 96px; display: flex; flex-direction: column; align-items: center; gap: 4px; padding: 4px; border: 0; background: none; font: 400 11px/1.2 Helvetica, Arial, sans-serif; cursor: default; word-break: break-all; color: #000; }
  .file :global(svg) { width: 34px; height: 34px; }
  .file.sel span { background: var(--cde-frame); color: #fff; }
  .ta { flex: 1; resize: none; margin: 4px; font: 400 14px/1.45 "Courier New", Courier, monospace; }
  .mail .mlist { display: flex; flex-direction: column; background: #d8d8d8; padding: 2px; flex: none; max-height: 120px; overflow: auto; }
  .mlist button { display: grid; grid-template-columns: 120px 1fr 100px; gap: 8px; padding: 4px 6px; border: 0; background: transparent; font: 400 12px/1.2 Helvetica, Arial, sans-serif; text-align: left; cursor: default; color: #000; }
  .mlist button span { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .mlist button.unread { font-weight: 700; }
  .mlist button.sel { background: var(--cde-frame); color: #fff; }
  .mbody { flex: 1; min-height: 0; overflow: auto; background: #ededed; padding: 10px; font: 400 13px/1.45 "Courier New", Courier, monospace; }
  .mbody p { margin: 8px 0 0; white-space: pre-wrap; }
  .mh { color: #333; border-bottom: 1px solid #aaa; padding-bottom: 6px; }
  .lnk { border: 0; padding: 0; background: none; font: inherit; color: #1a3fa0; text-decoration: underline; cursor: pointer; }
  .pals { display: flex; flex-direction: column; gap: 2px; padding: 4px; background: #d8d8d8; }
  .pals button { display: flex; align-items: center; gap: 4px; padding: 4px 6px; border: 0; background: transparent; font: inherit; cursor: default; text-align: left; color: #000; }
  .pals button.sel { box-shadow: inset 2px 2px rgba(0, 0, 0, .4), inset -2px -2px rgba(255, 255, 255, .6); background: #c8c8c8; }
  .pals i { width: 18px; height: 14px; border: 1px solid #000; }
  .pals span { margin-left: 8px; }
  .help { font-weight: 400; font-size: 13px; line-height: 1.5; background: #ededed; margin: 4px; }
  .help h3 { margin: 4px 0 0; font-size: 15px; }
  .help p { margin: 0; }
  .lock { position: absolute; inset: 0; z-index: 6000; display: grid; place-items: center;
    background: repeating-linear-gradient(45deg, rgba(255, 255, 255, .05) 0 2px, transparent 2px 7px), #20242c; }
  .lockbox { display: grid; gap: 10px; padding: 20px 24px; width: min(380px, 90%); }
  .lockbox span { font-weight: 400; }
  .lockbox label { display: flex; align-items: center; gap: 8px; }
  .lockbox input { flex: 1; min-width: 0; }
  .boot { position: absolute; inset: 0; z-index: 7000; display: grid; place-items: center; border: 0; background: #1b1d22; cursor: default; padding: 0; }
  .bootbox { display: grid; gap: 8px; padding: 18px 26px; min-width: 300px; text-align: center; font: 700 14px/1.3 Helvetica, Arial, sans-serif; }
  .bootbox span { font-weight: 400; font-size: 12px; }
  .bootbox i { height: 10px; box-shadow: inset 1px 1px rgba(0, 0, 0, .5); background: linear-gradient(90deg, var(--cde-frame) 0 60%, #d8d8d8 60%); animation: fill 1s linear forwards; }
  @keyframes fill { from { background-size: 0 100%; } to { background-size: 170% 100%; } }
</style>
