<!-- The virtual trackpad: a see-through pad over the page moves a mouse arrow; a tap or the left button clicks, the strip on the right scrolls. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import type { LinkNav } from "../../oldphones/kit/nav.svelte";
  let { m, nav, close }: { m: Mob<any>; nav: LinkNav; close: () => void } = $props();
  let root: HTMLDivElement;
  let x = $state(170);
  let y = $state(120);
  let press = $state(false);
  let from: { x: number; y: number; t: number; far: number } | null = null;
  const k = () => root.getBoundingClientRect().width / (root.offsetWidth || 1);
  /** What the arrow points at on the page. */
  function under(): HTMLElement | null {
    const r = root.getBoundingClientRect(), s = k(), vp = nav.vp;
    const e = document.elementsFromPoint(r.left + x * s, r.top + y * s).find((n) => vp?.contains(n) && n !== vp);
    return e?.closest<HTMLElement>("a[href], input, button, select") ?? null;
  }
  function move(dx: number, dy: number) {
    const W = root.offsetWidth, H = root.offsetHeight, vp = nav.vp;
    x = Math.max(1, Math.min(W - 6, x + dx));
    const ny = y + dy;
    if (vp && ny < 12) vp.scrollTop += ny - 12; else if (vp && ny > H - 20) vp.scrollTop += ny - (H - 20);
    y = Math.max(2, Math.min(H - 10, ny));
    const u = under();
    if (u !== nav.cur) nav.set(u, false);
  }
  function click() {
    press = true; setTimeout(() => (press = false), 140);
    const u = under();
    if (!u) { (document.activeElement as HTMLElement | null)?.blur?.(); return; }
    if (u instanceof HTMLInputElement && !/^(submit|button|checkbox|radio)$/.test(u.type)) u.focus({ preventScroll: true }); else u.click();
  }
  function right() { const a = under()?.closest("a"); if (a) m.ctx = { href: a.getAttribute("href")!, text: a.textContent!.trim() }; else m.say(m.t("Наведите стрелку на ссылку", "Point the arrow at a link")); }
  function down(e: PointerEvent) { (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY, t: performance.now(), far: 0 }; }
  function drag(e: PointerEvent) { if (!from) return; const s = k(), dx = (e.clientX - from.x) / s, dy = (e.clientY - from.y) / s, g = 1.3 + Math.min(1.6, Math.hypot(dx, dy) / 9); from = { ...from, x: e.clientX, y: e.clientY, far: from.far + Math.hypot(dx, dy) }; move(dx * g, dy * g); }
  function up() { if (from && from.far < 5 && performance.now() - from.t < 350) click(); from = null; }
  let sy = 0;
  // The page moved or changed: look again what is under the arrow.
  $effect(() => { const vp = nav.vp; if (!vp) return; const f = () => { const u = under(); if (u !== nav.cur) nav.set(u, false); }; vp.addEventListener("scroll", f); return () => { vp.removeEventListener("scroll", f); nav.set(null); }; });
  /** Arrow keys of the computer keyboard. */
  export function key(e: string): boolean { const d = { ArrowUp: [0, -14], ArrowDown: [0, 14], ArrowLeft: [-14, 0], ArrowRight: [14, 0] }[e]; if (d) { move(d[0], d[1]); return true; } if (e === "Enter") { click(); return true; } return false; }
</script>

<div class="tp" bind:this={root}>
  <svg class="arrow" class:press style:transform="translate({x}px, {y}px)" viewBox="0 0 14 20" aria-hidden="true">{#if nav.cur}<path d="M5 1.500v8L3.200 8c-1-.800-2.200.200-1.500 1.500l3.300 7c.500 1 1 1.500 2.200 1.500h3.300c2 0 3-1.300 3-3.300V8.500c0-1.800-2.300-1.800-2.300-.300 0-1.700-2.200-1.900-2.200-.300 0-1.600-2-1.800-2-.200V1.500C6.800-.200 5-.200 5 1.500z" />{:else}<path d="M1 1v15l4-3.500 2.500 6 2.500-1-2.500-5.800H13z" />{/if}</svg>
  <div class="pad" role="group" aria-label={m.t("Тачпад", "Trackpad")}>
    <div class="hd"><span>{m.t("Тачпад", "Trackpad")}</span><button onclick={close} aria-label={m.t("Убрать тачпад", "Hide the trackpad")}><Icon name="x" size="18px" /></button></div>
    <div class="mid">
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="sf" onpointerdown={down} onpointermove={drag} onpointerup={up} onpointercancel={() => (from = null)}></div>
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="sc" onpointerdown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); sy = e.clientY; }} onpointermove={(e) => { if (e.buttons && nav.vp) { nav.vp.scrollTop += ((e.clientY - sy) / k()) * 4; sy = e.clientY; } }}><Icon name="caret-up" size="16px" /><i></i><Icon name="caret-down" size="16px" /></div>
    </div>
    <div class="bt"><button onclick={click} aria-label={m.t("Левая кнопка мыши", "Left mouse button")}></button><button onclick={right} aria-label={m.t("Правая кнопка мыши", "Right mouse button")}></button></div>
  </div>
</div>

<style>
  .tp { position: absolute; inset: 0; z-index: 12; pointer-events: none; overflow: hidden; } .arrow { position: absolute; left: -1px; top: -1px; z-index: 2; width: 20px; height: 28px; fill: #fff; stroke: #16191c; stroke-width: 1.2; filter: drop-shadow(1px 2px 2px rgba(0, 0, 0, .45)); } .arrow.press { fill: #ffd24a; }
  .pad { position: absolute; left: 50%; bottom: 10px; width: min(300px, calc(100% - 24px)); transform: translateX(-50%); pointer-events: auto; border-radius: 8px; background: rgba(38, 44, 52, .8); color: #fff; box-shadow: 0 3px 14px rgba(0, 0, 0, .5), inset 0 0 0 1px rgba(255, 255, 255, .18); overflow: hidden; }
  .hd { display: flex; align-items: center; justify-content: space-between; height: 30px; padding-left: 12px; font-size: 12.5px; opacity: .9; } .hd button { width: 44px; height: 30px; border: 0; background: transparent; display: grid; place-items: center; }
  .mid { display: flex; height: 132px; gap: 1px; } .sf { flex: 1; touch-action: none; cursor: move; background: rgba(255, 255, 255, .1); } .sc { width: 42px; touch-action: none; cursor: ns-resize; display: flex; flex-direction: column; align-items: center; justify-content: space-between; padding: 8px 0; background: rgba(255, 255, 255, .17); } .sc i { width: 4px; flex: 1; margin: 6px 0; border-radius: 2px; background: repeating-linear-gradient(rgba(255, 255, 255, .7) 0 2px, transparent 2px 7px); }
  .bt { display: flex; gap: 1px; margin-top: 1px; } .bt button { flex: 1; height: 44px; border: 0; background: rgba(255, 255, 255, .22); } .bt button:active { background: var(--h-acc); }
</style>
