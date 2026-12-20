<!-- Minesweeper: the first click is always safe, right click (or the flag switch) marks mines, a click on an open number opens its neighbours. -->
<script lang="ts">
  import type { WinShell } from "../win.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, type Menu } from "$sim/parts/menus";

  let { win, onsize }: { win: WinShell; onsize: (w: number, h: number) => void } = $props();
  const t = (ru: string, en: string) => win.t(ru, en);
  interface Cell { m: boolean; o: boolean; f: boolean; n: number }
  const LEVELS = { beg: [9, 9, 10], int: [16, 16, 40] } as const;
  let level = $state<keyof typeof LEVELS>("beg");
  let cells = $state<Cell[]>([]);
  let phase = $state<"new" | "on" | "won" | "lost">("new");
  let time = $state(0);
  let press = $state(false);
  let flagMode = $state(false);
  // svelte-ignore state_referenced_locally
  let best = $state<Record<string, number>>(win.sim.getState("mines-best", {}));
  const W = $derived(LEVELS[level][0]);
  const H = $derived(LEVELS[level][1]);
  const M = $derived(LEVELS[level][2]);
  const left = $derived(M - cells.filter((c) => c.f).length);

  function fresh() { cells = Array.from({ length: LEVELS[level][0] * LEVELS[level][1] }, () => ({ m: false, o: false, f: false, n: 0 })); phase = "new"; time = 0; }
  fresh();
  function setLevel(l: keyof typeof LEVELS) { level = l; fresh(); onsize(LEVELS[l][0] * 16 + 48, LEVELS[l][1] * 16 + 140); }
  $effect(() => { if (phase !== "on") return; const i = setInterval(() => (time = Math.min(999, time + 1)), 1000); return () => clearInterval(i); });
  function around(i: number) {
    const x = i % W, y = Math.floor(i / W), out: number[] = [];
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const a = x + dx, b = y + dy; if ((dx || dy) && a >= 0 && b >= 0 && a < W && b < H) out.push(b * W + a); }
    return out;
  }
  function plant(safe: number) {
    const no = new Set([safe, ...around(safe)]);
    let k = M;
    while (k) { const i = Math.floor(Math.random() * cells.length); if (!cells[i].m && !no.has(i)) { cells[i].m = true; k--; } }
    cells.forEach((c, i) => (c.n = around(i).filter((j) => cells[j].m).length));
  }
  function reveal(i: number) {
    const q = [i];
    while (q.length) { const j = q.pop()!, c = cells[j]; if (c.o || c.f) continue; c.o = true; if (c.m) { phase = "lost"; return; } if (!c.n) q.push(...around(j)); }
  }
  function open(i: number) {
    if (phase === "won" || phase === "lost") return;
    if (phase === "new") { plant(i); phase = "on"; }
    const c = cells[i];
    if (c.o) { if (c.n && around(i).filter((j) => cells[j].f).length === c.n) around(i).forEach((j) => reveal(j)); else dip(i); }
    else reveal(i);
    if ((phase as string) === "lost") { win.sim.sound("error"); return; }
    if (cells.every((x) => x.o || x.m)) {
      phase = "won"; cells.forEach((x) => { if (x.m) x.f = true; });
      if (!best[level] || time < best[level]) { best = { ...best, [level]: Math.max(1, time) }; win.sim.setState("mines-best", $state.snapshot(best)); }
    }
  }
  // A press on an open number pushes its closed neighbours in for a moment, as in the real game.
  let dipped = $state<number[]>([]);
  let dipT: ReturnType<typeof setTimeout> | undefined;
  function dip(i: number) { dipped = around(i).filter((j) => !cells[j].o && !cells[j].f); clearTimeout(dipT); dipT = setTimeout(() => (dipped = []), 220); }
  $effect(() => () => clearTimeout(dipT));
  function flag(i: number) { if (phase !== "won" && phase !== "lost" && !cells[i].o) cells[i].f = !cells[i].f; }
  const click = (i: number) => (flagMode && !cells[i].o ? flag(i) : open(i));
  const led = (n: number) => (n < 0 ? "-" + String(Math.min(99, -n)).padStart(2, "0") : String(n).padStart(3, "0"));
  const menus = $derived<Menu[]>([
    { label: t("Игра", "Game"), items: [
      { label: t("Новая", "New"), key: "F2", act: fresh }, SEP,
      { label: t("Новичок", "Beginner"), checked: level === "beg", act: () => setLevel("beg") }, { label: t("Любитель", "Intermediate"), checked: level === "int", act: () => setLevel("int") }, SEP,
      { label: t("Ставить флажки щелчком", "Click places flags"), checked: flagMode, act: () => (flagMode = !flagMode) },
      { label: t("Лучшее время...", "Best Times..."), act: () => win.sim.alert(`${t("Новичок", "Beginner")}: ${best.beg ? best.beg + t(" с", " s") : t("нет", "none")}\n${t("Любитель", "Intermediate")}: ${best.int ? best.int + t(" с", " s") : t("нет", "none")}`, { title: t("Чемпионы по сапёрному делу", "Fastest Mine Sweepers") }) },
    ] },
    { label: t("Справка", "Help"), items: [{ label: t("О программе", "About Minesweeper"), act: () => win.open("about", { what: t("Сапёр", "Minesweeper") }) }] },
  ]);
</script>

<div class="mines">
  <MenuBar {menus} />
  <div class="box">
    <div class="head">
      <span class="led">{led(left)}</span>
      <button class="face" onclick={fresh} aria-label={t("Новая игра", "New game")}>
        <svg viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="#ffe100" stroke="#000" />
          {#if phase === "lost"}<path d="M5 6l3 3M8 6L5 9M12 6l3 3M15 6l-3 3M6 14.500q4-4 8 0" stroke="#000" fill="none" stroke-width="1.300" />
          {:else if phase === "won"}<path d="M3 7h14M4 7c0 4 5 4 5 0M11 7c0 4 5 4 5 0" stroke="#000" fill="#000" /><path d="M6 13q4 3 8 0" stroke="#000" fill="none" stroke-width="1.300" />
          {:else if press}<circle cx="7" cy="8" r="1.200" /><circle cx="13" cy="8" r="1.200" /><circle cx="10" cy="13.500" r="1.800" fill="none" stroke="#000" stroke-width="1.200" />
          {:else}<circle cx="7" cy="8" r="1.200" /><circle cx="13" cy="8" r="1.200" /><path d="M6 12q4 4 8 0" stroke="#000" fill="none" stroke-width="1.300" />{/if}
        </svg>
      </button>
      <span class="led">{led(time)}</span>
    </div>
    <div class="field" style:--w={W} role="grid" tabindex="-1" onpointerdown={(e) => { if (e.button === 0) press = true; }} onpointerup={() => (press = false)} onpointerleave={() => (press = false)}>
      {#each cells as c, i (i)}
        {#if c.o}
          <button class="c o n{c.n}" class:boom={c.m} aria-label="{i % W + 1}, {Math.floor(i / W) + 1}: {c.m ? '*' : c.n}" onclick={() => open(i)} disabled={!c.n && !c.m}>{#if c.m}<i class="mine"></i>{:else if c.n}{c.n}{/if}</button>
        {:else}
          <button class="c" class:dip={dipped.includes(i)} aria-label="{i % W + 1}, {Math.floor(i / W) + 1}" disabled={phase === "won" || phase === "lost"} onclick={() => click(i)} oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); flag(i); }}>
            {#if c.f}<svg viewBox="0 0 10 10" aria-label={t("флажок", "flag")}><path d="M5 1v7M3 8.500h4" stroke="#000" stroke-width="1.200"/><path d="M5 1L1.500 3 5 5z" fill="#e00000"/>{#if phase === "lost" && !c.m}<path d="M1 1l8 8M9 1L1 9" stroke="#e00000"/>{/if}</svg>{:else if c.m && phase === "lost"}<i class="mine"></i>{/if}
          </button>
        {/if}
      {/each}
    </div>
  </div>
</div>

<style>
  .mines { display: flex; flex-direction: column; flex: 1; background: #c0c0c0; user-select: none; }
  .box { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 8px; box-shadow: inset 2px 2px #fff; }
  .head { display: flex; justify-content: space-between; align-items: center; padding: 4px 6px; align-self: stretch; box-shadow: inset -2px -2px #fff, inset 2px 2px #808080; }
  .led { background: #000; color: #f00; font: 700 20px/22px "Courier New", monospace; padding: 0 2px; letter-spacing: 1px; text-shadow: 0 0 3px rgba(255, 0, 0, .6); box-shadow: inset 1px 1px #808080, inset -1px -1px #fff; }
  .face { width: 26px; height: 26px; padding: 2px; border: 0; background: #c0c0c0; box-shadow: inset 2px 2px #fff, inset -2px -2px #808080, 0 0 0 1px #808080; cursor: default; }
  .face:active { box-shadow: inset 2px 2px #808080, 0 0 0 1px #808080; }
  .face svg { width: 100%; height: 100%; display: block; }
  .field { display: grid; grid-template-columns: repeat(var(--w), 16px); padding: 3px; box-shadow: inset 3px 3px #808080, inset -3px -3px #fff; touch-action: manipulation; }
  .c { width: 16px; height: 16px; padding: 0; border: 0; background: #c0c0c0; box-shadow: inset 2px 2px #fff, inset -2px -2px #808080; font: 700 13px/16px Arial, sans-serif; cursor: default; display: grid; place-items: center; color: #000; }
  .c svg { width: 11px; height: 11px; }
  .o { box-shadow: inset 1px 1px #808080; }
  .dip { box-shadow: inset 1px 1px #808080; }
  .boom { background: #f00; }
  .mine { width: 9px; height: 9px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #fff 0 1.500px, #000 2px); box-shadow: 0 0 0 1px #000; }
  .n1 { color: #0000ff; } .n2 { color: #008000; } .n3 { color: #ff0000; } .n4 { color: #000080; } .n5 { color: #800000; } .n6 { color: #008080; } .n7 { color: #000; } .n8 { color: #808080; }
  :global(.compact) .field { grid-template-columns: repeat(var(--w), minmax(0, 34px)); width: 100%; max-width: calc(var(--w) * 34px + 6px); }
  :global(.compact) .c { width: 100%; height: auto; aspect-ratio: 1; font-size: 18px; }
  :global(.compact) .c svg { width: 60%; height: 60%; }
  :global(.compact) .face { width: 44px; height: 44px; }
</style>
