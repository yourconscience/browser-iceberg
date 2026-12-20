<!-- The virtual gamepad: a stick, a cross and four buttons. It only reports; the page or the game decides what they do. -->
<script lang="ts" module>
  /** State a game reads every frame. */
  export class PadState { x = 0; y = 0; a = false; b = false }
</script>
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  type Btn = "a" | "b" | "x" | "y";
  interface Props { pad: PadState; t: (ru: string, en: string) => string; names: Record<Btn, string>; oncross: (k: string) => void; onbutton: (b: Btn) => void; close?: () => void }
  let { pad, t, names, oncross, onbutton, close }: Props = $props();
  let sx = $state(0);
  let sy = $state(0);
  let on = $state<Record<string, boolean>>({});
  let rep: ReturnType<typeof setInterval> | undefined;
  $effect(() => () => { clearInterval(rep); pad.x = pad.y = 0; });
  function stick(e: PointerEvent) { const r = (e.currentTarget as HTMLElement).getBoundingClientRect(); let x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1; const d = Math.hypot(x, y); if (d > 1) { x /= d; y /= d; } pad.x = sx = x; pad.y = sy = y; }
  function centre() { pad.x = pad.y = sx = sy = 0; }
  /** The stick pressed from a keyboard: a short push down. */
  function nudge() { pad.y = sy = 1; setTimeout(centre, 220); }
  const CROSS = $derived<[string, string, string, string][]>([["ArrowUp", "u", "caret-up", t("Вверх", "Up")], ["ArrowLeft", "l", "caret-left", t("Влево", "Left")], ["ArrowRight", "r", "caret-right", t("Вправо", "Right")], ["ArrowDown", "d", "caret-down", t("Вниз", "Down")]]);
  function hit(k: string) { on[k] = true; const v = { ArrowLeft: -1, ArrowRight: 1 }[k]; if (v) pad.x = v; oncross(k); clearInterval(rep); rep = setInterval(() => oncross(k), 260); }
  function off(k: string) { if (!on[k]) return; on[k] = false; clearInterval(rep); if (k === "ArrowLeft" || k === "ArrowRight") pad.x = 0; }
  function down(b: Btn) { on[b] = true; if (b === "a" || b === "b") pad[b] = true; }
  function up(b: Btn) { on[b] = false; if (b === "a" || b === "b") pad[b] = false; }
</script>

<div class="gp" role="group" aria-label={t("Геймпад", "Gamepad")}>
  <button class="stick" aria-label={t("Стик: прокрутка", "Stick: scrolling")} onpointerdown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); stick(e); }} onpointermove={(e) => e.buttons && stick(e)} onpointerup={centre} onpointercancel={centre} onclick={(e) => { if (e.detail === 0) nudge(); }}><i style:transform="translate({sx * 26}px, {sy * 26}px)"></i></button>
  <div class="cross">{#each CROSS as [k, c, ic, l] (k)}<button class={c} class:on={on[k]} aria-label={l} onpointerdown={() => hit(k)} onpointerup={() => off(k)} onpointerleave={() => off(k)} onpointercancel={() => off(k)} onclick={(e) => { if (e.detail === 0) { hit(k); setTimeout(() => off(k), 170); } }}><Icon name={ic} size="18px" /></button>{/each}</div>
  <div class="abxy">{#each ["y", "x", "b", "a"] as const as c (c)}<button class={c} class:on={on[c]} aria-label="{c.toUpperCase()}: {names[c]}" onpointerdown={() => down(c)} onpointerup={() => up(c)} onpointerleave={() => up(c)} onclick={() => onbutton(c)}>{c.toUpperCase()}</button>{/each}</div>
  <p>{#each ["a", "b", "x", "y"] as const as c (c)}<span><b>{c.toUpperCase()}</b> {names[c]}</span>{/each}</p>
  {#if close}<button class="x0" onclick={close} aria-label={t("Убрать геймпад", "Hide the gamepad")}><Icon name="x" size="18px" /></button>{/if}
</div>

<style>
  .gp { position: relative; flex: none; display: grid; grid-template-columns: 1fr 1fr 1.1fr; align-items: center; justify-items: center; gap: 2px 4px; padding: 14px 8px 8px; background: rgba(30, 35, 42, .86); color: #fff; touch-action: none; user-select: none; -webkit-user-select: none; box-shadow: 0 -2px 10px rgba(0, 0, 0, .4); }
  .stick { width: 100px; height: 100px; padding: 0; border: 0; border-radius: 50%; background: radial-gradient(#4b5563, #262c34); box-shadow: inset 0 0 0 2px rgba(255, 255, 255, .25); display: grid; place-items: center; touch-action: none; } .stick i { width: 48px; height: 48px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #cfd6de, #6b7583); box-shadow: 0 3px 7px rgba(0, 0, 0, .6); pointer-events: none; }
  .cross, .abxy { position: relative; width: 108px; height: 108px; } .cross button, .abxy button { position: absolute; padding: 0; border: 0; display: grid; place-items: center; touch-action: none; } .cross button { width: 38px; height: 38px; background: #5a6472; border-radius: 5px; } .u { left: 35px; top: 0; } .d { left: 35px; bottom: 0; } .l { left: 0; top: 35px; } .r { right: 0; top: 35px; } .cross .on { background: var(--h-acc); }
  .abxy button { width: 40px; height: 40px; border-radius: 50%; font: 700 16px/1 var(--a-font); box-shadow: 0 2px 4px rgba(0, 0, 0, .5), inset 0 1px 1px rgba(255, 255, 255, .5); } .y { left: 34px; top: 0; background: #d9a400; } .x { left: 0; top: 34px; background: #2f74d0; } .b { right: 0; top: 34px; background: #cc3b30; } .a { left: 34px; bottom: 0; background: #3b9a43; } .abxy .on { filter: brightness(1.5); transform: translateY(1px); }
  p { grid-column: 1 / -1; display: flex; flex-wrap: wrap; justify-content: center; gap: 2px 12px; margin: 6px 0 0; font-size: 12px; opacity: .85; } .x0 { position: absolute; right: 0; top: 0; width: 40px; height: 34px; padding: 0; border: 0; background: transparent; display: grid; place-items: center; }
</style>
