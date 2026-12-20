<!--
  The first Android phone, 2008: 320x480 touch screen, a chin with the call, Home, Back and end keys, a
  trackball (roll it with a finger or the mouse wheel, press it for OK) and the Menu key, and a QWERTY
  keyboard that slides out. Keys: Call Home GoBack EndCall ContextMenu Enter Arrow*, letters, digits,
  Backspace, Shift (handled here). A skin opens the keyboard with the "simkeyboard" event.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Device from "../parts/Device.svelte";
  import Stage from "../skins/oldphones/kit/Stage.svelte";
  import PhoneAppView from "../skins/oldphones/kit/PhoneAppView.svelte";
  import { Handset } from "../skins/oldphones/kit/handset.svelte";
  import { PhoneApps, Clock } from "../skins/oldphones/kit/apps.svelte";
  import { WALLS } from "../skins/oldphones/kit/PhoneHome.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, children }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const hs = new Handset(sim);
  hs.endSleeps = true;
  hs.qwerty = true;
  hs.extra = { Backspace: "GoBack" };
  // svelte-ignore state_referenced_locally
  const apps = new PhoneApps(sim, hs);
  // svelte-ignore state_referenced_locally
  const clock = new Clock(b.sim.year);
  $effect(() => hs.attach());

  let aw = $state(0);
  let ah = $state(0);
  let kbd = $state(false);
  let shift = $state(false);
  let shade = $state(false);
  let drawer = $state(false);
  let sel = $state(-1);
  // svelte-ignore state_referenced_locally
  let wall = $state(sim.getState("wall", 0));
  /** Wide view: the phone lies on its side above the open keyboard. Narrow: the keyboard covers the chin. */
  const side = $derived(kbd && aw > ah);

  const ROWS = [["1", "2", "3", "4", "5", "6", "7", "8", "9", "0"], ["q", "w", "e", "r", "t", "y", "u", "i", "o", "p"], ["a", "s", "d", "f", "g", "h", "j", "k", "l", "Backspace"], ["Shift", "z", "x", "c", "v", "b", "n", "m", ".", "Enter"]];
  hs.onDeviceKey = (k) => {
    if (k === "Home") { shade = false; drawer = false; apps.close(); hs.toHome(); return true; }
    if (shade && (k === "GoBack" || k === "Escape")) { shade = false; return true; }
    return false;
  };
  const tiles = $derived([
    ...[b, ...BROWSERS.filter((x) => x.sim.desk === b.sim.desk && x.id !== b.id)].map((x) => ({ l: x.id === b.id ? t("Браузер", "Browser") : nameOf(x, sim.lang), b: x, i: "", c: "", act: () => (x.id === b.id ? hs.toApp() : (location.hash = "#/run/" + x.id)) })),
    { l: t("Сообщения", "Messaging"), b: null, i: "chat-circle-dots", c: "#7fb93b", act: () => apps.open("messages") },
    { l: t("Контакты", "Contacts"), b: null, i: "users", c: "#5d8fc9", act: () => apps.open("contacts") },
    { l: t("Календарь", "Calendar"), b: null, i: "calendar-blank", c: "#d9573c", act: () => apps.open("calendar") },
    { l: t("Обои", "Wallpaper"), b: null, i: "image", c: "#8d6cc7", act: () => { wall = (wall + 1) % WALLS.length; sim.setState("wall", wall); drawer = false; } },
    { l: t("О браузере", "About"), b: null, i: "info", c: "#2f9aa8", act: () => sim.info() },
    { l: t("Выключить", "Power off"), b: null, i: "power", c: "#555b63", act: () => sim.exit() },
  ]);
  const shown = $derived(drawer ? tiles : tiles.slice(0, 4));
  hs.onHomeKey = (k) => {
    if (apps.app) return apps.key(k);
    if (k === "GoBack" || k === "Escape") { if (!drawer) return k === "GoBack" && (hs.toApp(), true); drawer = false; return true; }
    if (k === "ContextMenu") { drawer = !drawer; return true; }
    if (k === "Call") { apps.open("contacts"); return true; }
    const n = shown.length;
    if (k === "ArrowRight") sel = (sel + 1) % n; else if (k === "ArrowLeft") sel = (sel + n - 1) % n;
    else if (k === "ArrowDown") { if (drawer) sel = Math.min(n - 1, sel + 4); else sel = Math.max(0, sel); } else if (k === "ArrowUp") { if (drawer) sel = Math.max(0, sel - 4); else drawer = true; }
    else if (k === "Enter" && sel >= 0) shown[sel].act(); else return false;
    return true;
  };
  function typeKey(k: string) { if (k.length === 1) { hs.press(shift ? k.toUpperCase() : k); shift = false; } else hs.press(k); }
  const kAttrs = (k: string, label = k) => { const a = hs.key(k, label); return { ...a, onclick: () => { hs.flash(k); typeKey(k); }, onpointerdown: () => (hs.down[k] = true) }; };
  const ang = $derived({ h: (clock.now.getHours() % 12) * 30 + clock.now.getMinutes() / 2, m: clock.now.getMinutes() * 6 });
  const hints = $derived([
    { k: ["↑", "↓", "←", "→"], what: t("трекбол", "trackball"), press: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    { k: ["Enter"], what: t("нажать трекбол", "press the trackball"), press: ["Enter"] },
    { k: ["F10"], what: t("клавиша «Меню»", "the Menu key"), press: ["ContextMenu"] },
    { k: ["⌫"], what: t("клавиша «Назад»", "the Back key"), press: ["GoBack"] },
    { k: ["Home"], what: t("домашний экран", "home screen"), press: ["Home"] },
  ]);
</script>

{#snippet chin()}
  <div class="chin">
    <button class="menu" {...hs.key("ContextMenu", t("Меню", "Menu key"))}><svg viewBox="0 0 34 12"><path d="M3 2h28M3 6h28M3 10h28" /></svg></button>
    <button class="ck g" {...hs.key("Call", t("Вызов", "Call key"))}><svg viewBox="0 0 24 24"><path d="M3 10c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
    <button class="ck" {...hs.key("Home", t("Домой", "Home key"))}><svg viewBox="0 0 24 24"><path d="M12 4 3 12h3v7h5v-5h2v5h5v-7h3z" /></svg></button>
    <button class="ball" {...hs.ball(t("Трекбол", "Trackball"))}><i></i></button>
    <button class="ck" {...hs.key("GoBack", t("Назад", "Back key"))}><svg viewBox="0 0 24 24"><path d="M10 5 4 10.500l6 5.500v-3.500h5a2.500 2.500 0 0 1 0 5h-4v3h4a5.500 5.500 0 0 0 0-11h-5z" /></svg></button>
    <button class="ck r" {...hs.key("EndCall", t("Погасить экран", "End key, screen off"))}><svg viewBox="0 0 24 24"><path d="M3 14c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
  </div>
{/snippet}
{#snippet keyboard()}
  <div class="kb">
    {#each ROWS as r, i (i)}<div class="kr">{#each r as k (k)}
      {#if k === "Shift"}<button type="button" tabindex="-1" class="kk" class:on={shift} aria-label={t("Регистр", "Shift")} onmousedown={(e) => e.preventDefault()} onclick={() => (shift = !shift)}>⇧</button>
      {:else}<button class="kk" {...kAttrs(k, k === "Backspace" ? t("Стереть", "Delete") : k === "Enter" ? t("Ввод", "Enter") : k)}>{k === "Backspace" ? "⌫" : k === "Enter" ? "↵" : shift ? k.toUpperCase() : k}</button>{/if}{/each}</div>{/each}
    <div class="kr">
      {#each ["@", "/", "-"] as k (k)}<button class="kk" {...kAttrs(k)}>{k}</button>{/each}
      <button class="kk sp" {...kAttrs(" ", t("Пробел", "Space"))}></button>
      {#each [":", "?"] as k (k)}<button class="kk" {...kAttrs(k)}>{k}</button>{/each}
      <button type="button" tabindex="-1" class="kk fold" aria-label={t("Задвинуть клавиатуру", "Close the keyboard")} onmousedown={(e) => e.preventDefault()} onclick={() => (kbd = false)}><Icon name="caret-up" size="20px" /></button>
    </div>
  </div>
{/snippet}

<Stage {hs} {hints} tint="#8b8e86" quiet={side}>
  <div class="area" class:side class:deck={kbd && !side} bind:clientWidth={aw} bind:clientHeight={ah}>
    <Device size={side ? [480, 320] : (b.sim.device ?? [320, 480])} pad={side ? [24, 132, 246, 46] : [46, 22, kbd ? 196 : 132, 22]} max={side ? 1.45 : 1.4} radius={1}>
      {#snippet body()}
        {#if side}<div class="deckboard">{@render keyboard()}</div>{/if}
        <div class="shellb" class:side>
          <div class="face"></div><div class="lip"></div><div class="ear"></div>
          {@render chin()}
          {#if !kbd}<button type="button" tabindex="-1" class="slide" aria-label={t("Выдвинуть клавиатуру", "Slide out the keyboard")} title={t("Выдвинуть клавиатуру", "Slide out the keyboard")} onmousedown={(e) => e.preventDefault()} onclick={() => (kbd = true)}><i></i></button>{/if}
        </div>
        {#if kbd && !side}<div class="cover">{@render keyboard()}</div>{/if}
      {/snippet}
      <!-- svelte-ignore a11y_no_static_element_interactions -->
      <div class="lcd" {@attach (el) => { const on = (e: Event) => { if (aw < 700 || matchMedia("(pointer: coarse)").matches) kbd = (e as CustomEvent<boolean>).detail; }; const home = () => hs.toHome(); el.addEventListener("simkeyboard", on); el.addEventListener("simhome", home); return () => { el.removeEventListener("simkeyboard", on); el.removeEventListener("simhome", home); }; }}>
        <button type="button" tabindex="-1" class="sb" aria-label={t("Уведомления", "Notifications")} onclick={() => (shade = !shade)}>
          {#if apps.unread}<Icon name="chat-circle-dots" size="15px" />{/if}<span></span><em>3G</em><i class="sg"><b></b><b></b><b></b><b></b></i><i class="bt"><b></b></i><strong>{clock.h12} {clock.ap}</strong>
        </button>
        <div class="scr">
          <div class="app" inert={hs.home}>{@render children()}</div>
          {#if hs.home}
            <div class="home" style:background={WALLS[wall]}>
              {#if apps.app}<PhoneAppView {apps} soft={false} />
              {:else}
                {#if !drawer}
                  <svg class="clk" viewBox="0 0 120 120"><circle cx="60" cy="60" r="57" fill="#f4f4ef" stroke="#2a2a2a" stroke-width="5" />{#each Array(12) as _, i (i)}<path d="M60 10v9" stroke="#333" stroke-width={i % 3 ? 2 : 4} transform="rotate({i * 30} 60 60)" />{/each}<path d="M60 66V30" stroke="#111" stroke-width="6" stroke-linecap="round" transform="rotate({ang.h} 60 60)" /><path d="M60 70V16" stroke="#111" stroke-width="3.500" stroke-linecap="round" transform="rotate({ang.m} 60 60)" /><circle cx="60" cy="60" r="4.500" fill="#f60" /></svg>
                {/if}
                <div class="grid" class:drawer>
                  {#each shown as x, i (x.l)}<button type="button" tabindex="-1" class:sel={i === sel} onclick={x.act}><span style:--c={x.c}>{#if x.b}{@html mark(x.b, "g-mk")}{:else}<Icon name={x.i} size="30px" />{/if}</span><small>{x.l}</small></button>{/each}
                </div>
                <button type="button" tabindex="-1" class="tab" class:up={drawer} aria-label={t("Все приложения", "All applications")} onclick={() => { drawer = !drawer; sel = -1; }}><i></i></button>
              {/if}
            </div>
          {/if}
          {#if shade}
            <div class="shade">
              <div class="sh-d">{clock.date(sim.lang, { day: "numeric", month: "long", year: "numeric" })}</div>
              <div class="sh-h">{t("Уведомления", "Notifications")}{#if apps.unread}<button type="button" tabindex="-1" onclick={() => { apps.read = [0, 1, 2, 3]; sim.setState("sms-read", apps.read); }}>{t("Очистить", "Clear notifications")}</button>{/if}</div>
              {#each apps.messages as m, i (i)}{#if !apps.read.includes(i)}<button type="button" tabindex="-1" class="sh-r" onclick={() => { shade = false; hs.toHome(); apps.open("messages"); apps.openMsg(i); }}><Icon name="chat-circle-dots" size="22px" /><span><b>{m.from}</b><small>{m.text}</small></span><em>{m.at}</em></button>{/if}{:else}{/each}
              {#if !apps.unread}<p>{t("Нет уведомлений", "No notifications")}</p>{/if}
              <button type="button" tabindex="-1" class="sh-c" aria-label={t("Свернуть", "Close")} onclick={() => (shade = false)}><i></i></button>
            </div>
          {/if}
        </div>
        <div class="dark" class:off={!hs.lit}></div>
      </div>
    </Device>
  </div>
</Stage>

<style>
  .area { position: absolute; inset: 0; }
  button { font: inherit; cursor: pointer; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .shellb { position: absolute; inset: 0; border-radius: 34px 34px 40px 40px; background: linear-gradient(95deg, #1c1d1f, #55585c 3%, #2d2f32 8%, #3a3c40 50%, #2a2c2f 92%, #5d6064 97%, #17181a); box-shadow: 0 44px 60px -22px rgba(0, 0, 0, .6), 0 12px 22px -8px rgba(0, 0, 0, .4), inset 0 2px 1px rgba(255, 255, 255, .5), inset 0 -3px 5px rgba(0, 0, 0, .5); }
  .shellb.side { inset: 0 0 222px 0; border-radius: 34px 40px 40px 34px; }
  .deck .shellb { bottom: 0; }
  .face { position: absolute; left: 10px; right: 10px; top: 12px; height: 526px; border-radius: 22px 22px 8px 8px; background: linear-gradient(115deg, rgba(255, 255, 255, .16), transparent 30%), #08090a; box-shadow: 0 0 0 1px #000, 0 1px 0 1px rgba(255, 255, 255, .12); }
  .side .face { left: 12px; top: 10px; bottom: 10px; right: auto; width: 526px; height: auto; border-radius: 22px 8px 8px 22px; }
  .lip { position: absolute; left: 12px; right: 12px; bottom: 10px; height: 112px; border-radius: 10px 10px 32px 32px; background: linear-gradient(180deg, #3f4246, #2b2d30 40%, #222426); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .22), inset 0 8px 14px rgba(255, 255, 255, .05); }
  .side .lip { left: auto; right: 10px; top: 12px; bottom: 12px; width: 112px; height: auto; border-radius: 10px 32px 32px 10px; }
  .deck .lip { display: none; }
  .ear { position: absolute; left: 50%; top: 25px; width: 78px; height: 6px; margin-left: -39px; border-radius: 4px; background: repeating-linear-gradient(90deg, #000 0 2px, #55595f 2px 3px); box-shadow: inset 0 1px 2px #000; }
  .side .ear { left: 26px; top: 50%; width: 6px; height: 78px; margin: -39px 0 0; background: repeating-linear-gradient(180deg, #000 0 2px, #55595f 2px 3px); }

  .chin { position: absolute; left: 14px; right: 14px; bottom: 14px; height: 106px; }
  .deck .chin { bottom: auto; top: 528px; height: 58px; }
  .side .chin { left: auto; right: -101px; top: 50%; bottom: auto; width: 336px; margin-top: -53px; transform: rotate(-90deg); }
  .ck, .menu { position: absolute; display: grid; place-items: center; color: #e7eaed; background: linear-gradient(180deg, #5a5d62, #33363a 50%, #26282b); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .35), 0 1px 3px #000; }
  .menu { left: 50%; top: 0; width: 104px; height: 34px; margin-left: -52px; border-radius: 9px; } .menu svg { width: 30px; height: 11px; stroke: currentColor; stroke-width: 1.8; }
  .ck { width: 56px; height: 50px; border-radius: 12px; bottom: 6px; } .ck svg { width: 25px; height: 25px; fill: currentColor; }
  .ck.g { left: 4px; color: #4fd07e; border-radius: 12px 12px 12px 26px; } .ck:nth-of-type(3) { left: 66px; } .ck:nth-of-type(5) { right: 66px; } .ck.r { right: 4px; color: #ff5d55; border-radius: 12px 12px 26px 12px; }
  .ball { position: absolute; left: 50%; bottom: 3px; width: 58px; height: 58px; margin-left: -29px; border-radius: 50%; background: radial-gradient(circle, #111 55%, #6b6f75 58%, #2a2c2f 70%); display: grid; place-items: center; touch-action: none; cursor: grab; }
  .ball i { width: 32px; height: 32px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, #fff, #c9ced4 30%, #7d838a 75%, #4b5056); box-shadow: 0 2px 4px #000; }
  .deck .ck { bottom: 4px; } .deck .ball { bottom: 0; } .deck .menu { top: -2px; display: none; }
  [data-down] { filter: brightness(1.45); } .ball[data-down] i { transform: scale(.93); }
  .slide { position: absolute; right: -9px; top: 190px; width: 15px; height: 96px; border-radius: 0 9px 9px 0; background: linear-gradient(90deg, #26282b, #6a6e74); box-shadow: inset -1px 0 0 rgba(255, 255, 255, .4), 2px 2px 5px rgba(0, 0, 0, .45); } .slide i { display: block; width: 3px; height: 44px; margin: 0 auto; border-radius: 2px; background: #14161a; }
  .slide::after { content: ""; position: absolute; inset: -10px -12px -10px -8px; }

  .deckboard { position: absolute; left: 6px; right: 6px; bottom: 0; height: 262px; padding: 46px 18px 16px; border-radius: 30px; background: linear-gradient(180deg, #141517, #3a3d41 30%, #26282b); box-shadow: 0 30px 50px -20px rgba(0, 0, 0, .7), inset 0 -2px 3px rgba(255, 255, 255, .12); animation: slide .26s ease-out; }
  @keyframes slide { from { transform: translateY(-150px); } }
  .cover { position: absolute; left: 6px; right: 6px; bottom: 5px; height: 0; } .deck .cover { height: 126px; top: auto; }
  .kb { height: 100%; display: flex; flex-direction: column; gap: 4px; }
  .kr { flex: 1; display: flex; gap: 4px; min-height: 0; }
  .kk { flex: 1; min-width: 0; border-radius: 6px; color: #eef1f4; font: 600 16px/1 "OP Noto", system-ui, sans-serif; background: linear-gradient(180deg, #575b61, #3a3d42); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .28), 0 1px 2px #000; } .kk.sp { flex: 3.4; } .kk.on, .kk.fold { background: linear-gradient(180deg, #ff9a3d, #d65f00); color: #1d0b03; }

  .lcd { position: absolute; inset: 0; display: flex; flex-direction: column; background: #000; font: 14px/1.25 "Droid Sans", "OP Noto", "Noto Sans", Roboto, sans-serif; --a-font: 16px/1.3 "Droid Sans", "OP Noto", "Noto Sans", Roboto, sans-serif; --a-bg: #000; --a-ink: #fff; --a-line: #333; --a-row: 62px; --a-h: linear-gradient(#9b9b9b, #6c6c6c); --a-sel: linear-gradient(#ffc24a, #ff9600); --a-sel-ink: #000; --a-day: 44px; }
  .sb { flex: none; display: flex; align-items: center; gap: 5px; width: 100%; height: 25px; padding: 0 6px; color: #2b2b2b; background: linear-gradient(#f1f1f1, #cfcfcf 50%, #b5b5b5); border-bottom: 1px solid #777; } .sb span { flex: 1; } .sb em { font: 700 10px/1 "OP Noto", sans-serif; } .sb strong { font-weight: 700; font-size: 14px; }
  .sg { display: flex; align-items: flex-end; gap: 1px; height: 12px; } .sg b { width: 3px; background: #2b2b2b; height: 4px; } .sg b:nth-child(2) { height: 7px; } .sg b:nth-child(3) { height: 9px; } .sg b:nth-child(4) { height: 12px; }
  .bt { width: 10px; height: 15px; border: 2px solid #2b2b2b; border-radius: 2px; display: flex; align-items: flex-end; } .bt b { width: 100%; height: 75%; background: #4f9c1c; }
  .scr { position: relative; flex: 1; min-height: 0; overflow: hidden; } .app { position: absolute; inset: 0; }
  .home { position: absolute; inset: 0; z-index: 5; color: #fff; }
  .clk { position: absolute; left: 50%; top: 44px; width: 148px; margin-left: -74px; filter: drop-shadow(0 4px 8px rgba(0, 0, 0, .5)); }
  .grid { position: absolute; left: 0; right: 0; bottom: 44px; display: grid; grid-template-columns: repeat(4, 1fr); gap: 8px 0; padding: 0 4px; } .grid.drawer { top: 0; bottom: 34px; align-content: start; padding-top: 14px; background: rgba(0, 0, 0, .82); gap: 14px 0; }
  .grid button { display: grid; justify-items: center; gap: 4px; min-height: 76px; padding: 4px 2px; border-radius: 8px; background: transparent; color: #fff; } .grid button.sel, .grid button:active { background: linear-gradient(#ffc24a, #ff9600); color: #000; }
  .grid span { width: 48px; height: 48px; display: grid; place-items: center; border-radius: 10px; background: radial-gradient(90% 70% at 30% 10%, rgba(255, 255, 255, .6), transparent 60%), var(--c); } .grid span :global(.g-mk) { --s: 48px; } .grid small { max-width: 100%; padding: 0 5px; border-radius: 8px; font-size: 13px; background: rgba(0, 0, 0, .5); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .grid .sel small { background: transparent; }
  .tab { position: absolute; left: 50%; bottom: 0; width: 120px; height: 34px; margin-left: -60px; border-radius: 10px 10px 0 0; background: linear-gradient(#fafafa, #a8a8a8); box-shadow: 0 0 6px rgba(0, 0, 0, .5); display: grid; place-items: center; } .tab i { width: 0; height: 0; border: 8px solid transparent; border-top: 0; border-bottom: 9px solid #555; } .tab.up i { transform: rotate(180deg); }
  .shade { position: absolute; inset: 0; z-index: 20; display: flex; flex-direction: column; background: #fff; color: #111; animation: drop .18s ease-out; } @keyframes drop { from { transform: translateY(-100%); } }
  .sh-d { padding: 7px 10px; background: #e3e3e3; } .sh-h { display: flex; align-items: center; justify-content: space-between; min-height: 30px; padding: 0 10px; background: #5a5a5a; color: #fff; font-weight: 700; } .sh-h button { min-height: 24px; padding: 0 10px; border-radius: 4px; background: linear-gradient(#fff, #c4c4c4); color: #111; font-weight: 400; }
  .sh-r { display: flex; align-items: center; gap: 10px; min-height: 60px; padding: 4px 10px; border-bottom: 1px solid #ddd; background: transparent; color: inherit; text-align: left; } .sh-r span { flex: 1; min-width: 0; display: grid; } .sh-r small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 13px; color: #555; } .sh-r em { font-style: normal; font-size: 12px; color: #555; } .sh-r:active { background: #ffb640; } .shade p { margin: 14px 12px; color: #666; }
  .sh-c { margin-top: auto; height: 26px; background: linear-gradient(#f3f3f3, #b9b9b9); display: grid; place-items: center; } .sh-c i { width: 46px; height: 6px; border-radius: 4px; background: #777; }
  .dark { position: absolute; inset: 0; z-index: 60; background: #020203; opacity: 0; pointer-events: none; transition: opacity .25s; } .dark.off { opacity: 1; }
</style>
