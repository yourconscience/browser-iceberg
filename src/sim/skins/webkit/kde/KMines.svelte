<!-- KMines: a real 9 by 9 minefield with ten mines. Right click or the flag switch marks a mine. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  let { sim }: { sim: Sim } = $props();
  const N = 9, M = 10;
  interface Cell { mine: boolean; open: boolean; flag: boolean; n: number }
  const blank = (): Cell[] => Array.from({ length: N * N }, () => ({ mine: false, open: false, flag: false, n: 0 }));
  let cells = $state<Cell[]>(blank());
  let phase = $state<"new" | "play" | "won" | "lost">("new");
  let flagging = $state(false);
  let secs = $state(0);
  const left = $derived(M - cells.filter((c) => c.flag).length);
  $effect(() => { if (phase !== "play") return; const t = setInterval(() => secs++, 1000); return () => clearInterval(t); });
  const around = (i: number) => {
    const x = i % N, y = (i / N) | 0, out: number[] = [];
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) if ((a || b) && x + a >= 0 && x + a < N && y + b >= 0 && y + b < N) out.push((y + b) * N + x + a);
    return out;
  };
  function fresh() { cells = blank(); phase = "new"; secs = 0; }
  function lay(first: number) {
    const no = new Set([first, ...around(first)]);
    let k = M;
    while (k) { const i = (Math.random() * N * N) | 0; if (!no.has(i) && !cells[i].mine) { cells[i].mine = true; k--; } }
    cells.forEach((c, i) => (c.n = around(i).filter((j) => cells[j].mine).length));
    phase = "play";
  }
  function open(i: number) {
    if (phase === "won" || phase === "lost") { fresh(); return; }
    if (flagging) { flag(i); return; }
    if (phase === "new") lay(i);
    if (cells[i].flag || cells[i].open) return;
    if (cells[i].mine) { cells[i].open = true; phase = "lost"; cells.forEach((c) => { if (c.mine) c.open = true; }); sim.sound("error"); return; }
    const q = [i];
    while (q.length) { const j = q.pop()!; if (cells[j].open || cells[j].flag) continue; cells[j].open = true; if (!cells[j].n) q.push(...around(j)); }
    if (cells.filter((c) => !c.open).length === M) { phase = "won"; cells.forEach((c) => { if (c.mine) c.flag = true; }); sim.sound("chime"); }
  }
  function flag(i: number) { if (phase !== "won" && phase !== "lost" && !cells[i].open) { cells[i].flag = !cells[i].flag; } }
</script>

<div class="km">
  <div class="km-h">
    <span class="lcd">{String(Math.max(0, left)).padStart(3, "0")}</span>
    <button class="kbtn" onclick={fresh}>{phase === "won" ? sim.t("Победа! Ещё раз", "You won! Again") : phase === "lost" ? sim.t("Бум! Ещё раз", "Boom! Again") : sim.t("Новая игра", "New Game")}</button>
    <span class="lcd">{String(Math.min(999, secs)).padStart(3, "0")}</span>
  </div>
  <div class="km-g" role="grid">
    {#each cells as c, i (i)}
      <button class="c n{c.n}" class:open={c.open} class:mine={c.open && c.mine} onclick={() => open(i)} oncontextmenu={(e) => { e.preventDefault(); e.stopPropagation(); flag(i); }} aria-label="{(i % N) + 1}:{((i / N) | 0) + 1}">
        {#if c.open}{c.mine ? "✹" : c.n || ""}{:else if c.flag}<span class="fl">⚑</span>{/if}
      </button>
    {/each}
  </div>
  <label class="kchk"><input type="checkbox" bind:checked={flagging} /> {sim.t("Ставить флажки (или правый щелчок)", "Place flags (or right click)")}</label>
</div>

<style>
  .km { padding: 10px; display: grid; gap: 8px; justify-items: center; background: #efefef; flex: 1; align-content: center; }
  .km-h { display: flex; justify-content: space-between; align-items: center; width: 234px; }
  .lcd { background: #10251a; color: #7dff9a; font: 700 18px/1 "JetBrains Mono", monospace; padding: 4px 6px; border: 1px solid #555; border-radius: 2px; }
  .km-g { display: grid; grid-template-columns: repeat(9, 26px); border: 1px solid #6b7688; }
  .c { width: 26px; height: 26px; padding: 0; border: 1px solid #8b96a8; background: linear-gradient(#fbfcfd, #c9d0da); font: 700 14px/1 "DejaVu Sans", Verdana, sans-serif !important; cursor: default; }
  .c:hover { filter: brightness(1.04); }
  .c.open { background: #f6f7f9; border-color: #d4d9e0; }
  .c.mine { background: #f0a195; color: #000; }
  .fl { color: #c22a1c; }
  .n1 { color: #1b46c4; } .n2 { color: #1d7d22; } .n3 { color: #c22a1c; } .n4 { color: #27187a; } .n5 { color: #7a1818; } .n6 { color: #127a7a; } .n7, .n8 { color: #000; }
</style>
