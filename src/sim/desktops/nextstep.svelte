<!--
  NeXTSTEP, 1991: a dark grey workspace, the dock of application tiles on the right edge (the
  Preferences tile keeps the clock), the active application's menu in the top left corner. The
  top tile activates the Workspace Manager, whose menu offers Log Out.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import RWin from "$sim/skins/retro/parts/RWin.svelte";
  import { os, ticker, launch, type Rect } from "$sim/skins/retro/os.svelte";
  import "$sim/skins/retro/retro.css";

  let { sim, b, compact, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  os.reset("next");
  // svelte-ignore state_referenced_locally
  const clock = ticker(b.sim.year);
  const en = (ru: string, e: string) => sim.t(ru, e);

  const MON = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
  const DAY = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  const hhmm = $derived(`${clock.now.getHours()}:${String(clock.now.getMinutes()).padStart(2, "0")}`);

  let boot = $state(!prefs.reducedMotion);
  let bootStep = $state(0);
  const STEPS = ["Starting Window Server", "Checking disks", "Starting Workspace Manager"];
  $effect(() => {
    if (!boot) return;
    const t1 = setTimeout(() => (bootStep = 1), 380), t2 = setTimeout(() => (bootStep = 2), 760), t3 = setTimeout(() => (boot = false), 1250);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  });

  // Desktop-owned windows: an Edit document, the Preferences panel, the Workspace info panel.
  let running = $state<string[]>(["WorldWideWeb"]);
  let launching = $state<string | null>(null);
  let wins = $state({ edit: false, prefs: false, info: false });
  let z = $state({ edit: 40, prefs: 41, info: 42 });
  let top = 50;
  const rects = $state<Record<string, Rect>>({ edit: { x: 420, y: 250, w: 420, h: 330 }, prefs: { x: 560, y: 90, w: 380, h: 250 }, info: { x: 330, y: 220, w: 360, h: 210 } });
  // svelte-ignore state_referenced_locally
  let editText = $state(sim.getState("edit", ""));
  function show(k: "edit" | "prefs" | "info", app?: string) {
    wins[k] = true;
    z[k] = ++top;
    if (app && !running.includes(app)) running = [...running, app];
  }
  function pulse(name: string) { launching = name; setTimeout(() => { if (launching === name) launching = null; }, 650); }
  function tile(name: string) {
    pulse(name);
    if (name === "Workspace") { os.active = "workspace"; wsSub = null; }
    else if (name === "WorldWideWeb") { os.hidden = false; os.active = "app"; }
    else if (name === "Edit") { show("edit", "Edit"); os.active = "app"; }
    else if (name === "Preferences") { show("prefs", "Preferences"); }
    else if (name === "Terminal") launch("linemode");
  }

  let wsSub = $state<string | null>(null);
  function logOut() {
    sim.dialog = {
      title: "Log Out", icon: "question", text: en("Вы действительно хотите завершить сеанс?", "Do you really want to log out?"),
      buttons: [{ label: "Log Out", primary: true, act: () => sim.exit() }, { label: en("Отмена", "Cancel") }],
    };
  }
</script>

<div class="ns nx" class:compact>
  <div class="app" style:right={compact ? "0" : "70px"}>{@render children()}</div>

  {#if os.active === "workspace" && !compact}
    <div class="wsm">
      <div class="menu" role="menu" aria-label="Workspace">
        <div class="mt">Workspace</div>
        <button class="mi" role="menuitem" onclick={() => { wsSub = null; show("info"); }}><span>Info...</span></button>
        <button class="mi" class:on={wsSub === "Windows"} role="menuitem" onclick={() => (wsSub = wsSub === "Windows" ? null : "Windows")}><span>Windows</span><i class="arr"></i></button>
        <button class="mi" class:on={wsSub === "Tools"} role="menuitem" onclick={() => (wsSub = wsSub === "Tools" ? null : "Tools")}><span>Tools</span><i class="arr"></i></button>
        <button class="mi" role="menuitem" onclick={logOut}><span>Log Out</span><kbd>q</kbd></button>
      </div>
      {#if wsSub === "Windows"}
        <div class="menu sub" style:top="23px" role="menu" aria-label="Windows">
          <div class="mt">Windows</div>
          {#each sim.tabs as t, i (t.id)}
            <button class="mi" role="menuitem" onclick={() => { os.active = "app"; os.hidden = false; sim.switchTab(i); wsSub = null; }}><span>{t.title || "WorldWideWeb"}</span></button>
          {/each}
          {#if wins.edit}<button class="mi" role="menuitem" onclick={() => { z.edit = ++top; wsSub = null; }}><span>UNTITLED.rtf</span></button>{/if}
        </div>
      {:else if wsSub === "Tools"}
        <div class="menu sub" style:top="46px" role="menu" aria-label="Tools">
          <div class="mt">Tools</div>
          <button class="mi" role="menuitem" onclick={() => { wsSub = null; show("info"); }}><span>Processes...</span></button>
          <button class="mi" role="menuitem" onclick={() => { wsSub = null; tile("Terminal"); }}><span>Line Mode Browser</span></button>
        </div>
      {/if}
    </div>
  {/if}

  {#if !compact}
    <aside class="dock" aria-label="Dock">
      {#each [["Workspace", "NeXT"], ["WorldWideWeb", "WorldWideWeb"], ["Edit", "Edit"], ["Preferences", "Preferences"], ["Terminal", en("Line Mode Browser в терминале", "Line Mode Browser in a terminal")]] as [name, tip] (name)}
        <button class="tile" class:launch={launching === name} class:act={(name === "Workspace" && os.active === "workspace") || (name === "WorldWideWeb" && os.active === "app" && !os.hidden)} title={tip} aria-label={tip} onclick={() => tile(name)}>
          {#if name === "Workspace"}
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l17 9v20l-17 9-17-9V14z" fill="#111"/><path d="M24 5l17 9-17 9-17-9z" fill="#3a3a3a"/><path d="M24 23v20l17-9V14z" fill="#000"/><path d="M7 14l17 9 17-9M24 23v20" stroke="#6d6d6d" fill="none"/></svg>
          {:else if name === "WorldWideWeb"}
            <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#d9d9d9" stroke="#000"/><ellipse cx="24" cy="24" rx="8" ry="18" fill="none" stroke="#000"/><path d="M6 24h36M9 14h30M9 34h30M24 6v36" stroke="#000"/><path d="M14 10c4 4 4 8 0 12s0 8 4 10M34 12c-3 3-1 7 2 9" stroke="#555" stroke-width="2" fill="none"/></svg>
          {:else if name === "Edit"}
            <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M10 6h22l6 6v30H10z" fill="#fff" stroke="#000"/><path d="M14 16h18M14 21h18M14 26h18M14 31h12" stroke="#555"/><path d="M30 38l12-20 4 2-12 20-5 2z" fill="#aaa" stroke="#000"/><path d="M42 18l4 2 1-2-4-2z" fill="#000"/></svg>
          {:else if name === "Preferences"}
            <span class="clk" aria-hidden="true">
              <span class="clk-m">{DAY[clock.now.getDay()]} {MON[clock.now.getMonth()]}</span>
              <b>{clock.now.getDate()}</b>
              <span class="clk-t">{hhmm}</span>
            </span>
          {:else}
            <svg viewBox="0 0 48 48" aria-hidden="true"><rect x="5" y="8" width="38" height="28" fill="#aaa" stroke="#000"/><rect x="9" y="12" width="30" height="20" fill="#000"/><path d="M12 17l4 3-4 3M18 24h7" stroke="#fff" stroke-width="1.6" fill="none"/><rect x="15" y="36" width="18" height="5" fill="#555" stroke="#000"/></svg>
          {/if}
          {#if !running.includes(name) && name !== "Workspace" && name !== "Terminal"}<i class="dots" aria-hidden="true">...</i>{/if}
          {#if name === "Terminal"}<i class="dots" aria-hidden="true">...</i>{/if}
        </button>
      {/each}
    </aside>
  {:else if os.hidden}
    <button class="tile solo" aria-label="WorldWideWeb" onclick={() => tile("WorldWideWeb")}>
      <svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="18" fill="#d9d9d9" stroke="#000"/><ellipse cx="24" cy="24" rx="8" ry="18" fill="none" stroke="#000"/><path d="M6 24h36M9 14h30M9 34h30M24 6v36" stroke="#000"/></svg>
    </button>
  {/if}

  {#if wins.edit}
    <RWin os="next" title="UNTITLED.rtf  ~/Documents" rect={rects.edit} z={z.edit} {compact} resizable active={false}
      onclose={() => { wins.edit = false; running = running.filter((x) => x !== "Edit"); }} onmin={() => (wins.edit = false)} onfocus={() => (z.edit = ++top)}>
      <textarea class="edit" bind:value={editText} oninput={() => sim.setState("edit", editText)} spellcheck="false" placeholder={en("Напишите что-нибудь. Текст сохранится.", "Write something. It will be kept.")}></textarea>
    </RWin>
  {/if}
  {#if wins.prefs}
    <RWin os="next" title="Preferences" rect={rects.prefs} z={z.prefs} {compact} active={false}
      onclose={() => { wins.prefs = false; running = running.filter((x) => x !== "Preferences"); }} onfocus={() => (z.prefs = ++top)}>
      <div class="prefs">
        <div class="pclock"><b>{hhmm}</b><span>{clock.now.toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-US", { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</span></div>
        <button class="nx-check" role="checkbox" aria-checked={prefs.sound} onclick={() => prefs.setSound(!prefs.sound)}><i></i>{en("Системные звуки", "System beep and sounds")}</button>
        <button class="nx-check" role="checkbox" aria-checked={prefs.crt} onclick={() => prefs.setCrt(!prefs.crt)}><i></i>{en("Монитор с кинескопом", "CRT monitor")}</button>
      </div>
    </RWin>
  {/if}
  {#if wins.info}
    <RWin os="next" title="Info" rect={rects.info} z={z.info} {compact} active={false} onclose={() => (wins.info = false)} onfocus={() => (z.info = ++top)}>
      <div class="prefs">
        <b class="big">Workspace Manager</b>
        <span>NeXTSTEP</span>
        <div class="procs">
          {#each running as r (r)}<span>{r}</span>{/each}
        </div>
      </div>
    </RWin>
  {/if}

  {#if boot}
    <button class="boot" onclick={() => (boot = false)} aria-label={en("Пропустить загрузку", "Skip startup")}>
      <span class="bp">
        <svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 5l17 9v20l-17 9-17-9V14z" fill="#111"/><path d="M24 5l17 9-17 9-17-9z" fill="#3a3a3a"/><path d="M7 14l17 9 17-9M24 23v20" stroke="#6d6d6d" fill="none"/></svg>
        <span><b>NeXTSTEP</b><small>{STEPS[bootStep]}...</small></span>
      </span>
    </button>
  {/if}
</div>

<style>
  .ns { position: absolute; inset: 0; background: #555; overflow: hidden; }
  .app { position: absolute; left: 0; top: 0; bottom: 0; }
  .dock { position: absolute; right: 0; top: 0; width: 66px; display: flex; flex-direction: column; z-index: 90; }
  .tile { position: relative; width: 66px; height: 66px; padding: 0; border: 1px solid #000; border-top-width: 0; display: grid; place-items: center; cursor: default;
    background: #aaa; box-shadow: inset 1px 1px #fff, inset -1px -1px #555; }
  .tile:first-child { border-top-width: 1px; }
  .tile svg { width: 48px; height: 48px; }
  .tile:active { background: #888; }
  .tile.act { background: #b9b9b9; }
  .tile .dots { position: absolute; left: 6px; bottom: 2px; font: 700 12px/1 Helvetica, Arial, sans-serif; font-style: normal; letter-spacing: 1px; }
  .tile.launch::after { content: ""; position: absolute; inset: 4px; border: 1px solid #fff; animation: zoom .6s ease-out forwards; pointer-events: none; }
  @keyframes zoom { to { inset: -60px -200px -60px -200px; opacity: 0; } }
  @media (prefers-reduced-motion: reduce) { .tile.launch::after { animation: none; opacity: 0; } }
  .tile.solo { position: absolute; right: 12px; bottom: 12px; z-index: 90; border-top-width: 1px; }
  .clk { width: 50px; height: 50px; display: grid; grid-template-rows: 12px 1fr 12px; background: #fff; border: 1px solid #000; box-shadow: 2px 2px 0 #555; font-family: Helvetica, Arial, sans-serif; }
  .clk-m, .clk-t { font: 700 8px/12px Helvetica, Arial, sans-serif; text-align: center; background: #000; color: #fff; letter-spacing: .03em; }
  .clk-t { background: #aaa; color: #000; border-top: 1px solid #000; }
  .clk b { font: 700 20px/1 Helvetica, Arial, sans-serif; display: grid; place-items: center; }
  .wsm { position: absolute; left: 0; top: 0; z-index: 85; }
  .menu { width: 150px; background: #aaa; border: 1px solid #000; box-shadow: 2px 2px 0 rgba(0, 0, 0, .3); display: flex; flex-direction: column; }
  .menu.sub { position: absolute; left: 149px; width: 190px; }
  .mt { height: 23px; display: grid; place-items: center; background: #000; color: #fff; font-weight: 700; }
  .mi { display: flex; align-items: center; justify-content: space-between; height: 23px; padding: 0 6px 0 8px; border: 0; border-top: 1px solid #fff; border-bottom: 1px solid #555; background: #aaa; font: inherit; color: #000; text-align: left; cursor: default; }
  .mi:hover, .mi.on { background: #fff; }
  .mi kbd { font: inherit; }
  .arr { width: 0; height: 0; border-left: 7px solid #000; border-top: 4px solid transparent; border-bottom: 4px solid transparent; }
  .edit { flex: 1; resize: none; border: 0; outline: 0; padding: 10px; font: 14px/1.45 Helvetica, Arial, sans-serif; background: #fff; border-left: 1px solid #000; }
  .prefs { display: flex; flex-direction: column; gap: 10px; padding: 14px; }
  .pclock { display: grid; gap: 4px; padding: 10px; background: #fff; box-shadow: inset 1px 1px #555, inset -1px -1px #fff; text-align: center; }
  .pclock b { font: 700 34px/1 Helvetica, Arial, sans-serif; }
  .big { font: 700 20px/1.1 Helvetica, Arial, sans-serif; }
  .procs { display: flex; flex-direction: column; background: #fff; box-shadow: inset 1px 1px #555, inset -1px -1px #fff; padding: 4px 8px; }
  .boot { position: absolute; inset: 0; z-index: 2000; display: grid; place-items: center; border: 0; padding: 0; background: #555; cursor: default; }
  .bp { display: flex; align-items: center; gap: 14px; padding: 18px 26px; background: #aaa; border: 1px solid #000; box-shadow: inset 1px 1px #fff, inset -1px -1px #555, 3px 3px 0 rgba(0, 0, 0, .35); font-family: Helvetica, Arial, sans-serif; }
  .bp svg { width: 48px; height: 48px; }
  .bp > span { display: grid; gap: 4px; text-align: left; }
  .bp b { font-size: 20px; }
  .bp small { font-size: 12px; }
</style>
