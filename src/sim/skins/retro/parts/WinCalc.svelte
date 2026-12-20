<!-- The Windows Calculator, standard view: memory, percent, square root, reciprocal; keyboard too. -->
<script lang="ts">
  import type { WinShell } from "../win.svelte";
  import MenuBar from "$sim/parts/MenuBar.svelte";
  import { SEP, type Menu } from "$sim/parts/menus";
  import { prefs } from "$lib/prefs.svelte";

  let { win, active }: { win: WinShell; active: boolean } = $props();
  const t = (ru: string, en: string) => win.t(ru, en);
  let cur = $state("0");
  let acc = $state<number | null>(null);
  let op = $state("");
  let fresh = $state(true);
  let last = $state<{ op: string; n: number } | null>(null);
  let mem = $state(0);
  let group = $state(false);
  const bad = $derived(cur === "E");
  const sepa = $derived(prefs.lang === "ru" ? "," : ".");
  const shown = $derived.by(() => {
    if (bad) return t("Деление на ноль невозможно.", "Cannot divide by zero.");
    let [a, f] = cur.split(".");
    if (group && !/e/.test(a)) a = a.replace(/\B(?=(\d{3})+(?!\d))/g, prefs.lang === "ru" ? " " : ",");
    return a + (f !== undefined ? sepa + f : cur.includes(".") ? sepa : /e|\./.test(cur) ? "" : sepa);
  });
  const str = (n: number) => (Number.isFinite(n) ? String(+n.toPrecision(13)) : "E");
  const calc = (a: number, o: string, b: number) => (o === "+" ? a + b : o === "-" ? a - b : o === "*" ? a * b : b === 0 ? NaN : a / b);
  function digit(d: string) {
    if (bad) clear();
    if (fresh) { cur = d === "." ? "0." : d; fresh = false; return; }
    if (d === "." && cur.includes(".")) return;
    if (cur.replace(/\D/g, "").length >= 13) return;
    cur = cur === "0" && d !== "." ? d : cur + d;
  }
  function operate(o: string) {
    if (bad) return;
    if (op && !fresh && acc !== null) cur = str(calc(acc, op, +cur));
    acc = +cur; op = o; fresh = true; last = null;
  }
  function equals() {
    if (bad) return;
    if (op && acc !== null) { const n = +cur; last = { op, n }; cur = str(calc(acc, op, n)); acc = null; op = ""; }
    else if (last) cur = str(calc(+cur, last.op, last.n));
    fresh = true;
  }
  function clear() { cur = "0"; acc = null; op = ""; fresh = true; last = null; }
  function press(k: string) {
    if (/^[\d.]$/.test(k)) return digit(k);
    if ("+-*/".includes(k) && k) return operate(k);
    if (k === "C") return clear();
    if (bad) return;
    switch (k) {
      case "=": equals(); break;
      case "CE": cur = "0"; fresh = true; break;
      case "BS": if (!fresh) cur = cur.length > 1 ? cur.slice(0, -1) : "0"; break;
      case "±": cur = str(-+cur); break;
      case "sqrt": cur = +cur < 0 ? "E" : str(Math.sqrt(+cur)); fresh = true; break;
      case "1/x": cur = +cur === 0 ? "E" : str(1 / +cur); fresh = true; break;
      case "%": cur = str(((acc ?? 0) * +cur) / 100); fresh = true; break;
      case "MS": mem = +cur; fresh = true; break;
      case "M+": mem += +cur; fresh = true; break;
      case "MR": cur = str(mem); fresh = true; break;
      case "MC": mem = 0; break;
    }
  }
  function onkeydown(e: KeyboardEvent) {
    if (!active || e.metaKey || e.ctrlKey || e.altKey || (e.target as HTMLElement).closest?.("input, textarea")) return;
    const k = e.key === "Enter" ? "=" : e.key === "Backspace" ? "BS" : e.key === "Delete" ? "CE" : e.key === "," ? "." : e.key;
    if (/^[\d.+\-*/=%]$/.test(k) || k === "BS" || k === "CE") { press(k); e.preventDefault(); e.stopPropagation(); }
  }
  const ROWS = [["MC", "7", "8", "9", "/", "sqrt"], ["MR", "4", "5", "6", "*", "%"], ["MS", "1", "2", "3", "-", "1/x"], ["M+", "0", "±", ".", "+", "="]];
  const menus = $derived<Menu[]>([
    { label: t("Правка", "Edit"), items: [
      { label: t("Копировать", "Copy"), key: "Ctrl+C", act: () => navigator.clipboard?.writeText(cur).catch(() => {}) },
      { label: t("Очистить", "Clear"), key: "Esc", act: clear },
    ] },
    { label: t("Вид", "View"), items: [{ label: t("Разделять группы разрядов", "Digit grouping"), checked: group, act: () => (group = !group) }] },
    { label: t("Справка", "Help"), items: [{ label: t("Справка", "Help Topics"), act: () => win.open("help") }, SEP, { label: t("О программе", "About Calculator"), act: () => win.open("about", { what: t("Калькулятор", "Calculator") }) }] },
  ]);
</script>

<svelte:window onkeydowncapture={onkeydown} />

<div class="calc k-{win.kind}">
  <MenuBar {menus} />
  <div class="out {win.kind}-field" role="status">{shown}</div>
  <div class="top">
    <span class="mem">{mem ? "M" : ""}</span>
    <button class="{win.kind}-btn r" onclick={() => press("BS")}>Backspace</button>
    <button class="{win.kind}-btn r" onclick={() => press("CE")}>CE</button>
    <button class="{win.kind}-btn r" onclick={() => press("C")}>C</button>
  </div>
  <div class="keys">
    {#each ROWS as row, i (i)}{#each row as k, j (k)}
      <button class="{win.kind}-btn" class:r={j === 0 || j > 3 && !(i === 1 && j === 5) && j !== 5 || k === "="} onclick={() => press(k)}>{k === "±" ? "+/-" : k === "." ? sepa : k}</button>
    {/each}{/each}
  </div>
</div>

<style>
  .calc { display: flex; flex-direction: column; flex: 1; min-height: 0; }
  .out { margin: 6px 8px; text-align: right; min-height: 22px; font-size: 13px; line-height: 16px; overflow: hidden; white-space: nowrap; }
  .top { display: grid; grid-template-columns: 36px 1.4fr 1fr 1fr; gap: 5px; padding: 0 8px 6px; }
  .mem { display: grid; place-items: center; box-shadow: inset -1px -1px #fff, inset 1px 1px #808080; }
  .keys { flex: 1; display: grid; grid-template-columns: repeat(6, 1fr); gap: 5px; padding: 0 8px 8px; }
  .calc button:not(:global(.mb-l, .mb-it)) { min-width: 0; padding: 0; color: #00009c; }
  .calc button.r { color: #d00000; }
</style>
