<!-- Whale's sidebar toolbox: calculator, unit converter, stopwatch with laps. -->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  let { sim, onclose }: { sim: Sim; onclose?: () => void } = $props();
  const L = (ru: string, en: string) => sim.t(ru, en);
  let tool = $state<"calc" | "unit" | "watch">("calc");
  // calculator: a tiny left-to-right parser with the usual precedence
  let ex = $state("");
  let past = $state<string[]>([]);
  function evaluate(s: string): number | null {
    const t = s.replace(/×/g, "*").replace(/÷/g, "/").replace(/−/g, "-").replace(/,/g, ".").match(/\d+\.?\d*|\.\d+|[-+*/()%]/g);
    if (!t) return null;
    let i = 0;
    const atom = (): number => { const k = t[i++]; if (k === "(") { const v = sum(); if (t[i++] !== ")") throw 0; return v; } if (k === "-") return -atom(); const v = parseFloat(k); if (Number.isNaN(v)) throw 0; if (t[i] === "%") { i++; return v / 100; } return v; };
    const mul = (): number => { let v = atom(); while (t[i] === "*" || t[i] === "/") { const o = t[i++], r = atom(); v = o === "*" ? v * r : v / r; } return v; };
    const sum = (): number => { let v = mul(); while (t[i] === "+" || t[i] === "-") { const o = t[i++], r = mul(); v = o === "+" ? v + r : v - r; } return v; };
    try { const v = sum(); return i === t.length && Number.isFinite(v) ? Math.round(v * 1e10) / 1e10 : null; } catch { return null; }
  }
  const res = $derived(evaluate(ex));
  function key(k: string) {
    if (k === "C") ex = "";
    else if (k === "⌫") ex = ex.slice(0, -1);
    else if (k === "=") { if (res !== null && ex) { past = [`${ex} = ${res}`, ...past].slice(0, 6); ex = String(res).replace("-", "−"); } }
    else ex += k;
  }
  const KEYS = ["C", "(", ")", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "⌫", "="];
  // units
  const UNITS = $derived({
    len: { name: L("Длина", "Length"), u: { mm: 0.001, cm: 0.01, m: 1, km: 1000, in: 0.0254, ft: 0.3048, mi: 1609.344 } }, mass: { name: L("Масса", "Weight"), u: { g: 0.001, kg: 1, t: 1000, oz: 0.028349523125, lb: 0.45359237 } },
    temp: { name: L("Температура", "Temperature"), u: { "°C": 1, "°F": 1, K: 1 } }, data: { name: L("Данные", "Data"), u: { KB: 1, MB: 1024, GB: 1048576, TB: 1073741824 } },
  } as Record<string, { name: string; u: Record<string, number> }>);
  let kind = $state("len");
  let a = $state("m");
  let z = $state("ft");
  let val = $state("1");
  const toC = (v: number, u: string) => (u === "°F" ? ((v - 32) * 5) / 9 : u === "K" ? v - 273.15 : v);
  const fromC = (v: number, u: string) => (u === "°F" ? (v * 9) / 5 + 32 : u === "K" ? v + 273.15 : v);
  const conv = $derived.by(() => { const v = parseFloat(val.replace(",", ".")); if (Number.isNaN(v)) return ""; const r = kind === "temp" ? fromC(toC(v, a), z) : (v * UNITS[kind].u[a]) / UNITS[kind].u[z]; return String(Math.round(r * 1e6) / 1e6); });
  function setKind(k: string) { kind = k; [a, z] = k === "len" ? ["m", "ft"] : k === "mass" ? ["kg", "lb"] : k === "temp" ? ["°C", "°F"] : ["GB", "MB"]; }
  // stopwatch
  let on = $state(false);
  let ms = $state(0);
  let laps = $state<number[]>([]);
  $effect(() => { if (!on) return; const t0 = performance.now() - ms; const id = setInterval(() => (ms = performance.now() - t0), 47); return () => clearInterval(id); });
  const fmt = (x: number) => `${String(Math.floor(x / 60000)).padStart(2, "0")}:${String(Math.floor(x / 1000) % 60).padStart(2, "0")}.${String(Math.floor(x / 10) % 100).padStart(2, "0")}`;
</script>

<section class="tl" aria-label={L("Инструменты", "Toolbox")}>
  <header><b>{L("Инструменты", "Toolbox")}</b>{#if onclose}<button class="ib" aria-label={L("Закрыть", "Close")} onclick={onclose}><Icon name="x" /></button>{/if}</header>
  <nav>{#each [["calc", L("Калькулятор", "Calculator")], ["unit", L("Единицы", "Units")], ["watch", L("Секундомер", "Stopwatch")]] as [k, lab] (k)}<button class:on={tool === k} onclick={() => (tool = k as "calc")}>{lab}</button>{/each}</nav>
  {#if tool === "calc"}
    <div class="scr"><input bind:value={ex} placeholder="0" aria-label={L("Выражение", "Expression")} onkeydown={(e) => { if (e.key === "Enter") { e.preventDefault(); key("="); } }} /><output>{res === null ? "" : "= " + res}</output></div>
    <div class="keys">{#each KEYS as k (k)}<button class:op={/[÷×−+=]/.test(k)} class:eq={k === "="} onclick={() => key(k)} aria-label={k === "⌫" ? L("Стереть", "Backspace") : k === "C" ? L("Очистить", "Clear") : k}>{k}</button>{/each}</div>
    {#each past as p, i (i)}<button class="past" onclick={() => (ex = p.split(" = ")[1])}>{p}</button>{/each}
  {:else if tool === "unit"}
    <div class="un"><select value={kind} onchange={(e) => setKind(e.currentTarget.value)} aria-label={L("Величина", "Quantity")}>{#each Object.entries(UNITS) as [k, u] (k)}<option value={k}>{u.name}</option>{/each}</select>
      <div class="ur"><input bind:value={val} inputmode="decimal" aria-label={L("Значение", "Value")} /><select bind:value={a} aria-label={L("Из", "From")}>{#each Object.keys(UNITS[kind].u) as u (u)}<option>{u}</option>{/each}</select></div>
      <button class="swp" aria-label={L("Поменять местами", "Swap units")} onclick={() => { [a, z] = [z, a]; }}><Icon name="arrows-clockwise" /></button>
      <div class="ur"><output>{conv || "0"}</output><select bind:value={z} aria-label={L("В", "To")}>{#each Object.keys(UNITS[kind].u) as u (u)}<option>{u}</option>{/each}</select></div></div>
  {:else}
    <div class="sw"><strong>{fmt(ms)}</strong><div><button class="go" onclick={() => (on = !on)}>{on ? L("Стоп", "Stop") : L("Старт", "Start")}</button><button disabled={!ms} onclick={() => { if (on) laps = [ms, ...laps].slice(0, 20); else { ms = 0; laps = []; } }}>{on || !ms ? L("Круг", "Lap") : L("Сброс", "Reset")}</button></div>{#each laps as l, i (i)}<p><span>{L("Круг", "Lap")} {laps.length - i}</span>{fmt(l)}</p>{/each}</div>
  {/if}
</section>

<style>
  .tl { height: 100%; overflow: auto; padding: 0 14px 18px; background: var(--k-bg); color: var(--k-ink); font-size: 14px; } header { display: flex; align-items: center; justify-content: space-between; min-height: 50px; margin-right: -8px; font-size: 15px; } button { cursor: pointer; } .ib { width: 34px; height: 34px; display: grid; place-items: center; border: 0; border-radius: var(--k-r); background: transparent; } .ib:hover { background: var(--k-hi); }
  nav { display: flex; gap: 4px; padding: 4px; margin-bottom: 12px; border-radius: 10px; background: var(--k-field); } nav button { flex: 1; min-height: 32px; border: 0; border-radius: 7px; background: transparent; font-size: 12.5px; } nav .on { background: var(--k-pop); box-shadow: 0 1px 5px -1px rgba(0, 0, 0, .25); font-weight: 600; }
  .scr { padding: 12px 14px; border-radius: 12px; background: var(--k-field); text-align: right; } .scr input { width: 100%; border: 0; outline: 0; background: transparent; color: var(--k-ink); font: inherit; font-size: 24px; text-align: right; } .scr output { display: block; min-height: 24px; color: var(--k-mut); font-size: 16px; } .keys { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; margin: 10px 0; } .keys button { height: 46px; border: 0; border-radius: 10px; background: var(--k-field); font-size: 18px; } .keys button:hover { filter: brightness(.94); } .keys .op { color: var(--k-acc); font-weight: 600; } .keys .eq { background: var(--k-acc); color: #fff; } .past { display: block; width: 100%; padding: 8px; border: 0; border-bottom: 1px solid var(--k-line); background: transparent; text-align: right; color: var(--k-mut) !important; } .past:hover { background: var(--k-hi); }
  select, .ur input, .ur output { height: 42px; padding: 0 12px; border: 1px solid var(--k-line); border-radius: 10px; background: var(--k-field); color: var(--k-ink); font: inherit; min-width: 0; } .un { display: flex; flex-direction: column; gap: 10px; } .ur { display: grid; grid-template-columns: 1fr 92px; gap: 8px; } .ur output { display: flex; align-items: center; font-weight: 700; } .swp { align-self: center; width: 38px; height: 38px; display: grid; place-items: center; border: 1px solid var(--k-line); border-radius: 50%; background: transparent; font-size: 17px; } .swp:hover { color: var(--k-acc); }
  .sw { text-align: center; } .sw strong { display: block; margin: 18px 0; font-size: 38px; font-variant-numeric: tabular-nums; } .sw div { display: flex; gap: 8px; justify-content: center; margin-bottom: 14px; } .sw button { min-width: 110px; height: 42px; border: 1px solid var(--k-line); border-radius: 999px; background: transparent; } .sw button:disabled { opacity: .4; } .sw .go { background: var(--k-acc); border-color: transparent; color: #fff; font-weight: 600; } .sw p { display: flex; justify-content: space-between; margin: 0; padding: 9px 6px; border-bottom: 1px solid var(--k-line); font-variant-numeric: tabular-nums; }
</style>
