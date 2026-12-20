<!--
  An Android phone. Browsers of 2016 and later get a modern phone (gesture bar or three buttons,
  quick settings, rounded screen); older ones an Android 4 phone with Back, Home and Recents on the
  screen and the Holo look. Home opens a launcher with the other Android browsers of the iceberg.
  On a visitor's real phone the screen fills it, with a slim status bar and three navigation keys.

  Keys sent to the skin through sim.onKey: "GoBack" (Back key, or a swipe from the screen edge).
  The skin returns true when it used it; otherwise the page goes back, and then the app goes away.
  The skin reads --sb and --nb: heights of the status bar and of the navigation bar.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, byId, nameOf, type Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Device from "$sim/parts/Device.svelte";
  import Thumb from "$sim/skins/android/parts/Thumb.svelte";
  import { phone, type Pin } from "$sim/skins/android/parts/phone.svelte";
  import { fav } from "$sim/skins/distinct/kit";
  import "$sim/skins/android/parts/android.css";

  let { sim, b, compact, children }: { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet } = $props();
  const L = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const old = b.sim.year < 2016;
  // svelte-ignore state_referenced_locally
  const kitkat = old && b.sim.year >= 2014;
  // svelte-ignore state_referenced_locally
  const size = (b.sim.device ?? [412, 892]) as [number, number];
  // svelte-ignore state_referenced_locally
  phone.reset();
  // svelte-ignore state_referenced_locally
  phone.visit(b.id);

  // A Galaxy ships with three buttons, others with gestures; a visitor's own phone gets buttons.
  const buttons = $derived(old || compact || (phone.nav ?? (b.id === "samsung" ? "buttons" : "gesture")) === "buttons");
  const sb = $derived(phone.hide ? 0 : compact ? 26 : old ? 25 : 42);
  const nb = $derived(phone.hide ? 0 : buttons ? (compact ? 44 : 48) : 24);
  const dark = $derived(!old && sim.dark);

  let place = $state<"app" | "home" | "recents">("app");
  let drawer = $state(false);
  let shade = $state(false);
  let off = $state(false);
  let edit = $state(false);
  let bright = $state(1);
  let night = $state(false);
  let vol = $state(prefs.sound ? 6 : 0);
  let volShown = $state(false);
  let q = $state("");
  let now = $state(new Date());
  $effect(() => { const id = setInterval(() => (now = new Date()), 5000); return () => clearInterval(id); });
  const loc = $derived(prefs.lang === "ru" ? "ru-RU" : "en-GB");
  const time = $derived(now.toLocaleTimeString(loc, { hour: "2-digit", minute: "2-digit" }));
  const date = $derived(now.toLocaleDateString(loc, { weekday: "long", day: "numeric", month: "long" }));

  const ORDER = ["chrome-android", "samsung", "yandex-mobile", "edge-mobile", "opera-android", "firefox-android", "brave-mobile", "focus", "cromite", "kiwi", "dolphin", "puffin"];
  const apps = BROWSERS.filter((x) => x.sim.desk === "android").sort((x, y) => (ORDER.indexOf(x.id) + 99) % 99 - ((ORDER.indexOf(y.id) + 99) % 99));
  const short = (x: Browser) => nameOf(x, prefs.lang).replace(/\s*\(.*\)$/, "").replace(/^Microsoft /, "").replace(/^Firefox Focus$/, "Focus");

  const white = $derived(place !== "app" || off ? true : old || phone.light);
  const navWhite = $derived(place !== "app" || old ? true : phone.navLight);

  function home() { shade = false; drawer = false; edit = false; place = "home"; }
  // svelte-ignore state_referenced_locally
  phone.goHome = home;
  function back() {
    if (shade) { shade = false; return; }
    if (drawer) { drawer = false; return; }
    if (edit) { edit = false; return; }
    if (place === "recents") { place = "app"; return; }
    if (place === "home") return;
    if (sim.onKey?.(new KeyboardEvent("keydown", { key: "GoBack" }), false)) return;
    if (sim.canBack) sim.back(); else home();
  }
  function recents() { shade = false; drawer = false; place = place === "recents" ? "app" : "recents"; }
  function run(x: Browser) { if (x.id === b.id) { place = "app"; drawer = false; } else location.hash = "#/run/" + x.id; }
  function openPin(p: Pin) {
    if (p.b === b.id || !byId[p.b]) { place = "app"; if (sim.url === "newtab") sim.go(p.url); else sim.newTab(p.url); }
    else { phone.leave(p.url); location.hash = "#/run/" + p.b; }
  }
  function search(e: Event) { e.preventDefault(); if (!q.trim()) { (e.currentTarget as HTMLElement).querySelector("input")?.focus(); return; } place = "app"; if (sim.url === "newtab") sim.go(q); else sim.newTab(q); q = ""; }

  let volTimer: ReturnType<typeof setTimeout> | undefined;
  function setVol(v: number) {
    vol = Math.max(0, Math.min(10, v));
    if (prefs.sound !== vol > 0) prefs.setSound(vol > 0);
    sim.sound("click");
    volShown = true;
    clearTimeout(volTimer);
    volTimer = sim.later(() => (volShown = false), 2200);
  }
  function power() { off = !off; shade = false; }

  // Gestures: Back from the side edges, Home and Recents from the bottom bar.
  let pull = $state<{ side: "l" | "r"; y: number; d: number } | null>(null);
  function edgeDown(e: PointerEvent, side: "l" | "r") {
    const el = e.currentTarget as HTMLElement;
    const r = el.getBoundingClientRect(), k = r.height / el.offsetHeight, x0 = e.clientX, y0 = e.clientY;
    pull = { side, y: (e.clientY - r.top) / k, d: 0 };
    const mv = (m: PointerEvent) => { if (pull) pull.d = Math.max(0, ((side === "l" ? 1 : -1) * (m.clientX - x0)) / k); };
    const up = (u: PointerEvent) => {
      removeEventListener("pointermove", mv); removeEventListener("pointerup", up); removeEventListener("pointercancel", up);
      const d = pull?.d ?? 0;
      pull = null;
      if (d > 44) back();
      else if (d < 6 && Math.abs(u.clientY - y0) < 6) { el.style.pointerEvents = "none"; (document.elementFromPoint(u.clientX, u.clientY) as HTMLElement | null)?.click(); el.style.pointerEvents = ""; }
    };
    addEventListener("pointermove", mv); addEventListener("pointerup", up); addEventListener("pointercancel", up);
  }
  let pillY = 0, pillT = 0;
  function pillUp(e: PointerEvent) {
    const d = pillY - e.clientY, held = performance.now() - pillT > 450;
    if (d > 20 && held) recents(); else if (place === "app" || d > 20) home(); else place = "app";
  }

  const shelf = $derived([b.id, ...phone.recent.filter((x) => x !== b.id && byId[x])]);
</script>

{#snippet statusIcons()}
  {#if vol === 0}<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M7 3 4.2 5.6H2v4.8h2.2L7 13zM10 6l4 4M14 6l-4 4" fill="currentColor" stroke="currentColor" stroke-width="1.3" /></svg>{/if}
  <svg viewBox="0 0 18 14" aria-hidden="true"><path d="M9 13 .6 3.4a12.6 12.6 0 0 1 16.8 0z" fill="currentColor" /></svg>
  <svg viewBox="0 0 14 14" aria-hidden="true"><path d="M13 1v12H1z" fill="currentColor" /></svg>
  {#if old}<svg viewBox="0 0 9 14" aria-hidden="true"><path d="M3 0h3v1.5h2.2V14H.8V1.500H3z" fill="currentColor" /></svg>
  {:else}<svg viewBox="0 0 26 13" class="bat" aria-hidden="true"><rect x=".5" y=".5" width="22" height="12" rx="4" fill="currentColor" opacity=".35" /><path d="M4.500.5H17v12H4.500a4 4 0 0 1-4-4v-4a4 4 0 0 1 4-4z" fill="currentColor" /><path d="M24 4.500v4a2.200 2.200 0 0 0 0-4z" fill="currentColor" opacity=".5" /></svg>{/if}
{/snippet}

{#snippet navKeys(side = false)}
  <button onclick={back} disabled={place === "home" && !drawer && !shade && !edit} aria-label={L("Назад", "Back")}>
    {#if old}<svg viewBox="0 0 32 24"><path d="M9 11.500h11a5 5 0 0 1 0 10h-7M13.500 6.500l-5 5 5 5" fill="none" stroke="currentColor" stroke-width="2.400" /></svg>
    {:else}<svg viewBox="0 0 24 24"><path d="M15.500 5.500v13L6 12z" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" /></svg>{/if}{#if side}<span>{L("Назад", "Back")}</span>{/if}</button>
  <button onclick={home} disabled={place === "home" && !drawer && !shade} aria-label={L("Главный экран", "Home")}>
    {#if old}<svg viewBox="0 0 32 24"><path d="M5 12 16 3.500 27 12M8 10v10.500h16V10" fill="none" stroke="currentColor" stroke-width="2.400" /></svg>
    {:else}<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2" /></svg>{/if}{#if side}<span>{L("Домой", "Home")}</span>{/if}</button>
  <button onclick={recents} aria-label={L("Недавние приложения", "Recent apps")}>
    {#if old}<svg viewBox="0 0 32 24"><path d="M6 8.500h14v11H6zM10 8V4.500h15v11h-4.500" fill="none" stroke="currentColor" stroke-width="2.200" /></svg>
    {:else}<svg viewBox="0 0 24 24"><rect x="6" y="6" width="12" height="12" rx="2" fill="none" stroke="currentColor" stroke-width="2" /></svg>{/if}{#if side}<span>{L("Недавние", "Recents")}</span>{/if}</button>
{/snippet}

{#snippet appIcon(x: Browser)}
  <button class="app" onclick={() => run(x)}><span class="ic">{@html mark(x)}</span><span class="nm">{short(x)}</span></button>
{/snippet}

<div class="stage" class:dark={sim.dark} class:old class:compact>
  <Device {size} pad={old ? [64, 15, 60, 15] : [12, 12, 12, 12]} max={old ? 1.25 : 1.2} bare={compact} radius={old ? 3 : 42}>
    {#snippet body()}
      <div class="shadow"></div>
      <div class="case"><i class="rim"></i>{#if old}<i class="ear"></i><i class="cam"></i><i class="cam s"></i>{/if}</div>
      <button class="hw vup" onclick={() => setVol(vol + 1)} aria-label={L("Громче", "Volume up")}></button>
      <button class="hw vdn" onclick={() => setVol(vol - 1)} aria-label={L("Тише", "Volume down")}></button>
      <button class="hw pwr" onclick={power} aria-label={L("Питание: экран", "Power: screen")}></button>
      {#if !buttons}<div class="rail">{@render navKeys(true)}<p>{L("Или жестами: от края экрана и от нижней полоски", "Or with gestures: from the screen edge and the bottom bar")}</p></div>{/if}
    {/snippet}

    <div class="scr" class:old class:kitkat class:dark style:--sb="{sb}px" style:--nb="{nb}px" style:filter={bright < 1 ? `brightness(${bright})` : null}>
      <div class="app-w" class:away={place !== "app"} inert={place !== "app" || off || shade}>{@render children()}</div>

      {#if place === "home"}
        <div class="lnch">
          {#if old}
            <form class="osr" onsubmit={search}><input bind:value={q} placeholder={L("Поиск в Ледорубе", "Icepick search")} aria-label={L("Поиск", "Search")} /><button aria-label={L("Найти", "Search")}><Icon name="magnifying-glass" /></button></form>
            <button class="wid" onclick={() => (shade = true)}><b>{time}</b><span>{date}</span></button>
            <div class="grid">{#each phone.pins as p (p.b + p.url)}{@render pinIcon(p)}{/each}<button class="app" onclick={() => sim.info()}><span class="ic sys a"><Icon name="info" /></span><span class="nm">{L("Карточка", "Card")}</span></button><button class="app" onclick={() => sim.exit()}><span class="ic sys b"><Icon name="iceberg" /></span><span class="nm">{L("Айсберг", "Iceberg")}</span></button>
              {#if phone.pins.length}<button class="app" onclick={() => (edit = !edit)}><span class="ic sys c"><Icon name={edit ? "check" : "pencil-simple"} /></span><span class="nm">{edit ? L("Готово", "Done") : L("Изменить", "Edit")}</span></button>{/if}</div>
            <div class="dock">{@render appIcon(b)}{@render appIcon(apps.filter((x) => x.id !== b.id)[0])}<button class="all" onclick={() => (drawer = true)} aria-label={L("Все приложения", "All apps")}><Icon name="dots-nine" /></button>{@render appIcon(apps.filter((x) => x.id !== b.id)[1])}{@render appIcon(apps.filter((x) => x.id !== b.id)[2])}</div>
            {#if drawer}<div class="drw"><p>{L("Приложения", "Apps")}</p><div class="grid">{#each apps as x (x.id)}{@render appIcon(x)}{/each}</div></div>{/if}
          {:else}
            <button class="glance" onclick={() => (shade = true)}><b>{time}</b><span>{date}</span></button>
            <div class="grid">
              {#each apps as x (x.id)}{@render appIcon(x)}{/each}
              {#each phone.pins as p (p.b + p.url)}{@render pinIcon(p)}{/each}
            </div>
            {#if phone.pins.length}<button class="ed" onclick={() => (edit = !edit)}>{edit ? L("Готово", "Done") : L("Изменить значки", "Edit shortcuts")}</button>{/if}
            <div class="dock">
              <button class="app" onclick={() => sim.exit()}><span class="ic sys b"><Icon name="iceberg" /></span><span class="nm">{L("Айсберг", "Iceberg")}</span></button>
              <button class="app" onclick={() => sim.info()}><span class="ic sys a"><Icon name="info" /></span><span class="nm">{L("Карточка", "Card")}</span></button>
              <button class="app" onclick={() => (shade = true)}><span class="ic sys c"><Icon name="gear-six" /></span><span class="nm">{L("Настройки", "Settings")}</span></button>
              <button class="app" onclick={recents}><span class="ic sys d"><Icon name="cards" /></span><span class="nm">{L("Недавние", "Recents")}</span></button>
            </div>
            <form class="sr" onsubmit={search}><Icon name="magnifying-glass" /><input bind:value={q} placeholder={L("Поиск или адрес", "Search or address")} aria-label={L("Поиск", "Search")} /><button aria-label={L("Найти", "Search")}><Icon name="arrow-right" /></button></form>
          {/if}
        </div>
      {:else if place === "recents"}
        <div class="rec">
          <div class="rows">
            {#each shelf as id, i (id)}
              {@const x = byId[id]}
              <div class="card"><div class="ch"><span class="ic">{@html mark(x)}</span><b>{short(x)}</b><button class="rx" onclick={() => { if (id === b.id) sim.exit(); else phone.forget(id); }} aria-label={L("Закрыть приложение", "Close app") + ": " + short(x)}><Icon name="x" /></button></div>
                <button class="cb" onclick={() => run(x)} aria-label={L("Открыть", "Open") + " " + short(x)}>{#if i === 0 && sim.tab}<Thumb {sim} tab={sim.tab} scale={0.62} {dark} />{:else}<span class="big" style:--mk-bg={x.mk[0]}>{@html mark(x)}</span>{/if}</button></div>
            {/each}
          </div>
          <button class="ed" onclick={() => { if (shelf.length > 1) shelf.slice(1).forEach((x) => phone.forget(x)); else sim.exit(); }}>{shelf.length > 1 ? L("Закрыть остальные", "Close the others") : L("Закрыть всё и выйти на айсберг", "Clear all, back to the iceberg")}</button>
        </div>
      {/if}

      {#if night}<div class="nl"></div>{/if}

      {#if shade}
        <button class="shs" aria-label={L("Закрыть шторку", "Close the shade")} onclick={() => (shade = false)}></button>
        <div class="shd" role="dialog" aria-label={L("Быстрые настройки", "Quick settings")}>
          <div class="sdt"><b>{time}</b><span>{date}</span></div>
          <div class="tiles">
            {#if !old}<button class:on={prefs.dark} aria-pressed={prefs.dark} onclick={() => prefs.setTheme(prefs.dark ? "light" : "dark")}><Icon name="circle-half" /><span>{L("Тёмная тема", "Dark theme")}<small>{prefs.dark ? L("Вкл.", "On") : L("Выкл.", "Off")}</small></span></button>{/if}
            <button class:on={vol > 0} aria-pressed={vol > 0} onclick={() => setVol(vol ? 0 : 6)}><Icon name={vol ? "speaker-high" : "speaker-slash"} /><span>{L("Звук", "Sound")}<small>{vol ? L("Вкл.", "On") : L("Без звука", "Muted")}</small></span></button>
            <button class:on={night} aria-pressed={night} onclick={() => (night = !night)}><Icon name="moon-stars" /><span>{old ? L("Тёплый экран", "Warm screen") : L("Ночная подсветка", "Night Light")}<small>{night ? L("Вкл.", "On") : L("Выкл.", "Off")}</small></span></button>
            {#if !old && !compact}<button class:on={!buttons} aria-pressed={!buttons} onclick={() => phone.setNav(buttons ? "gesture" : "buttons")}><Icon name="hand-pointing" /><span>{L("Навигация", "Navigation")}<small>{buttons ? L("Три кнопки", "3 buttons") : L("Жесты", "Gestures")}</small></span></button>{/if}
          </div>
          <label class="br"><Icon name="sun" /><input type="range" min="0.35" max="1" step="0.01" bind:value={bright} style:--p="{((bright - 0.35) / 0.65) * 100}%" aria-label={L("Яркость", "Brightness")} /></label>
          <button class="ntf" onclick={() => { shade = false; sim.info(); }}><span class="ic">{@html mark(b)}</span><span><b>{nameOf(b, prefs.lang)}</b><small>{L("Открыть карточку браузера на айсберге", "Open this browser's card on the iceberg")}</small></span></button>
          <button class="ntf" onclick={power}><span class="pw"><Icon name="power" /></span><span><b>{L("Выключить экран", "Turn off the screen")}</b><small>{L("Как кнопкой питания", "Like the power button")}</small></span></button>
        </div>
      {/if}

      {#if !phone.hide}
        <button class="sts" class:w={white} class:flat={old && place === "app" && !shade} onclick={() => (shade = !shade)} aria-label={L("Строка состояния: открыть шторку", "Status bar: open the shade")} aria-expanded={shade}><span class="clk">{time}</span><span class="sic">{@render statusIcons()}</span></button>
        {#if buttons}<nav class="nav" class:w={navWhite} class:flat={old && !(place === "home")} style:background={place === "app" && !old ? phone.navBg : null} aria-label={L("Кнопки навигации", "Navigation keys")}>{@render navKeys()}</nav>
        {:else}<button class="pill" class:w={navWhite} onpointerdown={(e) => { pillY = e.clientY; pillT = performance.now(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }} onpointerup={pillUp} onkeydown={(e) => { if (e.key === "Enter" || e.key === " ") home(); }} aria-label={L("Полоска жестов: домой", "Gesture bar: home")}><i></i></button>{/if}
      {/if}
      {#if !buttons && !off}
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="edge l" onpointerdown={(e) => edgeDown(e, "l")}></div>
        <!-- svelte-ignore a11y_no_static_element_interactions -->
        <div class="edge r" onpointerdown={(e) => edgeDown(e, "r")}></div>
        {#if pull && pull.d > 4}<span class="blob {pull.side}" class:go={pull.d > 44} style:top="{pull.y}px" style:width="{Math.min(52, 14 + pull.d * 0.6)}px"><Icon name={pull.side === "l" ? "caret-left" : "caret-right"} /></span>{/if}
      {/if}
      {#if volShown}<div class="volp"><input type="range" min="0" max="10" value={vol} oninput={(e) => setVol(+e.currentTarget.value)} aria-label={L("Громкость", "Volume")} style:--p="{vol * 10}%" /><Icon name={vol ? "speaker-high" : "speaker-slash"} /></div>{/if}
      {#if off}<button class="offs" onclick={() => (off = false)}><b>{time}</b><span>{date}</span><small>{L("Коснитесь, чтобы включить экран", "Tap to wake the phone")}</small></button>{/if}
      {#if !compact && !old}<i class="hole" class:hid={off}></i>{/if}
    </div>
  </Device>
</div>

{#snippet pinIcon(p: Pin)}
  {@const f = fav(p.url, prefs.lang)}
  <button class="app" onclick={() => (edit ? phone.unpin(p) : openPin(p))} aria-label={(edit ? L("Убрать значок", "Remove shortcut") + ": " : "") + p.title}><span class="ic pin" style:background={f?.color ?? "#4b5563"}>{f?.letter ?? "W"}{#if edit}<em><Icon name="x" /></em>{/if}</span><span class="nm">{p.title}</span></button>
{/snippet}

<style>
  .stage { position: absolute; inset: 0; background: radial-gradient(60% 46% at 50% 100%, rgba(255, 255, 255, .9), transparent 70%), linear-gradient(180deg, #dfe3ea 0, #eef0f4 58%, #d3d8e1 58.200%, #e4e7ed 100%); font-family: "AN Roboto", Roboto, system-ui, sans-serif; }
  .stage.dark { background: radial-gradient(50% 40% at 50% 100%, rgba(120, 140, 180, .16), transparent 70%), linear-gradient(180deg, #15181e 0, #1c2028 58%, #101318 58.200%, #171a21 100%); }
  .stage.compact { background: #000; }
  .stage button { font: inherit; cursor: pointer; }
  .shadow { position: absolute; left: 6%; right: 6%; bottom: -14px; height: 46px; border-radius: 50%; background: rgba(0, 0, 0, .55); filter: blur(22px); }
  .case { position: absolute; inset: 0; border-radius: 54px; background: #08090b; box-shadow: 0 0 0 2px #3b3f46, 0 0 0 3.500px #9aa1ad, 0 0 0 5px #5a606b, 0 40px 80px -30px rgba(10, 16, 30, .7); }
  .rim { position: absolute; inset: 0; border-radius: inherit; box-shadow: inset 0 0 3px 1px rgba(255, 255, 255, .22); }
  .hw { position: absolute; right: -9px; width: 8px; border: 0; padding: 0; border-radius: 0 3px 3px 0; background: linear-gradient(90deg, #4c525d, #a3aab6 45%, #6b727e); z-index: -1; }
  .hw::after { content: ""; position: absolute; inset: -6px -14px -6px -4px; }
  .hw:hover { filter: brightness(1.2); } .hw:active { right: -7px; }
  .vup { top: 190px; height: 48px; } .vdn { top: 242px; height: 48px; } .pwr { top: 320px; height: 70px; }
  .old .case { border-radius: 34px; background: linear-gradient(160deg, #2a2c31, #0b0c0e 30%, #0b0c0e 70%, #1d1f23); box-shadow: 0 0 0 1px #000, 0 0 0 3px #55585f, 0 0 0 4px #1a1b1e, 0 40px 80px -30px rgba(10, 16, 30, .7); }
  .ear { position: absolute; left: 50%; top: 28px; width: 62px; height: 6px; margin-left: -31px; border-radius: 3px; background: repeating-linear-gradient(90deg, #3a3d44 0 2px, #17181b 2px 4px); box-shadow: 0 0 0 1px #000; }
  .cam { position: absolute; right: 74px; top: 24px; width: 13px; height: 13px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #4c6a96, #10141c 60%); box-shadow: 0 0 0 2px #17181b; } .cam.s { right: 104px; width: 7px; height: 7px; top: 27px; background: #1d1014; box-shadow: none; }
  .old .vup { top: 130px; } .old .vdn { top: 180px; } .old .pwr { top: 250px; height: 46px; }
  .rail { position: absolute; left: calc(100% + 34px); top: 50%; transform: translateY(-50%); width: 148px; display: grid; gap: 6px; color: #3c4350; }
  .dark .rail { color: #b9c1ce; }
  .rail button { display: flex; align-items: center; gap: 12px; min-height: 46px; padding: 0 16px 0 10px; border: 0; border-radius: 23px; background: rgba(255, 255, 255, .5); color: inherit; font-size: 14px; font-weight: 500; } .dark .rail button { background: rgba(255, 255, 255, .06); }
  .rail button:hover:not(:disabled) { background: #fff; } .dark .rail button:hover:not(:disabled) { background: rgba(255, 255, 255, .14); }
  .rail button:disabled { opacity: .45; cursor: default; } .rail svg { width: 26px; height: 26px; } .rail p { margin: 8px 10px 0; font-size: 12px; line-height: 1.4; opacity: .75; }

  .scr { position: absolute; inset: 0; overflow: hidden; background: #000; color: #fff; }
  .app-w { position: absolute; inset: 0; transition: transform .28s cubic-bezier(.3, .8, .3, 1), opacity .22s, border-radius .2s; } .app-w.away { transform: scale(.72); opacity: 0; border-radius: 40px; overflow: hidden; }
  .sts { position: absolute; left: 0; right: 0; top: 0; z-index: 120; height: var(--sb); border: 0; padding: 0 26px; background: transparent; color: #1d1f24; display: flex; align-items: center; justify-content: space-between; font-size: 14px !important; font-weight: 500 !important; transition: color .2s; } .sts.w { color: #fff; }
  .compact .sts { padding: 0 16px; font-size: 13px !important; }
  .sic { display: flex; align-items: center; gap: 6px; } .sic svg { height: 13px; width: auto; } .sic .bat { height: 12px; }
  .hole { position: absolute; z-index: 121; left: 50%; top: 11px; width: 21px; height: 21px; margin-left: -10.500px; border-radius: 50%; background: radial-gradient(circle at 40% 38%, #24344f, #05070a 55%); pointer-events: none; }
  .old .sts { height: var(--sb); padding: 0 6px; flex-direction: row-reverse; justify-content: flex-start; gap: 8px; font-size: 14px !important; font-weight: 400 !important; color: #33b5e5; } .old.kitkat .sts { color: #f1f1f1; } .old .sts.flat { background: #000; } .old .sic { gap: 5px; } .old .sic svg { height: 14px; }
  .nav { position: absolute; left: 0; right: 0; bottom: 0; z-index: 90; height: var(--nb); display: flex; justify-content: space-evenly; align-items: center; color: #24272d; } .nav.w { color: #fff; }
  .nav button { flex: 1; max-width: 110px; height: 100%; border: 0; background: transparent; color: inherit; display: grid; place-items: center; border-radius: 24px; opacity: .85; } .nav button:active { background: color-mix(in srgb, currentColor 18%, transparent); } .nav button:disabled { opacity: .3; cursor: default; } .nav svg { width: 24px; height: 24px; }
  .old .nav { color: #d6d6d6; } .old .nav.flat { background: #000; } .old .nav svg { width: 32px; } .old .nav button:active { background: radial-gradient(closest-side, rgba(51, 181, 229, .75), transparent); }
  .pill { position: absolute; z-index: 90; left: 50%; bottom: 0; width: 190px; height: var(--nb); margin-left: -95px; border: 0; padding: 0; background: transparent; display: grid; place-items: center; touch-action: none; } .pill i { width: 118px; height: 4.500px; border-radius: 3px; background: #24272d; opacity: .85; } .pill.w i { background: #fff; }
  .edge { position: absolute; z-index: 88; top: 90px; bottom: 60px; width: 11px; touch-action: none; } .edge.l { left: 0; } .edge.r { right: 0; }
  .blob { position: absolute; z-index: 130; height: 52px; margin-top: -26px; display: grid; place-items: center; background: #d3e3fd; color: #0b2a5b; font-size: 20px; pointer-events: none; } .blob.l { left: 0; border-radius: 0 26px 26px 0; } .blob.r { right: 0; border-radius: 26px 0 0 26px; } .blob.go { background: #0b57d0; color: #fff; }

  /* launcher */
  .lnch, .rec { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; animation: an-fade .25s; background: radial-gradient(90% 38% at 78% 12%, rgba(255, 214, 170, .9), transparent 70%), radial-gradient(120% 44% at 10% 34%, #8ed0ff, transparent 72%), linear-gradient(168deg, transparent 0 52%, #eaf6ff 52.200% 60%, transparent 60.200%), linear-gradient(196deg, transparent 0 60%, #7cb8e6 60.200% 72%, transparent 72.200%), linear-gradient(180deg, #5aa3e8 0 62%, #124a80 62.200% 100%); }
  .dark .lnch, .dark .rec { background: radial-gradient(80% 34% at 76% 14%, rgba(110, 255, 205, .42), transparent 70%), radial-gradient(90% 36% at 14% 28%, rgba(120, 110, 255, .5), transparent 72%), linear-gradient(168deg, transparent 0 56%, #dbe9f7 56.200% 62%, transparent 62.200%), linear-gradient(196deg, transparent 0 62%, #37658f 62.200% 73%, transparent 73.200%), linear-gradient(180deg, #070b1d 0 64%, #061a30 64.200% 100%); }
  .lnch { padding: calc(var(--sb) + 14px) 14px calc(var(--nb) + 10px); }
  .glance { align-self: flex-start; display: grid; text-align: left; border: 0; background: transparent; color: #fff; padding: 8px 12px 18px; text-shadow: 0 1px 12px rgba(0, 20, 50, .45); } .glance b { font: 400 58px/1 "AN Roboto", system-ui; letter-spacing: -.02em; } .glance span { font-size: 16px; }
  .grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px 2px; } .lnch > .grid { flex: 1; align-content: start; overflow: auto; min-height: 0; }
  .app { border: 0; padding: 4px 0; background: transparent; color: #fff; display: grid; justify-items: center; gap: 6px; min-width: 0; } .ic { position: relative; display: grid; } .ic :global(.mk) { --s: 58px; border-radius: 50%; box-shadow: 0 4px 14px -4px rgba(0, 0, 0, .5); } .app:active .ic { transform: scale(.92); }
  .nm { max-width: 100%; padding: 0 2px; font-size: 12.500px; line-height: 1.2; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; text-shadow: 0 1px 4px rgba(0, 0, 0, .55); }
  .sys, .pin { width: 58px; height: 58px; border-radius: 50%; place-items: center; font-size: 27px; background: #fff; color: #1c4d86; box-shadow: 0 4px 14px -4px rgba(0, 0, 0, .5); } .sys.b { background: #ff7a45; color: #2a0e02; } .sys.c { background: #e1e5ec; color: #3a4252; } .sys.d { background: #d7f0dd; color: #185a34; } .pin { color: #fff; font-weight: 700; border-radius: 18px; } .pin em { position: absolute; right: -6px; top: -6px; width: 24px; height: 24px; border-radius: 50%; background: #d93025; color: #fff; font-size: 13px; display: grid; place-items: center; }
  .dock { display: grid; grid-template-columns: repeat(4, 1fr); padding: 12px 0; }
  .ed { align-self: center; min-height: 42px; padding: 0 20px; margin: 6px 0; border: 0; border-radius: 21px; background: rgba(10, 22, 44, .42); color: #fff; font-size: 14px !important; font-weight: 500 !important; }
  .sr { display: flex; align-items: center; gap: 12px; height: 54px; padding: 0 6px 0 20px; border-radius: 27px; background: rgba(255, 255, 255, .94); color: #3a4252; font-size: 20px; } .dark .sr { background: rgba(32, 38, 50, .94); color: #cdd6e4; } .sr input, .osr input { flex: 1; min-width: 0; height: 100%; border: 0; outline: 0; background: transparent; color: inherit; font: 400 16px/1 "AN Roboto", system-ui; } .sr button { width: 44px; height: 44px; border: 0; border-radius: 50%; background: transparent; color: inherit; display: grid; place-items: center; }

  /* Android 4 launcher */
  .old .lnch, .old .rec { background: radial-gradient(60% 40% at 30% 70%, rgba(60, 190, 240, .5), transparent 70%), radial-gradient(70% 50% at 85% 30%, rgba(150, 70, 220, .5), transparent 70%), linear-gradient(160deg, #071226, #101a3d 50%, #060a16); } .old .lnch { padding: calc(var(--sb) + 8px) 8px calc(var(--nb) + 2px); }
  .osr { display: flex; height: 42px; padding: 0 2px 0 12px; border: 1px solid rgba(255, 255, 255, .35); border-radius: 2px; background: rgba(0, 0, 0, .38); } .osr button { width: 42px; border: 0; background: transparent; color: #cfd8e3; font-size: 20px !important; display: grid; place-items: center; }
  .wid { margin: 22px auto 14px; border: 0; background: transparent; color: #fff; display: grid; justify-items: center; } .wid b { font: 300 76px/1 "AN Roboto", system-ui; } .wid span { font-size: 13px; text-transform: uppercase; letter-spacing: .06em; color: #cfe9f5; } .old .ic :global(.mk), .old .sys, .old .pin { --s: 50px; width: 50px; height: 50px; border-radius: 12px; } .old .ic :global(.mk-c) { border-radius: 50%; } .old .nm { font-size: 12px; }
  .old .dock { grid-template-columns: repeat(5, 1fr); align-items: center; border-top: 1px solid rgba(255, 255, 255, .18); padding: 8px 0 4px; } .old .dock .nm { display: none; } .all { justify-self: center; width: 50px; height: 50px; border: 2px solid #fff; border-radius: 50%; background: rgba(255, 255, 255, .1); color: #fff; font-size: 24px !important; display: grid; place-items: center; }
  .drw { position: absolute; inset: 0; z-index: 4; padding: calc(var(--sb) + 4px) 8px var(--nb); background: rgba(0, 0, 0, .94); overflow: auto; animation: an-fade .2s; } .drw p { margin: 0 0 14px; padding: 12px 8px 8px; border-bottom: 2px solid #33b5e5; color: #33b5e5; font-size: 15px; text-transform: uppercase; }

  /* recents */
  .rec { padding: calc(var(--sb) + 12px) 0 calc(var(--nb) + 8px); justify-content: center; } .rec::before { content: ""; position: absolute; inset: 0; background: rgba(4, 10, 24, .35); } .rec > * { position: relative; }
  .rows { flex: 1; min-height: 0; display: flex; align-items: center; gap: 16px; overflow-x: auto; scroll-snap-type: x mandatory; padding: 0 13%; } .card { flex: none; width: 88%; height: 88%; scroll-snap-align: center; display: flex; flex-direction: column; gap: 8px; } .card .ic :global(.mk) { --s: 34px; }
  .ch { display: flex; align-items: center; gap: 10px; font-size: 15px; } .ch b { flex: 1; min-width: 0; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .rx { width: 44px; height: 44px; border: 0; border-radius: 50%; background: rgba(255, 255, 255, .16); color: #fff; display: grid; place-items: center; font-size: 18px !important; }
  .cb { flex: 1; min-height: 0; border: 0; padding: 0; border-radius: 26px; overflow: hidden; background: #fff; box-shadow: 0 24px 50px -18px rgba(0, 0, 0, .7); } .old .cb { border-radius: 4px; } .big { display: grid; place-items: center; height: 100%; background: var(--mk-bg); } .big :global(.mk) { --s: 108px; }
  .old .rows { flex-direction: column; align-items: stretch; padding: 10px 20px; overflow: auto; } .old .card { width: 100%; height: 230px; }

  /* shade, volume, screen off */
  .shs { position: absolute; inset: 0; z-index: 100; border: 0; background: rgba(0, 0, 0, .45); animation: an-fade .2s; }
  .shd { position: absolute; left: 8px; right: 8px; top: 6px; z-index: 110; padding: calc(var(--sb) + 4px) 14px 14px; border-radius: 34px; background: #eef1f8; color: #1b1f27; display: grid; gap: 10px; animation: shd .24s cubic-bezier(.2, .9, .3, 1); } .dark .shd { background: #15181f; color: #e6eaf2; } @keyframes shd { from { transform: translateY(-40%); opacity: 0; } }
  .sdt { display: flex; align-items: baseline; gap: 12px; padding: 0 6px; } .sdt b { font-size: 30px; font-weight: 400; } .sdt span { opacity: .75; }
  .tiles { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; } .tiles button { display: flex; align-items: center; gap: 12px; min-height: 66px; padding: 0 14px; border: 0; border-radius: 22px; background: #d9deea; color: inherit; text-align: left; font-size: 14px !important; font-weight: 500 !important; line-height: 1.25; } .dark .tiles button { background: #272c37; } .tiles .on, .dark .tiles .on { background: #0b57d0; color: #fff; } .dark .tiles .on { background: #a8c7fa; color: #062e6f; } .tiles button > :global(svg) { font-size: 22px; } .tiles small { display: block; font-weight: 400; opacity: .8; }
  .br { display: flex; align-items: center; gap: 10px; font-size: 22px; padding: 0 6px; } .br input, .volp input { -webkit-appearance: none; appearance: none; flex: 1; min-width: 0; height: 44px; margin: 0; background: transparent; } .br input::-webkit-slider-runnable-track { height: 30px; border-radius: 15px; background: linear-gradient(90deg, #0b57d0 var(--p), #d0d7e6 var(--p)); } .dark .br input::-webkit-slider-runnable-track { background: linear-gradient(90deg, #a8c7fa var(--p), #2b313d var(--p)); } .br input::-webkit-slider-thumb { -webkit-appearance: none; width: 5px; height: 40px; margin-top: -5px; border-radius: 3px; background: currentColor; }
  .ntf { display: flex; align-items: center; gap: 12px; min-height: 64px; padding: 8px 14px; border: 0; border-radius: 22px; background: #fff; color: inherit; text-align: left; } .dark .ntf { background: #20242e; } .ntf .ic :global(.mk) { --s: 38px; } .ntf b { display: block; font-weight: 500; } .ntf small { opacity: .75; } .pw { width: 38px; height: 38px; display: grid; place-items: center; border-radius: 50%; background: rgba(128, 138, 160, .25); font-size: 20px; }
  .old .shd { left: 0; right: 0; top: 0; border-radius: 0; padding: calc(var(--sb) + 2px) 8px 10px; background: rgba(12, 14, 17, .97); color: #eaeaea; border-bottom: 2px solid #33b5e5; } .old .sdt b { font-weight: 300; font-size: 38px; } .old .sdt span { text-transform: uppercase; font-size: 12px; color: #33b5e5; } .old .tiles button, .old .ntf { border-radius: 2px; background: #22262b; } .old .tiles .on { background: #0b6e92; color: #fff; } .old .br input::-webkit-slider-runnable-track { height: 4px; border-radius: 2px; background: linear-gradient(90deg, #33b5e5 var(--p), #555 var(--p)); } .old .br input::-webkit-slider-thumb { width: 18px; height: 18px; margin-top: -7px; border-radius: 50%; background: #33b5e5; box-shadow: 0 0 0 7px rgba(51, 181, 229, .3); }
  .nl { position: absolute; inset: 0; z-index: 95; pointer-events: none; background: #ffb35c; mix-blend-mode: multiply; opacity: .55; }
  .volp { position: absolute; z-index: 125; right: 12px; top: 150px; width: 52px; height: 210px; border-radius: 26px; background: #eef1f8; color: #1b1f27; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; padding-bottom: 14px; font-size: 22px; box-shadow: 0 10px 30px -8px rgba(0, 0, 0, .5); animation: an-fade .15s; } .dark .volp, .old .volp { background: #1d2129; color: #fff; } .volp input { position: absolute; left: 50%; top: 88px; flex: none; width: 150px; transform: translate(-50%, -50%) rotate(-90deg); } .volp input::-webkit-slider-runnable-track { height: 26px; border-radius: 13px; background: linear-gradient(90deg, #0b57d0 var(--p), #cdd5e5 var(--p)); } .volp input::-webkit-slider-thumb { -webkit-appearance: none; width: 4px; height: 34px; margin-top: -4px; border-radius: 2px; background: currentColor; } .old .volp input::-webkit-slider-runnable-track { background: linear-gradient(90deg, #33b5e5 var(--p), #444 var(--p)); }
  .offs { position: absolute; inset: 0; z-index: 140; border: 0; background: #000; color: #dfe6f2; display: grid; align-content: center; justify-items: center; gap: 4px; } .offs b { font: 300 84px/1 "AN Roboto", system-ui; } .offs span { opacity: .8; } .offs small { margin-top: 60px; opacity: .55; font-size: 13px; }
</style>
