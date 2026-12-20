<!--
  The first iPhone (2007, iPhone OS 1): a 320x480 glossy world. The round Home button really goes to
  the Home Screen, the top button puts the phone to sleep (slide to unlock), the ring switch and the
  volume keys drive the site's sounds. The phone stays whole on a real phone: its button is the point.
  The browser gets the 320x460 under the status bar. A tap on the status bar calls phone.toTop, the
  plus and minus under the phone call phone.pinch: the visible stand-in for a two-finger gesture.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import Icon from "$lib/Icon.svelte";
  import Device from "$sim/parts/Device.svelte";
  import Iphone1Apps, { type App1 } from "$sim/skins/ios/parts/Iphone1Apps.svelte";
  import { phoneOf, drag } from "$sim/skins/ios/parts/phone.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, compact, children }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  const size = $derived<[number, number]>(b.sim.device ?? [320, 480]);

  let clock = $state(new Date());
  $effect(() => { const t = setInterval(() => (clock = new Date()), 5000); return () => clearInterval(t); });
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-US");
  const time = $derived(clock.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }));

  let app = $state<App1 | null>(null);
  let away = $state(false);
  let asleep = $state<"off" | "lock" | null>(null);
  let slid = $state(0);
  let vol = $state(prefs.sound ? 10 : 0);
  let hud = $state<"vol" | "ring" | null>(null);
  let hudT: ReturnType<typeof setTimeout> | undefined;
  let dim = $state(1);
  $effect(() => { if (!phone.home) { away = false; return; } const t = setTimeout(() => (away = true), prefs.reducedMotion ? 0 : 300); return () => clearTimeout(t); });

  function show(k: "vol" | "ring") { hud = k; clearTimeout(hudT); hudT = setTimeout(() => (hud = null), 1300); }
  function home() {
    (document.activeElement as HTMLElement)?.blur?.();
    play("click");
    if (asleep) { asleep = asleep === "off" ? "lock" : asleep; return; }
    if (phone.home && !app) { phone.home = false; return; }
    app = null; phone.home = true;
  }
  function setVol(d: number) { vol = Math.min(16, Math.max(0, vol + d)); if (vol > 0 !== prefs.sound) prefs.setSound(vol > 0); show("vol"); play("click"); }
  function ring() { const on = !prefs.sound; prefs.setSound(on); vol = on ? Math.max(8, vol) : 0; show("ring"); play("chime"); }
  function sleep() { (document.activeElement as HTMLElement)?.blur?.(); play("click"); asleep = asleep === null ? "off" : asleep === "off" ? "lock" : "off"; }
  function unlock() { asleep = null; slid = 0; play("click"); }
  const slide = { axis: "x" as const, move: (d: number) => (slid = Math.min(196, Math.max(0, d))), end: (d: number) => { if (d > 160) unlock(); else slid = 0; } };
</script>

{#snippet body()}
  <div class="case">
    <button class="k ring" class:off={!prefs.sound} onclick={ring} aria-label={T("Переключатель звонка", "Ring/Silent switch")} title={T("Переключатель звонка", "Ring/Silent switch")}></button>
    <button class="k up" onclick={() => setVol(2)} aria-label={T("Громче", "Volume up")} title={T("Громче", "Volume up")}></button>
    <button class="k dn" onclick={() => setVol(-2)} aria-label={T("Тише", "Volume down")} title={T("Тише", "Volume down")}></button>
    <button class="k pw" onclick={sleep} aria-label={T("Кнопка сна", "Sleep/Wake button")} title={T("Кнопка сна", "Sleep/Wake button")}></button>
    <i class="ear"></i>
    <button class="hm" onclick={home} aria-label={T("Кнопка «Домой»", "Home button")} title={T("Кнопка «Домой»", "Home button")}><i></i></button>
  </div>
{/snippet}

<div class="desk" class:night={sim.dark} class:compact>
  <div class="dv">
    <Device {size} pad={[92, 21, 100, 21]} max={1.34} {body}>
      <div class="s">
        <button class="sb" class:black={phone.home || !!asleep} onclick={() => phone.toTop?.()} tabindex="-1" aria-label={T("Строка состояния: к началу страницы", "Status bar: scroll to top")}>
          <span class="l"><svg viewBox="0 0 22 10" width="20" height="9" fill="currentColor">{#each [3, 4.5, 6, 8, 10] as h, i (i)}<rect x={i * 4.4} y={10 - h} width="3.2" height={h} rx=".5" />{/each}</svg> {T("Льдина", "Floe")} <em>E</em></span><b>{asleep === "lock" ? "" : time}</b><span class="r"><i class="bt"><i></i></i></span>
        </button>
        <div class="area">
          {#if phone.home}<Iphone1Apps {sim} {clock} bind:app bind:dim onopen={() => (phone.home = false)} />{/if}
          <div class="br" class:home={phone.home} class:away>{@render children()}</div>
        </div>
        {#if asleep === "lock"}
          <div class="lock" role="dialog" aria-label={T("Экран блокировки", "Lock screen")}>
            <div class="lt"><b>{time}</b><span>{clock.toLocaleDateString(loc, { weekday: "long", month: "long", day: "numeric" })}</span></div>
            <div class="wp"></div>
            <div class="lb"><div class="tr"><span style:opacity={1 - slid / 70}>{T("разблокируйте", "slide to unlock")}</span><button use:drag={slide} onclick={unlock} style:transform="translateX({slid}px)" aria-label={T("Разблокировать", "Slide to unlock")}><Icon name="arrow-right" size="26px" /></button></div></div>
          </div>
        {:else if asleep === "off"}<button class="dark" onclick={() => (asleep = "lock")} aria-label={T("Разбудить экран", "Wake the screen")}></button>{/if}
        {#if hud}<div class="hud1" aria-hidden="true"><Icon name={hud === "ring" ? (prefs.sound ? "bell" : "bell-slash") : vol ? "speaker-high" : "speaker-slash"} size="74px" /><b>{hud === "ring" ? (prefs.sound ? T("Звонок", "Ringer") : T("Без звука", "Silent")) : T("Звонок", "Ringer")}</b>{#if hud === "vol"}<div>{#each { length: 16 } as _, i (i)}<i class:on={i < vol}></i>{/each}</div>{/if}</div>{/if}
        {#if dim < 1}<div class="dim" style:opacity={1 - dim}></div>{/if}
        <div class="glass"></div>
      </div>
    </Device>
  </div>
  <div class="tips"><button onclick={() => phone.pinch?.(-1)} disabled={phone.home || !!asleep} aria-label={T("Свести пальцы: мельче", "Pinch in: smaller")}><Icon name="minus" size="20px" /></button><span>{T("Двойной щелчок по колонке увеличивает её", "Double-tap a column to zoom in")}</span><button onclick={() => phone.pinch?.(1)} disabled={phone.home || !!asleep} aria-label={T("Развести пальцы: крупнее", "Spread: larger")}><Icon name="plus" size="20px" /></button></div>
</div>

<style>
  /* Keeps a phone larger than its area centred: the grid track must not grow to its unscaled size. */
  .desk { color-scheme: light; }
  .dv :global(.dev-area) { grid-template: 100% / 100%; }
  .desk { position: absolute; inset: 0; display: flex; flex-direction: column; background: radial-gradient(60% 55% at 50% 42%, #fdfdfb, transparent 72%), linear-gradient(#dcdad4, #b9b5ab); } .desk.night { background: radial-gradient(55% 52% at 50% 40%, #35332f, transparent 72%), linear-gradient(#171614, #0a0908); }
  .dv { position: relative; flex: 1; min-height: 0; }
  .tips { position: absolute; left: calc(50% + 290px); bottom: 60px; width: 190px; display: grid; grid-template-columns: 48px 48px; gap: 10px 12px; color: #3c3a35; font: 14px/1.35 Helvetica, "IosArimo", Arial, sans-serif; } .tips span { order: -1; grid-column: span 2; } .tips button { width: 48px; height: 48px; display: grid; place-items: center; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .7); color: inherit; box-shadow: 0 2px 8px rgba(0, 0, 0, .16); cursor: pointer; } .tips button:disabled { opacity: .4; cursor: default; } .night .tips { color: #d6d2c8; } .night .tips button { background: rgba(255, 255, 255, .12); }
  .compact .tips { position: static; width: auto; flex: none; display: flex; align-items: center; justify-content: center; gap: 12px; padding: 0 10px max(8px, env(safe-area-inset-bottom)); text-align: center; } .compact .tips span { order: 0; flex: 0 1 200px; font-size: 13px; }
  .case { position: absolute; inset: 0; border-radius: 56px; background: linear-gradient(115deg, #f3f4f5, #a9adb2 16%, #e9ebec 34%, #8f9499 62%, #dfe1e3 84%, #a2a6ab); box-shadow: 0 40px 70px -24px rgba(0, 0, 0, .55), 0 12px 26px -10px rgba(0, 0, 0, .4); } .case::before { content: ""; position: absolute; inset: 6px; border-radius: 50px; background: linear-gradient(160deg, #26272a, #050506 34%, #0b0b0d); box-shadow: inset 0 0 0 1px #000, inset 0 1px 2px 1px rgba(255, 255, 255, .22); }
  .ear { position: absolute; top: 45px; left: 50%; width: 58px; height: 7px; margin-left: -29px; border-radius: 9px; background: repeating-linear-gradient(90deg, #4c4e52 0 2px, #17181a 2px 4px); box-shadow: 0 0 0 1px #3a3b3e; }
  .k { position: absolute; padding: 0; border: 0; background: none; cursor: pointer; } .k::after { content: ""; position: absolute; background: linear-gradient(90deg, #1b1c1e, #55585c); border-radius: 2px; } .ring, .up, .dn { left: -13px; width: 18px; } .ring::after, .up::after, .dn::after { top: 0; bottom: 0; right: 4px; width: 4px; } .ring { top: 104px; height: 30px; } .ring.off::after { background: linear-gradient(#e2572b 50%, #55585c 50%); } .up { top: 156px; height: 38px; } .dn { top: 196px; height: 38px; } .pw { top: -11px; right: 62px; width: 60px; height: 17px; } .pw::after { left: 0; right: 0; bottom: 4px; height: 4px; background: linear-gradient(#55585c, #1b1c1e); } .k:hover::after { filter: brightness(1.5); }
  .hm { position: absolute; left: 50%; bottom: 23px; width: 58px; height: 58px; margin-left: -29px; padding: 0; border: 0; border-radius: 50%; background: radial-gradient(circle at 50% 120%, #3b3d41, #08080a 62%); box-shadow: inset 0 2px 4px #000, inset 0 -1px 1px rgba(255, 255, 255, .28), 0 1px 0 rgba(255, 255, 255, .1); display: grid; place-items: center; cursor: pointer; } .hm:active { filter: brightness(.6); transform: scale(.97); } .hm i { width: 20px; height: 20px; border: 1.5px solid #8e9196; border-radius: 6px; }
  .s { position: absolute; inset: 0; background: #000; overflow: hidden; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; }
  .sb { position: absolute; inset: 0 0 auto; z-index: 5; height: 20px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0 5px; border: 0; background: linear-gradient(#e6eaee, #bcc4cd 50%, #aab4bf); color: #20252c; font: 700 13px/20px Helvetica, "IosArimo", Arial, sans-serif; text-shadow: 0 1px 0 rgba(255, 255, 255, .6); cursor: pointer; } .sb.black { background: #000; color: #d6d8da; text-shadow: none; } .sb b { font-weight: 700; } .l { display: flex; align-items: center; gap: 5px; } .l em { width: 13px; height: 13px; border-radius: 2px; background: currentColor; font: 700 10px/13px Helvetica, Arial, sans-serif; text-align: center; text-shadow: none; } .l em::first-letter { color: #e6eaee; } .black .l em::first-letter { color: #000; } .r { justify-self: end; } .bt { position: relative; display: block; width: 21px; height: 10px; border: 1px solid currentColor; border-radius: 2px; padding: 1px; } .bt::after { content: ""; position: absolute; right: -3px; top: 2px; width: 2px; height: 4px; background: currentColor; } .bt i { display: block; width: 82%; height: 100%; background: linear-gradient(#a8e86a, #4ea91c); }
  .area { position: absolute; inset: 20px 0 0; overflow: hidden; background: #000; } .br { position: absolute; inset: 0; overflow: hidden; transition: transform .28s ease-in, opacity .28s; background: #fff; } .br.home { transform: scale(.02) translateY(1200%); opacity: 0; pointer-events: none; } .br.away { display: none; }
  .lock { position: absolute; inset: 20px 0 0; z-index: 4; display: flex; flex-direction: column; background: #000; color: #fff; font-family: Helvetica, "IosArimo", Arial, sans-serif; animation: f .2s; } @keyframes f { from { opacity: 0; } } .lt { position: relative; z-index: 1; display: grid; justify-items: center; padding: 10px 0 12px; background: linear-gradient(rgba(90, 94, 100, .72), rgba(30, 32, 35, .78) 50%, rgba(0, 0, 0, .78) 50%); border-bottom: 1px solid rgba(255, 255, 255, .25); } .lt b { font-size: 60px; font-weight: 300; line-height: 1; } .lt span { margin-top: 6px; font-size: 16px; } .wp { position: absolute; inset: 0; background: radial-gradient(60% 34% at 50% 56%, #d9f1ff, transparent 70%), linear-gradient(#071a33, #1a5b8f 52%, #0b3454 53%, #04121f); } .lb { margin-top: auto; position: relative; padding: 24px 20px; background: linear-gradient(rgba(90, 94, 100, .72), rgba(30, 32, 35, .78) 50%, rgba(0, 0, 0, .78) 50%); border-top: 1px solid rgba(255, 255, 255, .25); }
  .tr { position: relative; height: 50px; border-radius: 12px; background: linear-gradient(#1c1d1f, #3a3c3f); box-shadow: inset 0 2px 5px #000, 0 1px 0 rgba(255, 255, 255, .18); display: grid; place-items: center; } .tr span { padding-left: 50px; font-size: 22px; background: linear-gradient(90deg, #6f7276 30%, #fff 50%, #6f7276 70%) 0 / 240px 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: sh 2.6s linear infinite; } @keyframes sh { from { background-position: -240px 0; } to { background-position: 240px 0; } } .tr button { position: absolute; left: 3px; top: 3px; width: 72px; height: 44px; padding: 0; border: 0; border-radius: 10px; background: linear-gradient(#fdfdfd, #cfd2d6 50%, #b3b7bd 50%, #d8dade); color: #6b6f75; display: grid; place-items: center; box-shadow: 0 1px 3px #000; cursor: grab; }
  .dark { position: absolute; inset: 0; z-index: 6; border: 0; background: #020203; cursor: pointer; } .dim { position: absolute; inset: 0; z-index: 8; background: #000; pointer-events: none; }
  .hud1 { position: absolute; z-index: 7; left: 50%; top: 50%; width: 156px; height: 156px; margin: -78px 0 0 -78px; border-radius: 12px; background: rgba(10, 10, 12, .62); color: #fff; display: grid; place-items: center; align-content: center; gap: 4px; font: 700 16px/1.2 Helvetica, "IosArimo", Arial, sans-serif; pointer-events: none; } .hud1 div { display: flex; gap: 1px; margin-top: 4px; } .hud1 div i { width: 7px; height: 8px; background: rgba(0, 0, 0, .5); } .hud1 div i.on { background: #fff; }
  .glass { position: absolute; inset: 0; z-index: 9; pointer-events: none; background: linear-gradient(118deg, rgba(255, 255, 255, .07) 0 34%, transparent 34.2%); }
  @media (prefers-reduced-motion: reduce) { .tr span { animation: none; background-position: 60px 0; } .br { transition: none; } }
</style>
