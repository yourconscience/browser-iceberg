<!--
  Zen's theme picker: up to three colour dots on a wheel make the space's gradient. Drag a dot, add
  or remove one, cycle harmonies, set opacity and grain, and pick light, dark or automatic.
-->
<script lang="ts" module>
  export interface Dot { x: number; y: number }
  export interface Theme { dots: Dot[]; op: number; tex: number; scheme: "auto" | "light" | "dark" }
  export const PRESETS: Theme[] = [
    { dots: [], op: 60, tex: 0, scheme: "auto" },
    { dots: [{ x: .62, y: -.28 }], op: 62, tex: 10, scheme: "auto" },
    { dots: [{ x: -.5, y: -.45 }, { x: .2, y: -.7 }], op: 66, tex: 10, scheme: "auto" },
    { dots: [{ x: -.2, y: .66 }, { x: .5, y: .5 }], op: 64, tex: 10, scheme: "auto" },
    { dots: [{ x: -.66, y: .1 }, { x: -.4, y: .6 }], op: 60, tex: 10, scheme: "auto" },
    { dots: [{ x: .7, y: .1 }, { x: -.35, y: -.6 }, { x: .1, y: .7 }], op: 70, tex: 20, scheme: "auto" },
  ];
  export const colorOf = (d: Dot, dark: boolean) => {
    const r = Math.min(1, Math.hypot(d.x, d.y)), h = Math.round((Math.atan2(d.y, d.x) * 180) / Math.PI + 360) % 360;
    return `hsl(${h} ${Math.round((35 + r * 50) * (dark ? 0.55 : 1))}% ${dark ? Math.round(44 - r * 12) : Math.round(88 - r * 22)}%)`;
  };
  export function gradient(t: Theme, dark: boolean): string {
    const base = dark ? "#1b1b1d" : "#ececf1";
    const c = t.dots.map((d) => `color-mix(in srgb, ${colorOf(d, dark)} ${t.op}%, ${base})`);
    if (!c.length) return base;
    if (c.length === 1) return c[0];
    if (c.length === 2) return `linear-gradient(-45deg, ${c[1]}, ${c[0]})`;
    return `linear-gradient(-5deg, ${c[0]} 10%, transparent 80%), radial-gradient(circle at 95% 0%, ${c[2]}, transparent 75%), radial-gradient(circle at 0% 0%, ${c[1]} 10%, transparent 70%), ${base}`;
  }
</script>

<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk, theme, dark, onchange }: { gk: Gk; theme: Theme; dark: boolean; onchange: (t: Theme) => void } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  let pad = $state<HTMLDivElement>();
  const set = (p: Partial<Theme>) => onchange({ ...theme, ...p });
  function at(e: PointerEvent): Dot {
    const r = pad!.getBoundingClientRect();
    let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    const l = Math.hypot(x, y); if (l > .94) { x *= .94 / l; y *= .94 / l; }
    return { x, y };
  }
  // Other dots keep their angle to the dragged one, so the harmony holds.
  function drag(e: PointerEvent, k: number) {
    e.preventDefault(); e.stopPropagation();
    const mv = (ev: PointerEvent) => {
      const p = at(ev), o = theme.dots[k], turn = Math.atan2(p.y, p.x) - Math.atan2(o.y, o.x), z = (Math.hypot(p.x, p.y) || .01) / (Math.hypot(o.x, o.y) || .01);
      set({ dots: theme.dots.map((d, i) => { if (i === k) return p; if (k) return d; const a = Math.atan2(d.y, d.x) + turn, l = Math.min(.94, Math.hypot(d.x, d.y) * z); return { x: Math.cos(a) * l, y: Math.sin(a) * l }; }) });
    };
    const up = () => { removeEventListener("pointermove", mv); removeEventListener("pointerup", up); };
    addEventListener("pointermove", mv); addEventListener("pointerup", up);
  }
  const spin = (d: Dot, deg: number): Dot => { const a = Math.atan2(d.y, d.x) + (deg * Math.PI) / 180, l = Math.hypot(d.x, d.y); return { x: Math.cos(a) * l, y: Math.sin(a) * l }; };
  function add() { const d = theme.dots; set({ dots: d.length ? [...d, spin(d[0], d.length === 1 ? 60 : 180)] : [{ x: .5, y: -.4 }] }); }
  let harm = 0;
  function harmony() { const d = theme.dots; if (d.length < 2) return; const H = [[60, 180], [120, 240], [30, -30], [180, 90]]; harm = (harm + 1) % H.length; set({ dots: d.map((x, i) => (i ? spin(d[0], H[harm][i - 1]) : x)) }); }
</script>

<div class="th">
  <div class="sc">{#each [["auto", "circle-half", T("Авто", "Auto")], ["light", "sun", T("Светлая", "Light")], ["dark", "moon", T("Тёмная", "Dark")]] as [k, ic, l] (k)}<button class:on={theme.scheme === k} onclick={() => set({ scheme: k as Theme["scheme"] })} title={l} aria-label={l}><GkIcon n={ic} /></button>{/each}</div>
  <div class="pad" bind:this={pad} role="presentation" onpointerdown={(e) => { if (!theme.dots.length) set({ dots: [at(e)] }); else drag(e, 0); }}>
    {#each theme.dots as d, i (i)}<button class="dot" class:main={!i} style:left="{(d.x + 1) * 50}%" style:top="{(d.y + 1) * 50}%" style:background={colorOf(d, dark)} onpointerdown={(e) => drag(e, i)} onclick={() => set({ dots: theme.dots.map((x, k) => (k === i ? spin(x, 24) : x)) })} aria-label={T("Цвет", "Color") + " " + (i + 1)}></button>{/each}
    {#if !theme.dots.length}<span class="tip">{T("Нажмите, чтобы добавить цвет", "Click to add a color")}</span>{/if}
    <div class="ops"><button disabled={theme.dots.length >= 3} onclick={add} aria-label={T("Добавить цвет", "Add color")}><GkIcon n="plus" size="13px" /></button><button disabled={!theme.dots.length} onclick={() => set({ dots: theme.dots.slice(0, -1) })} aria-label={T("Убрать цвет", "Remove color")}><GkIcon n="minus" size="13px" /></button><button disabled={theme.dots.length < 2} onclick={harmony} aria-label={T("Другое сочетание", "Next harmony")}><GkIcon n="shuffle" size="13px" /></button></div>
  </div>
  <div class="pre">{#each PRESETS as p, i (i)}<button style:background={gradient({ ...p, op: 90 }, dark)} onclick={() => onchange({ ...p, scheme: theme.scheme })} aria-label={T("Набор", "Preset") + " " + (i + 1)}></button>{/each}</div>
  <label>{T("Насыщенность", "Opacity")}<input type="range" min="15" max="100" value={theme.op} oninput={(e) => set({ op: +e.currentTarget.value })} /></label>
  <label>{T("Зернистость", "Texture")}<input type="range" min="0" max="100" step="10" value={theme.tex} oninput={(e) => set({ tex: +e.currentTarget.value })} /></label>
</div>

<style>
  .th { width: 300px; max-width: 100%; padding: 4px 14px 8px; display: grid; gap: 12px; margin: 0 auto; }
  .sc { display: flex; justify-content: center; gap: 4px; } .sc button { width: 36px; height: 30px; border: 0; border-radius: 8px; background: transparent; display: grid; place-items: center; } .sc button.on { background: var(--f-panel-hover); color: var(--f-accent); }
  .pad { position: relative; aspect-ratio: 1; border-radius: 14px; background: radial-gradient(circle, var(--f-hover) 1px, transparent 1.5px) 0 0 / 14px 14px, var(--f-field); touch-action: none; overflow: hidden; }
  .dot { position: absolute; width: 26px; height: 26px; padding: 0; border: 3px solid #fff; border-radius: 50%; transform: translate(-50%, -50%); box-shadow: 0 2px 8px rgba(0, 0, 0, .35); cursor: grab; touch-action: none; } .dot.main { width: 38px; height: 38px; }
  .tip { position: absolute; inset: 0; display: grid; place-items: center; color: var(--f-ink2); pointer-events: none; }
  .ops { position: absolute; left: 50%; bottom: 10px; transform: translateX(-50%); display: flex; gap: 4px; padding: 3px; border-radius: 10px; background: var(--f-panel); box-shadow: 0 2px 8px rgba(0, 0, 0, .2); } .ops button { width: 28px; height: 26px; border: 0; border-radius: 7px; background: transparent; display: grid; place-items: center; } .ops button:hover:not(:disabled) { background: var(--f-panel-hover); } .ops button:disabled { opacity: .35; }
  .pre { display: flex; justify-content: space-between; } .pre button { width: 34px; height: 34px; border-radius: 50%; border: 2px solid var(--f-panel-line); padding: 0; }
  label { display: grid; grid-template-columns: 104px 1fr; align-items: center; gap: 8px; } input { accent-color: var(--f-accent); min-width: 0; }
</style>
