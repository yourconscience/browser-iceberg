<!--
  A Windows Phone 8: 480x800 under three touch keys. Back goes back in the browser and then to Start
  (it reaches the skin as the key "GoBack"), Start shows the live tiles, Search opens the phone's
  search. Tiles: Internet Explorer, pages pinned from it, a calendar, a tile that turns over with
  browser facts, settings with the theme and the twenty accent colours; the arrow opens the app list
  with every mobile browser of the iceberg. The side keys change the volume and lock the screen.
  The phone stays whole on a real phone: its keys are the point. Shared state: wpOf(sim).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, type Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import { load } from "$lib/web/web.js";
  import Icon from "$lib/Icon.svelte";
  import Device from "$sim/parts/Device.svelte";
  import IosKeyboard from "$sim/skins/ios/parts/IosKeyboard.svelte";
  import { searchIx } from "$sim/skins/ai/shared/brain";
  import { wpOf, ACCENTS } from "$sim/skins/ios/parts/wp.svelte";
  import { drag, hold } from "$sim/skins/ios/parts/phone.svelte";
  import "$sim/skins/ios/parts/wp.css";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, children }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const wp = wpOf(sim);
  const size = $derived<[number, number]>(b.sim.device ?? [480, 800]);
  let clock = $state(new Date());
  $effect(() => { const t = setInterval(() => (clock = new Date()), 5000); return () => clearInterval(t); });
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-GB");
  const time = $derived(clock.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }));

  let view = $state<"tiles" | "apps" | "settings" | "accent" | "search">("tiles");
  let locked = $state(false);
  let lift = $state(0);
  let vol = $state(prefs.sound ? 15 : 0);
  let volOn = $state(false);
  let volT: ReturnType<typeof setTimeout> | undefined;
  let q = $state("");
  let turn = $state(0);
  let menu = $state<string | null>(null);
  let screen = $state<HTMLDivElement>();
  let searchEl = $state<HTMLInputElement>();
  let url = $state(false);
  let away = $state(false);
  $effect(() => { if (!wp.start) { away = false; return; } const t = setTimeout(() => (away = true), prefs.reducedMotion ? 0 : 260); return () => clearTimeout(t); });
  // The live tile turns over every few seconds.
  $effect(() => { if (!wp.start || prefs.reducedMotion) return; const t = setInterval(() => turn++, 4500); return () => clearInterval(t); });

  const phones = BROWSERS.filter((x) => x.form === "mobile");
  const apps = $derived([...phones].sort((x, y) => nameOf(x, sim.lang).localeCompare(nameOf(y, sim.lang))));
  // svelte-ignore state_referenced_locally
  const deal = Math.floor(Math.random() * BROWSERS.length);
  const fact = $derived(BROWSERS[(deal + Math.floor(turn / 2)) % BROWSERS.length]);
  const hits = $derived(q.trim() ? searchIx(q, sim.lang, 6) : []);
  const pageOf = (u: string) => (load(u, { b: sim.b, lang: sim.lang, caps: sim.caps, sim: sim.b.sim }) as { html: string }).html;
  const cls = $derived(["pr", "ua-modern", ...Object.keys(sim.caps).filter((k) => sim.caps[k]).map((k) => "f-" + k)].join(" "));

  const blur = () => (document.activeElement as HTMLElement)?.blur?.();
  function go(b2: Browser) { if (b2.id === b.id) { wp.start = false; view = "tiles"; } else location.hash = "#/run/" + b2.id; }
  function start() { play("click"); blur(); locked = false; menu = null; if (wp.start && view === "tiles") { wp.start = false; return; } view = "tiles"; wp.start = true; }
  function back() {
    play("click"); blur();
    if (locked) { locked = false; return; }
    if (wp.start) { if (menu) menu = null; else if (view === "accent") view = "settings"; else if (view !== "tiles") view = "tiles"; else wp.start = false; return; }
    if (!sim.onKey?.(new KeyboardEvent("keydown", { key: "GoBack" }), false)) { view = "tiles"; wp.start = true; }
  }
  function search() { play("click"); blur(); locked = false; view = "search"; wp.start = true; q = ""; setTimeout(() => searchEl?.focus(), 300); }
  function setVol(d: number) { vol = Math.min(30, Math.max(0, vol + d)); if (vol > 0 !== prefs.sound) prefs.setSound(vol > 0); volOn = true; clearTimeout(volT); volT = setTimeout(() => (volOn = false), 1800); play("click"); }
  function lock() { play("click"); blur(); lift = 0; locked = !locked; }
  const unlock = { axis: "y" as const, move: (d: number) => (lift = Math.min(0, d)), end: (d: number) => { if (d < -130) locked = false; lift = 0; } };

  const TEXT = /^(text|search|url|email|tel|password|number|)$/;
  const isText = (t: EventTarget | null): t is HTMLInputElement => t instanceof HTMLTextAreaElement || (t instanceof HTMLInputElement && TEXT.test(t.type));
  function focusin(e: FocusEvent) { if (!isText(e.target)) return; url = e.target.dataset.url !== undefined; wp.kb = 300; }
  function focusout() { setTimeout(() => { if (!isText(document.activeElement) || !screen?.contains(document.activeElement)) wp.kb = 0; }, 30); }
</script>

{#snippet body()}
  <div class="case" style:--acc={wp.accent}>
    <i class="ear"></i>
    <button class="sd vu" onclick={() => setVol(3)} aria-label={T("Громче", "Volume up")} title={T("Громче", "Volume up")}></button>
    <button class="sd vd" onclick={() => setVol(-3)} aria-label={T("Тише", "Volume down")} title={T("Тише", "Volume down")}></button>
    <button class="sd pw" onclick={lock} aria-label={T("Питание: блокировка", "Power: lock")} title={T("Питание: блокировка", "Power: lock")}></button>
    <div class="keys">
      <button onclick={back} aria-label={T("Клавиша «Назад»", "Back key")} title={T("Клавиша «Назад»", "Back key")}><Icon name="arrow-left" size="36px" /></button>
      <button onclick={start} aria-label={T("Клавиша «Пуск»", "Start key")} title={T("Клавиша «Пуск»", "Start key")}><span class="sq"><i></i><i></i><i></i><i></i></span></button>
      <button onclick={search} aria-label={T("Клавиша «Поиск»", "Search key")} title={T("Клавиша «Поиск»", "Search key")}><Icon name="magnifying-glass" size="34px" /></button>
    </div>
  </div>
{/snippet}
{#snippet tray()}<div class="tray"><span><svg viewBox="0 0 26 18" width="26" height="18" fill="currentColor">{#each [4, 7, 10, 14, 18] as h, i (i)}<rect x={i * 5} y={18 - h} width="3.6" height={h} />{/each}</svg><Icon name="wifi-high" size="22px" /></span><span><Icon name="battery-high" size="26px" /><b>{time}</b></span></div>{/snippet}

<div class="studio" class:night={sim.dark}>
  <Device {size} pad={[62, 24, 92, 24]} max={1} {body}>
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="wp8" class:dark={wp.dark} style:--acc={wp.accent} style:--kb="{wp.kb}px" bind:this={screen} onfocusin={focusin} onfocusout={focusout} onpointerdowncapture={(e) => { if (isText(e.target)) e.target.setAttribute("inputmode", "none"); }}>
      {#if wp.start}
        <div class="st">
          {@render tray()}
          {#if view === "tiles"}
            <div class="tiles">
              <button class="t m" onclick={() => { wp.start = false; }}><span class="ie">{b.mk[2]}</span><b>Internet Explorer</b></button>
              <div class="t m cal" aria-hidden="true"><span>{clock.toLocaleDateString(loc, { weekday: "short" })} <em>{clock.getDate()}</em></span><b>{T("Календарь", "Calendar")}</b></div>
              <button class="t w live" onclick={() => (turn += 2)} aria-label={T("Другой браузер", "Another browser")}>{#key turn}<span class="fl">{#if turn % 2}<strong>{fact[sim.lang].h}</strong>{:else}<i style:background={fact.mk[0]} style:color={fact.mk[1]}>{fact.mk[2]}</i><strong class="nm">{nameOf(fact, sim.lang)}<small>{fact.born}</small></strong>{/if}</span>{/key}<b>{T("Айсберг браузеров", "Browser Iceberg")}</b></button>
              {#each wp.pins as p (p.url)}
                <div class="t m pin"><button use:hold={() => (menu = p.url)} onclick={() => wp.open(p.url)} aria-label={p.title}><span class="mini"><span class={cls}>{@html pageOf(p.url)}</span></span><b>{p.title}</b></button>{#if menu === p.url}<button class="un" onclick={() => { wp.unpin(p.url); menu = null; }} aria-label={T("Открепить", "Unpin")}><Icon name="push-pin" size="24px" /></button>{/if}</div>
              {/each}
              <button class="t s" onclick={() => (view = "search")} aria-label={T("Поиск", "Search")}><Icon name="magnifying-glass" size="46px" /></button>
              <button class="t s" onclick={() => (view = "settings")} aria-label={T("Настройки", "Settings")}><Icon name="gear" size="50px" /></button>
              <button class="t s" onclick={() => prefs.setLang(sim.lang === "ru" ? "en" : "ru")} aria-label={T("Язык: русский", "Language: English")}><b class="lg">{sim.lang === "ru" ? "РУ" : "EN"}</b></button>
              <button class="t s" onclick={() => sim.exit()} aria-label={T("К айсбергу", "To the iceberg")}><Icon name="iceberg" size="48px" /></button>
            </div>
            <button class="arr" onclick={() => (view = "apps")} aria-label={T("Все приложения", "All apps")}><Icon name="arrow-right" size="28px" /></button>
          {:else if view === "apps"}
            <div class="apps">{#each apps as a (a.id)}<button onclick={() => go(a)}><i style:background={a.mk[0]} style:color={a.mk[1]}>{a.mk[2]}</i>{nameOf(a, sim.lang)}</button>{/each}</div>
            <button class="arr l" onclick={() => (view = "tiles")} aria-label={T("К плиткам", "Back to tiles")}><Icon name="arrow-left" size="28px" /></button>
          {:else if view === "search"}
            <div class="sr"><h1 class="wp-h1">{T("ледоруб", "icepick")}</h1>
              <div class="rs">{#each hits as h (h.url)}<button onclick={() => { blur(); view = "tiles"; wp.open(h.url); }}><b>{h.title}</b><span>{h.lead}</span></button>{:else}<p>{q.trim() ? T("ничего не нашлось", "no results") : T("Ищет по всей сети .ice. Результат откроется в Internet Explorer.", "Searches the whole .ice web. Results open in Internet Explorer.")}</p>{/each}</div>
              <form onsubmit={(e) => { e.preventDefault(); if (q.trim()) { blur(); view = "tiles"; wp.open("search.ice/?q=" + encodeURIComponent(q.trim())); } }}><input bind:this={searchEl} bind:value={q} inputmode="none" autocomplete="off" spellcheck="false" placeholder={T("поиск", "search")} aria-label={T("Поиск", "Search")} /><button aria-label={T("Искать", "Search now")}><Icon name="arrow-right" size="28px" /></button></form></div>
          {:else if view === "settings"}
            <div class="pg"><p class="wp-over">{T("НАСТРОЙКИ", "SETTINGS")}</p><h1 class="wp-h1">{T("тема", "theme")}</h1>
              <p class="nt">{T("Измените фон телефона и цвет плиток, ссылок и найденных слов.", "Change your phone's background and the colour of tiles, links and found words.")}</p>
              <p class="lb">{T("Фон", "Background")}</p><div class="two"><button class:on={wp.dark} aria-pressed={wp.dark} onclick={() => wp.setTheme("dark")}>{T("тёмный", "dark")}</button><button class:on={!wp.dark} aria-pressed={!wp.dark} onclick={() => wp.setTheme("light")}>{T("светлый", "light")}</button></div>
              <p class="lb">{T("Контрастный цвет", "Accent colour")}</p><button class="ac" onclick={() => (view = "accent")}><i></i>{ACCENTS.find((a) => a[2] === wp.accent)?.[sim.lang === "ru" ? 0 : 1]}</button>
              <p class="lb">{T("Звуки", "Sounds")}</p><div class="two"><button class:on={prefs.sound} aria-pressed={prefs.sound} onclick={() => { prefs.setSound(true); play("chime"); }}>{T("вкл.", "on")}</button><button class:on={!prefs.sound} aria-pressed={!prefs.sound} onclick={() => prefs.setSound(false)}>{T("выкл.", "off")}</button></div></div>
          {:else}
            <div class="pg"><p class="wp-over">{T("КОНТРАСТНЫЕ ЦВЕТА", "ACCENTS")}</p><div class="cols">{#each ACCENTS as a (a[1])}<button style:background={a[2]} class:on={wp.accent === a[2]} onclick={() => { wp.setAccent(a[2]); view = "settings"; }}><span>{a[sim.lang === "ru" ? 0 : 1]}</span></button>{/each}</div></div>
          {/if}
        </div>
      {/if}
      <div class="app" class:gone={wp.start} class:away>{@render children()}</div>
      {#if wp.kb}{#key url}<IosKeyboard look="wp" {url} dark={wp.dark} />{/key}{/if}
      {#if locked}
        <div class="lock" use:drag={unlock} style:transform={lift ? `translateY(${lift}px)` : null} role="dialog" tabindex="-1" aria-label={T("Экран блокировки", "Lock screen")}><button onclick={() => (locked = false)} aria-label={T("Разблокировать", "Unlock")}><Icon name="caret-up" size="34px" /></button><div><b>{time}</b><span>{clock.toLocaleDateString(loc, { weekday: "long" })}</span><span>{clock.toLocaleDateString(loc, { day: "numeric", month: "long" })}</span></div></div>
      {/if}
      {#if volOn}<div class="vol" aria-hidden="true"><b>{String(vol).padStart(2, "0")}</b><span>/30</span><em>{prefs.sound ? T("звонок", "ring") : T("без звука", "silent")}</em></div>{/if}
    </div>
  </Device>
</div>

<style>
  /* Keeps a phone larger than its area centred: the grid track must not grow to its unscaled size. */
  .studio :global(.dev-area) { grid-template: 100% / 100%; }
  .studio { position: absolute; inset: 0; background: radial-gradient(60% 55% at 50% 42%, #fff, transparent 72%), linear-gradient(#e6ebef, #c3ccd4); } .studio.night { background: radial-gradient(55% 52% at 50% 40%, #28313a, transparent 72%), linear-gradient(#12161a, #060809); }
  .case { position: absolute; inset: 0; border-radius: 46px; background: linear-gradient(100deg, color-mix(in srgb, var(--acc) 78%, #fff), var(--acc) 12%, color-mix(in srgb, var(--acc) 80%, #000) 50%, var(--acc) 88%, color-mix(in srgb, var(--acc) 70%, #000)); box-shadow: 0 44px 80px -26px rgba(0, 0, 0, .55), 0 12px 28px -10px rgba(0, 0, 0, .35); } .case::before { content: ""; position: absolute; inset: 8px 10px; border-radius: 38px; background: linear-gradient(150deg, #25272a, #050506 40%, #0c0c0e); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .1); }
  .ear { position: absolute; top: 28px; left: 50%; width: 76px; height: 8px; margin-left: -38px; border-radius: 9px; background: repeating-linear-gradient(90deg, #4a4c50 0 2px, #141517 2px 4px); }
  .sd { position: absolute; right: -13px; width: 18px; padding: 0; border: 0; background: none; cursor: pointer; } .sd::after { content: ""; position: absolute; inset: 0 8px 0 auto; width: 5px; border-radius: 0 3px 3px 0; background: linear-gradient(90deg, #2a2c2f, #6d7075); } .sd:hover::after { filter: brightness(1.4); } .sd:active::after { transform: translateX(-2px); } .vu { top: 170px; height: 62px; } .vd { top: 236px; height: 62px; } .pw { top: 352px; height: 78px; }
  .keys { position: absolute; left: 30px; right: 30px; bottom: 14px; display: flex; justify-content: space-between; } .keys button { width: 110px; height: 70px; padding: 0; border: 0; background: none; color: #d9dcdf; display: grid; place-items: center; cursor: pointer; } .keys button:hover { color: #fff; filter: drop-shadow(0 0 8px rgba(255, 255, 255, .6)); } .keys button:active { color: var(--acc); } .sq { display: grid; grid-template-columns: 14px 14px; gap: 3px; } .sq i { height: 14px; background: currentColor; }
  .wp8 { position: absolute; inset: 0; overflow: hidden; background: var(--wp-bg); color: var(--wp-ink); perspective: 1400px; }
  .app { position: absolute; inset: 0; background: var(--wp-bg); transform-origin: 0 50%; transition: transform .26s cubic-bezier(.3, 0, .6, 1), opacity .26s; } .app.gone { transform: rotateY(-70deg); opacity: 0; pointer-events: none; } .app.away { display: none; }
  .tray { position: absolute; z-index: 4; inset: 0 0 auto; height: 34px; padding: 0 12px; display: flex; align-items: center; justify-content: space-between; background: var(--wp-bg); font-size: 19px; } .tray span { display: flex; align-items: center; gap: 8px; } .tray b { font-weight: 500; }
  .st { position: absolute; inset: 0; animation: tin .34s cubic-bezier(.1, .7, .2, 1); } @keyframes tin { from { transform: rotateY(50deg); opacity: 0; } }
  .tiles { position: absolute; inset: 34px 0 0; overflow: auto; scrollbar-width: none; display: grid; grid-template-columns: repeat(4, 99px); grid-auto-rows: 99px; grid-auto-flow: dense; gap: 12px; padding: 12px 24px 90px; } .t { position: relative; padding: 0; border: 0; background: var(--acc); color: #fff; overflow: hidden; font: inherit; text-align: left; } button.t, .pin button { cursor: pointer; } .t:active:not(.cal) { transform: scale(.97); } .m { grid-column: span 2; grid-row: span 2; } .w { grid-column: span 4; grid-row: span 2; } .s { display: grid; place-items: center; } .t > b:not(.lg), .pin b { position: absolute; left: 12px; right: 12px; bottom: 9px; font-size: 19px; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .ie { position: absolute; inset: 0 0 18px; display: grid; place-items: center; font: 300 104px/1 "Segoe UI", "WpSans", sans-serif; letter-spacing: -.04em; } .cal span { position: absolute; right: 14px; top: 34px; font-size: 32px; } .cal em { font-style: normal; font-size: 88px; line-height: 1; font-weight: 300; } .lg { font-size: 34px; font-weight: 300; } .live .fl { position: absolute; inset: 0 0 34px; display: flex; align-items: center; gap: 22px; padding: 18px 22px; animation: flip .5s cubic-bezier(.2, .8, .3, 1); } @keyframes flip { from { transform: rotateX(-90deg); } } .fl i { flex: none; width: 104px; height: 104px; display: grid; place-items: center; font: 700 38px/1 "Segoe UI", "WpSans", sans-serif; } .fl strong { font-weight: 300; font-size: 29px; line-height: 1.22; } .nm { font-size: 34px !important; } .fl small { display: block; font-size: 22px; opacity: .8; }
  .pin button:first-child { position: absolute; inset: 0; width: 100%; padding: 0; border: 0; background: none; color: #fff; font: inherit; text-align: left; } .mini { position: absolute; inset: 0; overflow: hidden; background: #fff; } .mini > span { display: block; width: 480px; min-height: 480px; transform: scale(.4375); transform-origin: 0 0; padding: 14px; box-sizing: border-box; } .pin b { left: 0; right: 0; bottom: 0; padding: 6px 12px 8px; background: color-mix(in srgb, var(--acc) 88%, transparent); } .un { position: absolute; top: 6px; right: 6px; width: 54px; height: 54px; border: 2px solid #000; border-radius: 50%; background: #fff; color: #000; display: grid; place-items: center; transform: rotate(45deg); }
  .arr { position: absolute; right: 18px; bottom: 18px; width: 58px; height: 58px; padding: 0; border: 3px solid var(--wp-ink); border-radius: 50%; background: var(--wp-bg); color: var(--wp-ink); display: grid; place-items: center; cursor: pointer; } .arr.l { right: auto; left: 18px; } .arr:active { background: var(--acc); }
  .apps { position: absolute; inset: 34px 0 0 88px; overflow: auto; scrollbar-width: none; padding: 14px 12px 40px 0; } .apps button { display: flex; align-items: center; gap: 18px; width: 100%; min-height: 76px; padding: 5px 0; border: 0; background: none; color: inherit; font: inherit; font-size: 29px; text-align: left; line-height: 1.1; cursor: pointer; } .apps button:active { color: var(--acc); } .apps i { flex: none; width: 62px; height: 62px; display: grid; place-items: center; font: 700 22px/1 "Segoe UI", "WpSans", sans-serif; }
  .sr, .pg { position: absolute; inset: 34px 0 0; display: flex; flex-direction: column; padding: 12px 24px 0; } .pg { overflow: auto; scrollbar-width: none; padding-bottom: 30px; } .rs { flex: 1; min-height: 0; overflow: auto; scrollbar-width: none; } .rs button { display: block; width: 100%; padding: 12px 0; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; } .rs b { display: block; font-size: 30px; font-weight: 300; } .rs span, .rs p, .nt { font-size: 21px; color: var(--wp-dim); line-height: 1.35; } .sr form { flex: none; display: flex; padding: 12px 0 calc(var(--kb) + 18px); } .sr input { flex: 1; min-width: 0; height: 66px; padding: 0 14px; border: 3px solid var(--acc); background: #fff; color: #000; font: inherit; font-size: 27px; outline: 0; border-radius: 0; } .sr form button { width: 66px; border: 0; background: var(--acc); color: #fff; display: grid; place-items: center; cursor: pointer; }
  .lb { margin: 22px 0 8px; color: var(--wp-dim); font-size: 20px; } .nt { margin: 4px 0 0; } .two { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; } .two button, .ac { height: 66px; border: 3px solid var(--wp-ink); background: none; color: inherit; font: inherit; font-size: 26px; cursor: pointer; } .two button.on { background: var(--acc); border-color: var(--acc); color: #fff; } .ac { display: flex; align-items: center; gap: 16px; padding: 0 12px; } .ac i { width: 36px; height: 36px; background: var(--acc); } .cols { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-top: 14px; } .cols button { aspect-ratio: 1; padding: 0; border: 0; position: relative; cursor: pointer; } .cols .on { box-shadow: 0 0 0 4px var(--wp-ink); } .cols span { position: absolute; left: 6px; right: 4px; bottom: 5px; text-align: left; font: 15px/1.1 "Segoe UI", "WpSans", sans-serif; color: #fff; text-shadow: 0 0 4px rgba(0, 0, 0, .45); overflow: hidden; text-overflow: ellipsis; }
  .lock { position: absolute; inset: 0; z-index: 80; display: flex; flex-direction: column; justify-content: flex-end; padding: 0 26px 70px; background: radial-gradient(60% 40% at 70% 20%, color-mix(in srgb, var(--acc) 70%, #fff), transparent 70%), linear-gradient(165deg, color-mix(in srgb, var(--acc) 80%, #000), #07131c 75%); color: #fff; touch-action: none; } .lock button { align-self: center; width: 90px; height: 60px; margin-bottom: auto; margin-top: 24px; border: 0; background: none; color: #fff; cursor: pointer; display: grid; place-items: center; } .lock b { display: block; font-size: 108px; font-weight: 300; line-height: 1; letter-spacing: -.03em; } .lock span { display: block; font-size: 44px; font-weight: 300; line-height: 1.12; }
  .vol { position: absolute; z-index: 85; inset: 0 0 auto; height: 92px; padding: 0 24px; display: flex; align-items: center; gap: 6px; background: #1f1f1f; color: #fff; animation: vd .2s; } @keyframes vd { from { transform: translateY(-100%); } } .vol b { font-size: 52px; font-weight: 300; } .vol span { font-size: 24px; opacity: .7; } .vol em { margin-left: auto; font-style: normal; font-size: 24px; }
  @media (prefers-reduced-motion: reduce) { .app, .st, .live .fl, .vol { transition: none; animation: none; } }
</style>
