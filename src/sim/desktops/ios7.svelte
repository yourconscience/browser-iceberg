<!--
  An iPhone of 2014 with iOS 7: a 320x568 screen, the round Home button under it, the Sleep/Wake button
  on top, the ring switch and the volume keys on the left. iOS 7 is flat: a see-through status bar (the
  app sets its ink through phoneOf(sim).tint), a Home Screen of plain icons over a blurred wallpaper,
  a lock screen with "slide to unlock" (drag, or click the arrow), the volume square in the middle.
  The phone stays whole on a visitor's phone too: the Home button is the only way out of an app.
  For skins: the status bar is 20px high and lies over the app (--i7-top).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, type Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Device from "$sim/parts/Device.svelte";
  import { phoneOf, drag } from "$sim/skins/ios/parts/phone.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, children }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  const size = $derived<[number, number]>(b.sim.device ?? [320, 568]);

  let clock = $state(new Date());
  $effect(() => { const t = setInterval(() => (clock = new Date()), 5000); return () => clearInterval(t); });
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-US");
  const time = $derived(clock.toLocaleTimeString(loc, { hour: "numeric", minute: "2-digit" }));

  const WALLS: [string, string, string][] = [
    ["Льдина", "Floe", "radial-gradient(120% 80% at 30% 20%, #8fd3f4, #3b7cc0 45%, #1d2f6b 80%)"],
    ["Сияние", "Aurora", "linear-gradient(160deg, #0b1a3a, #1d6b6b 45%, #46c08a 60%, #12203f)"],
    ["Закат", "Sunset", "linear-gradient(170deg, #ff9a62, #f2557a 45%, #5b2c83)"],
    ["Графит", "Graphite", "linear-gradient(160deg, #6b7280, #2a2f38)"],
  ];
  // svelte-ignore state_referenced_locally
  let wall = $state<number>(sim.getState("i7wall", 0));
  $effect(() => sim.setState("i7wall", wall));
  let app = $state<"settings" | "folder" | null>(null);
  let away = $state(false);
  let asleep = $state<"off" | "lock" | null>(null);
  let slid = $state(0);
  let vol = $state(prefs.sound ? 10 : 0);
  let hud = $state<"vol" | "ring" | null>(null);
  let hudT: ReturnType<typeof setTimeout> | undefined;
  $effect(() => { if (!phone.home) { away = false; return; } const t = setTimeout(() => (away = true), prefs.reducedMotion ? 0 : 320); return () => clearTimeout(t); });
  // Another browser of the iceberg asked this one to open a page.
  $effect(() => { if (sim.tabs.length) { const u = phone.takePending(); if (u) sim.go(u); } });

  function show(k: "vol" | "ring") { hud = k; clearTimeout(hudT); hudT = setTimeout(() => (hud = null), 1300); }
  function home() {
    (document.activeElement as HTMLElement)?.blur?.();
    play("click");
    if (asleep) { asleep = asleep === "off" ? "lock" : asleep; return; }
    if (app) { app = null; return; }
    phone.home = true;
  }
  function setVol(d: number) { vol = Math.min(16, Math.max(0, vol + d)); if (vol > 0 !== prefs.sound) prefs.setSound(vol > 0); show("vol"); play("click"); }
  function ring() { const on = !prefs.sound; prefs.setSound(on); vol = on ? Math.max(8, vol) : 0; show("ring"); play("chime"); }
  function sleep() { (document.activeElement as HTMLElement)?.blur?.(); play("click"); asleep = asleep === null ? "off" : asleep === "off" ? "lock" : "off"; }
  function unlock() { asleep = null; slid = 0; play("click"); }
  const slide = { axis: "x" as const, move: (d: number) => (slid = Math.min(220, Math.max(0, d))), end: (d: number) => { if (d > 150) unlock(); else slid = 0; } };
  const others = BROWSERS.filter((x) => x.form === "mobile" && (x.sim.desk === "ios" || x.sim.desk === "iphone1") && x.id !== b.id);
  const short = (x: Browser) => nameOf(x, sim.lang).replace(/\s*\(.*\)$/, "");
  const light = $derived(phone.home || !!asleep || phone.tint === "light");
</script>

{#snippet body()}
  <div class="case">
    <button class="k ring" class:off={!prefs.sound} onclick={ring} aria-label={T("Переключатель звонка", "Ring/Silent switch")} title={T("Переключатель звонка", "Ring/Silent switch")}></button>
    <button class="k up" onclick={() => setVol(2)} aria-label={T("Громче", "Volume up")} title={T("Громче", "Volume up")}></button>
    <button class="k dn" onclick={() => setVol(-2)} aria-label={T("Тише", "Volume down")} title={T("Тише", "Volume down")}></button>
    <button class="k pw" onclick={sleep} aria-label={T("Кнопка сна", "Sleep/Wake button")} title={T("Кнопка сна", "Sleep/Wake button")}></button>
    <i class="cam"></i><i class="ear"></i>
    <button class="hm" onclick={home} aria-label={T("Кнопка «Домой»", "Home button")} title={T("Кнопка «Домой»", "Home button")}></button>
  </div>
{/snippet}

<div class="desk" class:night={sim.dark}>
  <Device {size} pad={[106, 20, 106, 20]} max={1.3} {body}>
    <div class="s" style:--i7-top="20px">
      <div class="wall" style:background={WALLS[wall]?.[2] ?? WALLS[0][2]}></div>
      {#if phone.home}
        <div class="hs" class:dim={!!app}>
          <div class="grid">
            <button class="ic" onclick={() => { phone.home = false; }}><span class="mk">{@html mark(b, "i7-mk")}</span><small>{short(b)}</small></button>
            <button class="ic" onclick={() => (app = "folder")}><span class="fold">{#each others.slice(0, 9) as x (x.id)}<i style:background={x.mk[0]}></i>{/each}</span><small>{T("Браузеры", "Browsers")}</small></button>
            <button class="ic" onclick={() => (app = "settings")}><span class="set"><Icon name="gear-six" size="38px" /></span><small>{T("Настройки", "Settings")}</small></button>
            <button class="ic" onclick={() => sim.info()}><span class="info"><Icon name="iceberg" size="36px" /></span><small>{T("Айсберг", "Iceberg")}</small></button>
          </div>
          <div class="dots"><i class="on"></i></div>
          <div class="dock"><button class="ic" onclick={() => { phone.home = false; }}><span class="mk">{@html mark(b, "i7-mk")}</span></button><button class="ic" onclick={() => (app = "settings")}><span class="set"><Icon name="gear-six" size="38px" /></span></button></div>
        </div>
        {#if app === "folder"}
          <button class="scrim" onclick={() => (app = null)} aria-label={T("Закрыть папку", "Close the folder")}></button>
          <div class="fd" role="dialog" aria-label={T("Браузеры", "Browsers")}><h3>{T("Браузеры", "Browsers")}</h3>
            <div class="fg">{#each others as x (x.id)}<button class="ic" onclick={() => (location.hash = "#/run/" + x.id)}><span class="mk">{@html mark(x, "i7-mk")}</span><small>{short(x)}</small></button>{/each}</div></div>
        {:else if app === "settings"}
          <div class="st" role="dialog" aria-label={T("Настройки", "Settings")}>
            <div class="nb"><button onclick={() => (app = null)}><Icon name="caret-left" size="20px" />{T("Назад", "Back")}</button><b>{T("Настройки", "Settings")}</b><span></span></div>
            <p class="gh">{T("Обои", "Wallpaper")}</p>
            <div class="wl">{#each WALLS as w, i (i)}<button class:on={wall === i} aria-pressed={wall === i} onclick={() => (wall = i)}><i style:background={w[2]}></i>{T(w[0], w[1])}</button>{/each}</div>
            <p class="gh">{T("Звуки", "Sounds")}</p>
            <div class="gr"><button class="row" role="switch" aria-checked={prefs.sound} onclick={ring}>{T("Звук", "Sound")}<i class="sw" class:on={prefs.sound}></i></button></div>
            <p class="gh">{T("Об этом устройстве", "About")}</p>
            <div class="gr"><div class="row">{T("Программа", "Software")}<span>iOS 7.1</span></div><div class="row">{T("Браузер", "Browser")}<span>{b.sim.ver}</span></div><button class="row" onclick={() => sim.exit()}>{T("Выключить", "Power off")}<Icon name="power" size="18px" /></button></div>
          </div>
        {/if}
      {/if}
      <div class="br" class:home={phone.home} class:away>{@render children()}</div>
      <div class="sb" class:light aria-hidden="true">
        <span class="l"><i class="dt"><b></b><b></b><b></b><b></b><b class="e"></b></i>{T("Льдина", "Floe")} <Icon name="wifi-high" size="12px" /></span><b>{asleep === "lock" ? "" : time}</b><span class="r">82% <i class="bt"><i></i></i></span>
      </div>
      {#if asleep === "lock"}
        <div class="lock" role="dialog" aria-label={T("Экран блокировки", "Lock screen")} style:background={WALLS[wall]?.[2]}>
          <b>{time}</b><span>{clock.toLocaleDateString(loc, { weekday: "long", month: "long", day: "numeric" })}</span>
          <div class="sl"><button use:drag={slide} onclick={unlock} style:transform="translateX({slid}px)" aria-label={T("Разблокировать", "Slide to unlock")}><Icon name="caret-right" size="22px" /></button><span style:opacity={1 - slid / 120}>{T("разблокируйте", "slide to unlock")}</span></div>
        </div>
      {:else if asleep === "off"}<button class="dark" onclick={() => (asleep = "lock")} aria-label={T("Разбудить экран", "Wake the screen")}></button>{/if}
      {#if hud}<div class="hud" aria-hidden="true"><Icon name={hud === "ring" ? (prefs.sound ? "bell" : "bell-slash") : vol ? "speaker-high" : "speaker-slash"} size="70px" /><b>{hud === "ring" ? (prefs.sound ? T("Звонок", "Ringer") : T("Бесшумно", "Silent")) : T("Звонок", "Ringer")}</b>{#if hud === "vol"}<div>{#each { length: 16 } as _, i (i)}<i class:on={i < vol}></i>{/each}</div>{/if}</div>{/if}
    </div>
  </Device>
</div>

<style>
  .desk { position: absolute; inset: 0; color-scheme: light; background: radial-gradient(60% 55% at 50% 42%, #fbfcfd, transparent 72%), linear-gradient(#e3e6ea, #c3c8cf); }
  .desk.night { background: radial-gradient(55% 52% at 50% 40%, #30343b, transparent 72%), linear-gradient(#16181c, #090a0c); }
  .desk :global(.dev-area) { grid-template: 100% / 100%; }
  .case { position: absolute; inset: 0; border-radius: 52px; background: linear-gradient(115deg, #b9bdc3, #6d7279 12%, #9ea3aa 40%, #5d6168 70%, #a7abb1); box-shadow: 0 40px 70px -24px rgba(0, 0, 0, .55), 0 12px 26px -10px rgba(0, 0, 0, .4); }
  .case::before { content: ""; position: absolute; inset: 3px; border-radius: 49px; background: #101113; box-shadow: inset 0 0 0 1px #000, inset 0 1px 1px rgba(255, 255, 255, .18); }
  .cam { position: absolute; top: 34px; left: calc(50% - 52px); width: 9px; height: 9px; border-radius: 50%; background: radial-gradient(circle at 40% 40%, #3b4a6b, #07080a 60%); }
  .ear { position: absolute; top: 52px; left: 50%; width: 50px; height: 6px; margin-left: -25px; border-radius: 4px; background: #2a2c30; box-shadow: inset 0 1px 2px #000; }
  .k { position: absolute; padding: 0; border: 0; background: none; cursor: pointer; } .k::after { content: ""; position: absolute; border-radius: 2px; background: linear-gradient(90deg, #5a5e64, #a9adb3); }
  .ring, .up, .dn { left: -12px; width: 16px; } .ring::after, .up::after, .dn::after { top: 0; bottom: 0; right: 3px; width: 4px; }
  .ring { top: 96px; height: 24px; } .ring.off::after { background: linear-gradient(#e2572b 50%, #5a5e64 50%); } .up { top: 146px; height: 34px; } .dn { top: 196px; height: 34px; }
  .pw { top: -11px; right: 52px; width: 54px; height: 15px; } .pw::after { left: 0; right: 0; bottom: 3px; height: 4px; background: linear-gradient(#a9adb3, #5a5e64); }
  .k:hover::after { filter: brightness(1.3); }
  .hm { position: absolute; left: 50%; bottom: 26px; width: 58px; height: 58px; margin-left: -29px; padding: 0; border: 2px solid #4a4d52; border-radius: 50%; background: radial-gradient(circle at 50% 30%, #1d1f22, #0b0c0e 70%); cursor: pointer; } .hm:active { filter: brightness(1.6); transform: scale(.97); }
  .s { position: absolute; inset: 0; overflow: hidden; background: #000; font: 400 15px/1.25 "Helvetica Neue", Helvetica, "IosArimo", Arial, sans-serif; -webkit-font-smoothing: antialiased; user-select: none; -webkit-user-select: none; }
  .s button { font: inherit; color: inherit; cursor: pointer; }
  .wall { position: absolute; inset: 0; filter: saturate(1.1); }
  .br { position: absolute; inset: 0; overflow: hidden; background: #000; transition: transform .3s cubic-bezier(.3, .9, .3, 1), opacity .3s; } .br.home { transform: scale(.2); opacity: 0; pointer-events: none; } .br.away { display: none; }
  .sb { position: absolute; inset: 0 0 auto; z-index: 30; height: 20px; display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; padding: 0 5px; color: #000; font: 600 12px/20px "Helvetica Neue", Helvetica, "IosArimo", Arial, sans-serif; pointer-events: none; transition: color .2s; }
  .sb.light { color: #fff; } .sb .l { display: flex; align-items: center; gap: 4px; font-weight: 400; } .sb .r { justify-self: end; display: flex; align-items: center; gap: 3px; font-weight: 400; }
  .dt { display: flex; gap: 1.5px; } .dt b { width: 5.5px; height: 5.5px; border-radius: 50%; background: currentColor; } .dt b.e { background: none; box-shadow: inset 0 0 0 1px currentColor; }
  .bt { position: relative; display: block; width: 22px; height: 10px; border: 1px solid currentColor; border-radius: 2.5px; padding: 1px; } .bt::after { content: ""; position: absolute; right: -3px; top: 2.5px; width: 1.5px; height: 3.5px; background: currentColor; } .bt i { display: block; width: 80%; height: 100%; background: currentColor; border-radius: 1px; }
  .hs { position: absolute; inset: 0; display: flex; flex-direction: column; padding-top: 34px; color: #fff; transition: filter .2s; } .hs.dim { filter: blur(6px) brightness(.8); }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 0; padding: 0 8px; }
  .ic { display: grid; justify-items: center; gap: 5px; padding: 0; border: 0; background: none; min-height: 76px; } .ic small { max-width: 74px; font-size: 11px; text-shadow: 0 1px 3px rgba(0, 0, 0, .4); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ic > span { width: 60px; height: 60px; border-radius: 13px; display: grid; place-items: center; overflow: hidden; } .ic:active > span { filter: brightness(.7); }
  .mk :global(.i7-mk) { --s: 60px; border-radius: 13px !important; }
  .fold { background: rgba(255, 255, 255, .35); backdrop-filter: blur(8px); display: grid !important; grid-template-columns: repeat(3, 1fr); gap: 3px; padding: 8px; } .fold i { width: 12px; height: 12px; border-radius: 3px; }
  .set { background: linear-gradient(#d8dbe0, #8e939b); color: #3b3f46; } .info { background: linear-gradient(#5ac8fa, #007aff); color: #fff; }
  .dots { margin-top: auto; display: flex; justify-content: center; gap: 8px; padding: 10px; } .dots i { width: 7px; height: 7px; border-radius: 50%; background: rgba(255, 255, 255, .45); } .dots i.on { background: #fff; }
  .dock { display: flex; justify-content: center; gap: 22px; padding: 10px 0 8px; background: rgba(255, 255, 255, .25); backdrop-filter: blur(12px); } .dock .ic { min-height: 60px; }
  .scrim { position: absolute; inset: 0; z-index: 5; border: 0; background: transparent; }
  .fd { position: absolute; left: 14px; right: 14px; top: 110px; z-index: 6; padding: 14px 10px 16px; border-radius: 26px; background: rgba(240, 240, 245, .55); backdrop-filter: blur(20px); color: #fff; } .fd h3 { margin: 0 0 12px; text-align: center; font: 300 22px/1.2 "Helvetica Neue", Helvetica, sans-serif; text-shadow: 0 1px 3px rgba(0, 0, 0, .3); }
  .fg { display: grid; grid-template-columns: repeat(3, 1fr); gap: 14px 0; }
  .st { position: absolute; inset: 0; z-index: 6; overflow-y: auto; padding-top: 20px; background: #efeff4; color: #000; }
  .nb { display: grid; grid-template-columns: 1fr auto 1fr; align-items: center; height: 44px; border-bottom: .5px solid #c8c7cc; background: #f8f8f8; } .nb button { justify-self: start; display: flex; align-items: center; min-height: 44px; padding: 0 8px 0 4px; border: 0; background: none; color: #007aff; font-size: 17px; } .nb b { font-size: 17px; font-weight: 600; }
  .gh { margin: 22px 15px 6px; color: #6d6d72; font-size: 13px; text-transform: uppercase; }
  .wl { display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px; padding: 0 12px; } .wl button { display: grid; gap: 4px; justify-items: center; padding: 0; border: 0; background: none; font-size: 11px; color: #333; } .wl i { width: 100%; height: 92px; border-radius: 6px; border: 3px solid transparent; } .wl .on i { border-color: #007aff; }
  .gr { border-top: .5px solid #c8c7cc; border-bottom: .5px solid #c8c7cc; background: #fff; }
  .row { display: flex; align-items: center; justify-content: space-between; width: 100%; min-height: 44px; padding: 0 15px; border: 0; border-bottom: .5px solid #e0e0e4; background: #fff; text-align: left; font-size: 17px; } .row span { color: #8e8e93; } button.row:active { background: #d9d9d9; }
  .sw { position: relative; width: 51px; height: 31px; border-radius: 16px; background: #e5e5ea; transition: background .2s; } .sw::after { content: ""; position: absolute; left: 2px; top: 2px; width: 27px; height: 27px; border-radius: 50%; background: #fff; box-shadow: 0 2px 4px rgba(0, 0, 0, .25); transition: transform .2s; } .sw.on { background: #4cd964; } .sw.on::after { transform: translateX(20px); }
  .lock { position: absolute; inset: 0; z-index: 40; display: flex; flex-direction: column; align-items: center; padding-top: 40px; color: #fff; animation: f .2s; } @keyframes f { from { opacity: 0; } }
  .lock > b { font: 100 76px/1 "Helvetica Neue", Helvetica, sans-serif; letter-spacing: -.02em; } .lock > span { font-size: 17px; font-weight: 300; }
  .sl { position: relative; margin-top: auto; margin-bottom: 40px; width: 280px; height: 52px; display: grid; place-items: center; } .sl span { font-size: 24px; font-weight: 300; background: linear-gradient(90deg, rgba(255, 255, 255, .45) 30%, #fff 50%, rgba(255, 255, 255, .45) 70%) 0 / 240px 100%; -webkit-background-clip: text; background-clip: text; color: transparent; animation: sh 2.6s linear infinite; padding-left: 30px; }
  .sl button { position: absolute; left: 0; top: 4px; width: 48px; height: 44px; padding: 0; border: 0; background: none; color: #fff; display: grid; place-items: center; cursor: grab; }
  @keyframes sh { from { background-position: -240px 0; } to { background-position: 240px 0; } }
  .dark { position: absolute; inset: 0; z-index: 45; border: 0; background: #020203; cursor: pointer; }
  .hud { position: absolute; z-index: 44; left: 50%; top: 50%; width: 150px; height: 150px; margin: -75px 0 0 -75px; border-radius: 16px; background: rgba(240, 240, 240, .88); color: #333; display: grid; place-items: center; align-content: center; gap: 4px; font-size: 15px; pointer-events: none; } .hud div { display: flex; gap: 2px; margin-top: 4px; } .hud div i { width: 6px; height: 6px; background: rgba(0, 0, 0, .2); } .hud div i.on { background: #333; }
  @media (prefers-reduced-motion: reduce) { .sl span { animation: none; } .br { transition: none; } }
</style>
