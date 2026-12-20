<!--
  A 2026 iPhone with iOS 26: the browser runs on its screen. Everything around it works: the side
  button locks the phone, the volume and Action buttons drive the site's sounds, the clock opens
  Notification Centre, the status icons open Control Centre, and the home indicator (click it, or
  drag it up) puts the browser away and shows the Home Screen with the other iPhone browsers.
  On a real phone (compact) the simulated screen fills the visitor's own, without body or status bar.

  For skins: --ios-top and --ios-bottom are the areas to keep clear, --kb the keyboard's height;
  phoneOf(sim) (src/sim/skins/ios/parts/phone.svelte.ts) is the shared state of the phone.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { untrack } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { nameOf, type Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import Icon from "$lib/Icon.svelte";
  import Device from "$sim/parts/Device.svelte";
  import HomeScreen from "$sim/skins/ios/parts/HomeScreen.svelte";
  import PhoneApps, { WALLS } from "$sim/skins/ios/parts/PhoneApps.svelte";
  import IosKeyboard from "$sim/skins/ios/parts/IosKeyboard.svelte";
  import { phoneOf, drag } from "$sim/skins/ios/parts/phone.svelte";
  import "$sim/skins/ios/parts/ios.css";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, compact, children }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);

  let clock = $state(new Date());
  $effect(() => { const t = setInterval(() => (clock = new Date()), 5000); return () => clearInterval(t); });
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-GB");
  const time = $derived(clock.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }));
  const size = $derived<[number, number]>(b.sim.device ?? [402, 874]);

  let app = $state<"settings" | "notes" | null>(null);
  let cover = $state<"lock" | "notif" | "control" | null>(null);
  let away = $state(false);
  let lift = $state(0);
  let dim = $state(1);
  let vol = $state(prefs.sound ? 0.6 : 0);
  let volHud = $state(false);
  let torch = $state(false);
  let volT: ReturnType<typeof setTimeout> | undefined;
  let keys = $state({ url: false, n: 0 });
  let screen = $state<HTMLDivElement>();

  // Once the browser has shrunk into its icon it leaves the screen altogether.
  $effect(() => {
    if (!phone.home) { away = false; return; }
    const t = setTimeout(() => (away = true), prefs.reducedMotion ? 0 : 340);
    return () => clearTimeout(t);
  });
  // A page another app asked this browser to open.
  $effect(() => { if (sim.tabs.length) untrack(() => { const u = phone.takePending(); if (u) sim.go(u); }); });

  // The keyboard comes up for any text field inside the phone.
  const TEXT = /^(text|search|url|email|tel|password|number|)$/;
  function focusin(e: FocusEvent) {
    const t = e.target as HTMLElement;
    const ok = t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && TEXT.test(t.type) && !t.readOnly);
    if (compact || !ok) return;
    const url = t.getAttribute("inputmode") === "url" || t.getAttribute("type") === "url";
    if (!phone.kb || url !== keys.url) keys = { url, n: keys.n + 1 };
    phone.kb = 300;
  }
  function focusout() { setTimeout(() => { const a = document.activeElement; if (!(a instanceof HTMLInputElement || a instanceof HTMLTextAreaElement) || !screen?.contains(a)) phone.kb = 0; }, 30); }

  function goHome() { (document.activeElement as HTMLElement)?.blur?.(); cover = null; app = null; phone.kb = 0; if (!phone.home) { phone.home = true; play("whoosh"); } lift = 0; }
  const bar = { axis: "y" as const, move: (d: number) => (lift = Math.max(0, -d)), end: (d: number, _a: "x" | "y", v: number) => { if (d < -60 || v < -0.5) goHome(); else lift = 0; } };
  function setVol(v: number) {
    vol = Math.round(Math.min(1, Math.max(0, v)) * 16) / 16;
    if (vol > 0 !== prefs.sound) prefs.setSound(vol > 0);
    volHud = true; clearTimeout(volT); volT = setTimeout(() => (volHud = false), 1400);
    play("click");
  }
  function silent() { const on = !prefs.sound; prefs.setSound(on); vol = on ? Math.max(vol, 0.5) : 0; phone.say(on ? "bell" : "bell-slash", on ? T("Звук включён", "Sound On") : T("Без звука", "Silent")); play("chime"); }
  function lock() { if (cover === "lock") cover = null; else { (document.activeElement as HTMLElement)?.blur?.(); cover = "lock"; play("click"); } }
  const unlock = { axis: "y" as const, end: (d: number) => { if (d < -40) cover = null; } };
  const ink = $derived(phone.home || cover ? (app && !sim.dark ? "dark" : "light") : phone.tint ?? (sim.dark ? "light" : "dark"));
  const last = $derived([...sim.visits].reverse().slice(0, 3));
</script>

{#snippet body()}
  <div class="case" class:torch>
    <button class="hw act" onclick={silent} aria-label={T("Кнопка действия: звук", "Action button: sound")} title={T("Кнопка действия: звук", "Action button: sound")}></button>
    <button class="hw up" onclick={() => setVol(vol + 1 / 8)} aria-label={T("Громче", "Volume up")} title={T("Громче", "Volume up")}></button>
    <button class="hw dn" onclick={() => setVol(vol - 1 / 8)} aria-label={T("Тише", "Volume down")} title={T("Тише", "Volume down")}></button>
    <button class="hw pw" onclick={lock} aria-label={T("Боковая кнопка: блокировка", "Side button: lock")} title={T("Боковая кнопка: блокировка", "Side button: lock")}></button>
  </div>
{/snippet}

<div class="studio" class:night={sim.dark} class:torch>
  <Device {size} pad={[13, 16, 13, 16]} radius={58} bare={compact} {body}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="scr i26" class:dark={sim.dark} class:bare={compact} class:kb-up={phone.kb > 0} bind:this={screen} onfocusin={focusin} onfocusout={focusout}
      style:--kb="{phone.kb}px" style:--ios-top={compact ? "max(env(safe-area-inset-top), 8px)" : "56px"} style:--ios-bottom={compact ? "max(env(safe-area-inset-bottom), 18px)" : "26px"}>
      <div class="wall" style:background={(WALLS[phone.wallpaper] ?? WALLS.ice)[sim.dark ? 1 : 0]}></div>
      {#if phone.home || lift}
        <HomeScreen {sim} {clock} onapp={(a) => (app = a)} />
      {/if}
      <div class="app" class:home={phone.home} class:away class:lifting={lift > 0} style:transform={lift && !phone.home ? `translateY(${-lift * 0.55}px) scale(${Math.max(0.5, 1 - lift / 900)})` : null}>
        {@render children()}
      </div>
      {#if app && phone.home}<PhoneApps {sim} {app} onback={() => (app = null)} />{/if}

      {#if phone.kb && !compact}{#key keys.n}<IosKeyboard url={keys.url} dark={sim.dark} />{/key}{/if}

      {#if cover === "lock" || cover === "notif"}
        <div class="cover lock" style:background={(WALLS[phone.wallpaper] ?? WALLS.ice)[sim.dark ? 1 : 0]} use:drag={unlock} role="dialog" tabindex="-1" aria-label={cover === "lock" ? T("Экран блокировки", "Lock Screen") : T("Центр уведомлений", "Notification Centre")}>
          {#if cover === "lock"}<Icon name="lock-simple" size="22px" />{/if}
          <p>{clock.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" })}</p>
          <b>{time}</b>
          <div class="nots">
            {#each last as v (v.url)}<button class="i26-glass" onclick={() => { cover = null; phone.openIn(b.id, v.url); }}><span class="na" style:background={b.mk[0]} style:color={b.mk[1]}>{b.mk[2]}</span><span><b>{nameOf(b, sim.lang).replace(/ \(.*/, "")}</b>{T("Продолжить чтение:", "Continue reading:")} {v.title}</span></button>{/each}
            {#if !last.length}<button class="i26-glass" onclick={() => { cover = null; phone.home = false; }}><span class="na" style:background={b.mk[0]} style:color={b.mk[1]}>{b.mk[2]}</span><span><b>{nameOf(b, sim.lang).replace(/ \(.*/, "")}</b>{b[sim.lang].h}</span></button>{/if}
          </div>
          <button class="open i26-glass" onclick={() => (cover = null)}><Icon name="caret-up" size="16px" /> {cover === "lock" ? T("Открыть", "Unlock") : T("Закрыть", "Close")}</button>
        </div>
      {:else if cover === "control"}
        <div class="cover cc" role="dialog" aria-label={T("Пункт управления", "Control Centre")}>
          <button class="ccbg" onclick={() => (cover = null)} aria-label={T("Закрыть пункт управления", "Close Control Centre")}></button>
          <div class="cg">
            <button class="t i26-glass" aria-pressed={sim.dark} onclick={() => prefs.setTheme(sim.dark ? "light" : "dark")}><Icon name="moon" size="26px" /><span>{T("Тёмное оформление", "Dark Mode")}</span></button>
            <button class="t i26-glass" aria-pressed={!prefs.sound} onclick={silent}><Icon name={prefs.sound ? "bell" : "bell-slash"} size="26px" /><span>{T("Без звука", "Silent Mode")}</span></button>
            <label class="sl i26-glass" style:--v={(dim - 0.35) / 0.65}><Icon name="sun" size="26px" /><input type="range" min="0.35" max="1" step="0.01" bind:value={dim} aria-label={T("Яркость", "Brightness")} /></label>
            <label class="sl i26-glass" style:--v={vol}><Icon name={vol ? "speaker-high" : "speaker-slash"} size="26px" /><input type="range" min="0" max="1" step="0.0625" value={vol} oninput={(e) => setVol(+e.currentTarget.value)} aria-label={T("Громкость", "Volume")} /></label>
            <button class="t i26-glass" aria-pressed={torch} onclick={() => (torch = !torch)}><Icon name="lightbulb" size="26px" /><span>{T("Фонарик", "Torch")}</span></button>
            <button class="t i26-glass" onclick={() => sim.setZoom(sim.zoom >= 1.5 ? 0.85 : sim.zoom + (sim.zoom < 1 ? 0.15 : 0.25))}><Icon name="text-aa" size="26px" /><span>{T("Размер текста", "Text Size")} {Math.round(sim.zoom * 100)}%</span></button>
            <button class="t i26-glass" onclick={() => prefs.setLang(sim.lang === "ru" ? "en" : "ru")}><Icon name="translate" size="26px" /><span>{sim.lang === "ru" ? "Русский" : "English"}</span></button>
            <button class="t i26-glass" onclick={() => { goHome(); app = "settings"; }}><Icon name="gear" size="26px" /><span>{T("Настройки", "Settings")}</span></button>
          </div>
        </div>
      {/if}

      {#if !compact}
        <div class="sb" class:light={ink === "light"}>
          <button class="tm" onclick={() => (cover = cover === "notif" ? null : "notif")} aria-label={T("Центр уведомлений", "Notification Centre")}>{time}</button>
          <span class="isl" class:big={!!phone.island}>{#if phone.island}<Icon name={phone.island.icon} size="18px" /><em>{phone.island.text}</em>{/if}</span>
          <button class="st" onclick={() => (cover = cover === "control" ? null : "control")} aria-label={T("Пункт управления", "Control Centre")}>
            <svg viewBox="0 0 20 13" width="19" height="12" fill="currentColor"><rect x="0" y="8" width="3.4" height="5" rx="1" /><rect x="5.300" y="5.500" width="3.4" height="7.500" rx="1" /><rect x="10.600" y="2.800" width="3.4" height="10.200" rx="1" /><rect x="16" y="0" width="3.4" height="13" rx="1" /></svg>
            <svg viewBox="0 0 18 13" width="17" height="12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M1.400 4.300a11 11 0 0 1 15.200 0M4 7.300a7 7 0 0 1 10 0" /><circle cx="9" cy="10.800" r="1.100" fill="currentColor" stroke-width="1" /></svg>
            <span class="bat"><i>82</i></span>
          </button>
        </div>
      {:else if phone.island}
        <div class="pill i26-glass"><Icon name={phone.island.icon} size="17px" /> {phone.island.text}</div>
      {/if}
      {#if volHud}<div class="vh" aria-hidden="true"><i style:height="{vol * 100}%"></i></div>{/if}
      {#if !phone.kb || compact}
        <button class="hi" class:light={ink === "light" || phone.home} class:hid={phone.home && !app && !cover} use:drag={bar} onclick={goHome} aria-label={T("Экран «Домой»", "Home Screen")} title={T("Экран «Домой»", "Home Screen")}><i></i></button>
      {/if}
      {#if dim < 1}<div class="dim" style:opacity={1 - dim}></div>{/if}
    </div>
  </Device>
</div>

<style>
  /* Keeps a phone larger than its area centred: the grid track must not grow to its unscaled size. */
  .studio :global(.dev-area) { grid-template: 100% / 100%; }
  .studio { position: absolute; inset: 0; background: radial-gradient(60% 55% at 50% 42%, #fff, transparent 70%), radial-gradient(70% 26% at 50% 101%, rgba(30, 50, 90, .16), transparent 70%), linear-gradient(#e9edf3, #cfd6e1 78%, #bcc5d2); }
  .studio.night { background: radial-gradient(55% 55% at 50% 42%, #2b3140, transparent 72%), linear-gradient(#14171e, #0a0c11 78%, #050609); }
  .studio.torch::before { content: ""; position: absolute; inset: 0; background: radial-gradient(38% 46% at 50% 46%, rgba(255, 246, 214, .95), rgba(255, 236, 170, .35) 55%, transparent 75%); }
  .case { position: absolute; inset: 0; border-radius: 72px; background: linear-gradient(120deg, #8e939c, #d9dce1 18%, #8b9099 42%, #e8eaed 70%, #7d828b); box-shadow: inset 0 0 0 1.5px rgba(255, 255, 255, .5), inset 0 0 0 4px #3c3f46, inset 0 0 0 13px #050506, 0 50px 90px -30px rgba(10, 20, 45, .55), 0 18px 34px -16px rgba(10, 20, 45, .4); }
  .hw { position: absolute; width: 14px; padding: 0; border: 0; background: none; cursor: pointer; }
  .hw::after { content: ""; position: absolute; top: 0; bottom: 0; width: 4px; background: linear-gradient(90deg, #6e727a, #c9ccd2 45%, #7d818a); transition: transform .12s; }
  .hw:hover::after { filter: brightness(1.25); }
  .act, .up, .dn { left: -11px; } .act::after, .up::after, .dn::after { right: 8px; border-radius: 3px 0 0 3px; }
  .pw { right: -11px; } .pw::after { left: 8px; border-radius: 0 3px 3px 0; }
  .act { top: 158px; height: 34px; } .up { top: 218px; height: 64px; } .dn { top: 298px; height: 64px; } .pw { top: 250px; height: 104px; }
  .act:active::after, .up:active::after, .dn:active::after { transform: translateX(2px); } .pw:active::after { transform: translateX(-2px); }
  .scr { position: absolute; inset: 0; overflow: hidden; background: #000; }
  .wall { position: absolute; inset: 0; }
  .app { position: absolute; inset: 0; overflow: hidden; background: var(--c-bg); transition: transform .34s cubic-bezier(.3, .9, .3, 1), border-radius .34s, opacity .3s; transform-origin: 50% 60%; }
  .app.lifting { border-radius: 52px; transition: border-radius .2s; }
  .app.home { transform: scale(.14) !important; border-radius: 200px; opacity: 0; pointer-events: none; }
  .app.away { display: none; }
  .sb { position: absolute; inset: 0 0 auto; height: 54px; z-index: 95; display: flex; justify-content: space-between; pointer-events: none; color: #000; transition: color .2s; }
  .sb.light { color: #fff; }
  .sb button { pointer-events: auto; border: 0; background: none; padding: 14px 0 0; height: 48px; }
  .tm { width: 132px; font-weight: 600 !important; font-size: 17px !important; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
  .st { width: 132px; display: flex; align-items: center; justify-content: center; gap: 6px; }
  .bat { position: relative; width: 26px; height: 13px; border-radius: 4.5px; background: currentColor; display: grid; place-items: center; } .bat::after { content: ""; position: absolute; right: -3px; top: 4px; width: 1.7px; height: 5px; border-radius: 0 2px 2px 0; background: currentColor; opacity: .5; }
  .bat i { font: 700 10px/1 var(--ios-font); color: #fff; } .light .bat i { color: #000; }
  .isl { position: absolute; left: 50%; top: 12px; transform: translateX(-50%); min-width: 124px; height: 36px; border-radius: 20px; background: #000; color: #fff; display: flex; align-items: center; justify-content: center; gap: 8px; padding: 0; transition: min-width .3s cubic-bezier(.3, 1.3, .5, 1), padding .3s; font-size: 14px; white-space: nowrap; }
  .isl.big { min-width: 236px; padding: 0 18px; justify-content: space-between; } .isl em { font-style: normal; font-weight: 600; }
  .pill { position: absolute; z-index: 95; top: calc(var(--ios-top) + 6px); left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: 8px; height: 40px; padding: 0 18px; border-radius: 99px; font-size: 15px; font-weight: 600; white-space: nowrap; background: var(--g-solid); }
  .hi { position: absolute; z-index: 96; bottom: 0; left: 50%; transform: translateX(-50%); width: 180px; height: 22px; padding: 0; border: 0; background: none; display: grid; place-items: end center; }
  .hi i { width: 140px; height: 5px; margin-bottom: 7px; border-radius: 9px; background: #000; transition: background .2s, transform .15s; } .hi:hover i { transform: scaleX(1.06); } .hi.light i { background: #fff; } .hi.hid { display: none; }
  .bare .hi { height: 24px; }
  .dim { position: absolute; inset: 0; z-index: 99; background: #000; pointer-events: none; }
  .vh { position: absolute; z-index: 97; left: 14px; top: 220px; width: 12px; height: 130px; border-radius: 9px; background: rgba(120, 120, 128, .5); overflow: hidden; display: flex; align-items: flex-end; } .vh i { width: 100%; background: #fff; }
  .cover { position: absolute; inset: 0; z-index: 92; color: #fff; animation: dn .34s cubic-bezier(.2, .9, .3, 1); }
  @keyframes dn { from { transform: translateY(-100%); } }
  .lock { display: flex; flex-direction: column; align-items: center; padding: 76px 16px 46px; text-shadow: 0 1px 10px rgba(0, 0, 0, .2); touch-action: none; }
  .lock > p { margin: 12px 0 0; font-size: 20px; font-weight: 600; } .lock > b { font: 600 104px/1 var(--ios-font); letter-spacing: -.05em; font-variant-numeric: tabular-nums; opacity: .92; }
  .nots { margin-top: auto; width: 100%; display: grid; gap: 8px; text-shadow: none; }
  .nots button { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 0; border-radius: 26px; text-align: left; font-size: 14px; line-height: 1.25; color: var(--c-ink); } .nots b { display: block; font-weight: 600; }
  .na { flex: none; width: 38px; height: 38px; border-radius: 10px; display: grid; place-items: center; font: 750 15px/1 var(--ios-font); }
  .open { margin-top: 16px; display: flex; align-items: center; gap: 6px; min-height: 44px; padding: 0 20px; border: 0; border-radius: 99px; background: rgba(255, 255, 255, .22); color: #fff; font-size: 15px; }
  .cc { background: rgba(12, 14, 22, .42); backdrop-filter: blur(34px); animation: f .2s; } @keyframes f { from { opacity: 0; } }
  .ccbg { position: absolute; inset: 0; border: 0; background: none; cursor: default; }
  .cg { position: absolute; left: 24px; right: 24px; top: 90px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; }
  .cc .i26-glass { background: rgba(255, 255, 255, .16); }
  .t { grid-column: span 2; display: flex; align-items: center; gap: 12px; height: 76px; padding: 0 16px; border: 0; border-radius: 38px; font-size: 14px !important; line-height: 1.15; font-weight: 600; text-align: left; color: #fff !important; } .t[aria-pressed="true"] { background: #fff !important; color: #0a5fd0 !important; }
  .sl { position: relative; grid-column: span 2; height: 168px; border-radius: 40px; overflow: hidden; display: grid; place-items: end center; padding-bottom: 18px; } .sl::before { content: ""; position: absolute; inset: auto 0 0; height: calc(var(--v) * 100%); background: rgba(255, 255, 255, .85); } .sl :global(.ic) { position: relative; mix-blend-mode: difference; }
  .sl input { position: absolute; inset: 0; width: 168px; height: 168px; margin: auto; left: 50%; translate: -50% 0; rotate: -90deg; opacity: 0; cursor: ns-resize; touch-action: none; }
</style>
