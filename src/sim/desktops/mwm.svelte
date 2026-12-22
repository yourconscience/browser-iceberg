<!--
  A Unix workstation of 1992 under mwm, the Motif window manager: the grey weave of the X root
  window, a clock, a terminal and a menu under any click on the background. The browser's own
  windows lie over it; see skins/retro/Erwise.svelte.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { HOSTS } from "$lib/web/web.js";
  import { dragBy, launch, os, simNow, type Rect } from "$sim/skins/retro/os.svelte";

  let { sim, b, compact, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  os.reset("motif");
  const en = (ru: string, e: string) => sim.t(ru, e);
  // svelte-ignore state_referenced_locally
  let now = $state(simNow(b.sim.year));
  $effect(() => { const id = setInterval(() => (now = simNow(b.sim.year)), 1000); return () => clearInterval(id); });

  let term = $state<Rect>({ x: 786, y: 560, w: 352, h: 316 });
  let clock = $state<Rect>({ x: 990, y: 176, w: 146, h: 172 });
  let up = $state(false);
  let termOn = $state(true);
  let clockOn = $state(true);
  let menu = $state<{ x: number; y: number } | null>(null);
  let root = $state<HTMLDivElement>();

  function rootMenu(e: MouseEvent) {
    if (e.target !== root) return;
    if (menu) { menu = null; return; }
    const r = root!.getBoundingClientRect(), s = r.width / root!.offsetWidth || 1;
    menu = { x: Math.min((e.clientX - r.left) / s, root!.offsetWidth - 210), y: Math.min((e.clientY - r.top) / s, root!.offsetHeight - 220) };
  }
  const MENU = $derived<[string, () => void][]>([
    ["New Window", () => { termOn = true; up = true; }], ["Clock", () => (clockOn = !clockOn)], ["Shuffle Up", () => (up = !up)], ["Line Mode Browser", () => launch("linemode")], ["Quit...", () => sim.confirm(en("Завершить сеанс mwm?", "Quit Mwm?"), () => sim.exit(), { title: "Mwm" })],
  ]);

  // ---------- a small shell ----------
  let out = $state<string[]>(["hutcs% xrdb -merge .Xdefaults", "hutcs% erwise &", "[1] 417"]);
  let line = $state("");
  let box = $state<HTMLDivElement>();
  const files = HOSTS.map((h) => h.replace(".ice", ".html"));
  const pad = (n: number) => String(n).padStart(2, "0");
  function run(cmd: string) {
    const [c, a = ""] = cmd.trim().split(/\s+/);
    if (!c) return [];
    if (c === "ls") return [["README", ...files].join("  ")];
    if (c === "date") return [now.toString().slice(0, 24)];
    if (c === "cat" || c === "more") return a === "README" ? [en("Erwise: гипертекстовый браузер для X. Двойной щелчок по подчёркнутому слову.", "Erwise: a hypertext browser for X. Double click an underlined word."), en("Документация, увы, на финском.", "The documentation, alas, is in Finnish.")] : files.includes(a) ? [en("Это гипертекст. Попробуйте: erwise ", "This is hypertext. Try: erwise ") + a] : [`${a || c}: No such file or directory`];
    if (c === "erwise") { sim.go(files.includes(a) ? a.replace(".html", ".ice/") : a || "home.ice/"); up = false; return ["[1] 417"]; }
    if (c === "www") { launch("linemode"); return []; }
    if (c === "lynx") { launch("lynx"); return []; }
    if (c === "clear") { out = []; return []; }
    if (c === "exit" || c === "logout") { termOn = false; return []; }
    if (c === "help") return ["ls  cat  date  erwise  www  lynx  clear  exit"];
    return [`${c}: Command not found.`];
  }
  function enter(e: KeyboardEvent) {
    e.stopPropagation();
    if (e.key !== "Enter") return;
    const cmd = line;
    line = "";
    out = [...out, "hutcs% " + cmd];
    const r = run(cmd);
    if (r.length) out = [...out, ...r].slice(-120);
    queueMicrotask(() => box?.scrollTo({ top: 1e6 }));
  }
  const hand = (v: number, r: number) => `${50 + Math.sin(v * Math.PI * 2) * r} ${50 - Math.cos(v * Math.PI * 2) * r}`;
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="mwm" class:compact bind:this={root} onclick={rootMenu}>
  {#if !compact}
    {#if clockOn}
      <div class="w" style="left:{clock.x}px;top:{clock.y}px;width:{clock.w}px;height:{clock.h}px">
        <div class="t" onpointerdown={(e) => dragBy(e, clock, { bounds: { w: 1152, h: 900 } })}><span>xclock</span></div>
        <svg viewBox="0 0 100 100" role="img" aria-label="{now.getHours()}:{pad(now.getMinutes())}">
          {#each Array(60) as _, i (i)}<path d="M{hand(i / 60, i % 5 ? 45 : 41)}L{hand(i / 60, 47)}" stroke="#000" stroke-width={i % 5 ? 0.6 : 1.6} />{/each}
          <path d="M50 50L{hand((now.getHours() % 12) / 12 + now.getMinutes() / 720, 24)}" stroke="#000" stroke-width="5" /><path d="M50 50L{hand(now.getMinutes() / 60, 36)}" stroke="#000" stroke-width="3" />
        </svg>
      </div>
    {/if}
    {#if termOn}
      <div class="w" class:on={up} style="left:{term.x}px;top:{term.y}px;width:{term.w}px;height:{term.h}px;z-index:{up ? 5 : 1}" onpointerdown={() => (up = true)}>
        <div class="t" onpointerdown={(e) => dragBy(e, term, { bounds: { w: 1152, h: 900 } })}><span>xterm</span></div>
        <div class="x" bind:this={box} onclick={() => box?.querySelector("input")?.focus()}>
          {#each out as l, i (i)}<div>{l}</div>{/each}
          <label>hutcs%&nbsp;<input aria-label={en("Командная строка", "Command line")} bind:value={line} onkeydown={enter} spellcheck="false" autocomplete="off" autocapitalize="off" /></label>
        </div>
      </div>
    {/if}
  {/if}
  <div class="app" onpointerdowncapture={() => { up = false; menu = null; }}>{@render children()}</div>
  {#if menu}
    <div class="m" role="menu" style="left:{menu.x}px;top:{menu.y}px"><b>Root Menu</b>{#each MENU as [l, f] (l)}<button role="menuitem" onclick={() => { menu = null; f(); }}>{l}</button>{/each}</div>
  {/if}
</div>

<style>
  /* The X server's root weave: a 4 by 4 stipple of black and white. */
  .mwm { position: absolute; inset: 0; overflow: hidden; background: #8c8c8c url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='4' height='4' shape-rendering='crispEdges'%3E%3Cpath fill='%235a5a5a' d='M0 0h1v1H0zM1 1h1v1H1zM3 1h1v1H3zM2 2h1v1H2zM1 3h1v1H1zM3 3h1v1H3z'/%3E%3C/svg%3E"); }
  .app { position: absolute; inset: 0; z-index: 2; pointer-events: none; }
  .w { position: absolute; display: flex; flex-direction: column; padding: 6px; background: #80807f; box-shadow: inset 2px 2px #b9b9b6, inset -2px -2px #3f3f42; z-index: 1; }
  .w.on { background: #a69e7c; box-shadow: inset 2px 2px #dcd6bd, inset -2px -2px #5d573d; }
  .t { flex: none; height: 24px; margin-bottom: 3px; user-select: none; touch-action: none; font: italic 14px/22px Helvetica, Arial, sans-serif; color: #000; box-shadow: inset 1px 1px rgba(255, 255, 255, .45), inset -1px -1px rgba(0, 0, 0, .5); } .t span { padding: 0 10px; }
  svg { flex: 1; min-height: 0; background: #fff; }
  .x { flex: 1; min-height: 0; overflow: auto; padding: 4px 6px; background: #fff; color: #000; font: 13px/1.35 "Courier New", Courier, monospace; cursor: text; white-space: pre-wrap; }
  .x label { display: flex; } .x input { flex: 1; min-width: 0; padding: 0; border: 0; outline: 0; background: none; color: #000; font: inherit; }
  .m { position: absolute; z-index: 9; width: 200px; padding: 3px; background: #a69e7c; color: #000; font: 700 14px/1.2 Helvetica, Arial, sans-serif; box-shadow: inset 2px 2px #dcd6bd, inset -2px -2px #5d573d, 3px 3px 0 rgba(0, 0, 0, .35); }
  .m b { display: block; padding: 6px; text-align: center; border-bottom: 1px solid #5d573d; } .m button { display: block; width: 100%; padding: 7px 10px; border: 0; background: none; color: #000; font: inherit; text-align: left; cursor: default; } .m button:hover { box-shadow: inset 1px 1px #dcd6bd, inset -1px -1px #5d573d; }
</style>
