<!--
  A 2007 slider phone with a 240x320 screen: the upper half carries the screen, two soft keys, the pad,
  the menu key and the C key; the keypad slides out below (open here, the handle closes it). Keys:
  SoftLeft SoftRight Arrow* Enter Call EndCall ContextMenu (menu key) Backspace (C) 0-9 * #,
  HoldEnter (press and hold the centre of the pad).
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";
  import Device from "../parts/Device.svelte";
  import Stage from "../skins/oldphones/kit/Stage.svelte";
  import PhoneHome from "../skins/oldphones/kit/PhoneHome.svelte";
  import { Handset } from "../skins/oldphones/kit/handset.svelte";
  import { PhoneApps, Clock } from "../skins/oldphones/kit/apps.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, children }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const hs = new Handset(sim);
  // svelte-ignore state_referenced_locally
  const apps = new PhoneApps(sim, hs);
  // svelte-ignore state_referenced_locally
  const clock = new Clock(b.sim.year);
  $effect(() => hs.attach());
  // The menu key shows the application menu; pressed again it goes back to the open application.
  hs.onDeviceKey = (k) => {
    if (k !== "ContextMenu") return false;
    if (hs.home) return false;
    hs.toHome();
    return true;
  };
  let open = $state(true);
  const PAD: [string, string][] = [["1", "oo"], ["2", "abc"], ["3", "def"], ["4", "ghi"], ["5", "jkl"], ["6", "mno"], ["7", "pqrs"], ["8", "tuv"], ["9", "wxyz"], ["*", "+"], ["0", "⎵"], ["#", "⇧"]];
  const hints = $derived([
    { k: ["↑", "↓", "←", "→"], what: t("джойстик, двигает указатель", "pad, moves the pointer"), press: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    { k: ["Enter"], what: t("центр джойстика", "centre of the pad"), press: ["Enter"] },
    { k: ["F1", "F2"], what: t("софт-клавиши, также [ и ]", "soft keys, also [ and ]"), press: ["SoftLeft", "SoftRight"] },
    { k: ["0-9", "*", "#"], what: t("быстрые клавиши браузера", "browser shortcuts"), press: [..."0123456789*#"] },
    { k: ["F10"], what: t("клавиша меню", "menu key"), press: ["ContextMenu"] },
    { k: ["⌫"], what: t("клавиша C", "C key"), press: ["Backspace"] },
  ]);
</script>

<Stage {hs} {hints} tint="#8c8078">
  <Device size={b.sim.device ?? [240, 320]} pad={[52, 34, open ? 330 : 160, 34]} max={1.5} radius={2}>
    {#snippet body()}
      {#if open}
        <div class="lower" aria-hidden="true"></div>
        <div class="keys">{#each PAD as [k, s] (k)}<button class="num" {...hs.key(k)}><b>{k}</b><small>{s}</small></button>{/each}</div>
      {/if}
      <div class="upper" aria-hidden="true"><div class="glass"></div><div class="ear"></div><div class="cam"></div></div>
      <div class="nav">
        <button class="soft l" {...hs.key("SoftLeft", t("Левая софт-клавиша", "Left soft key"))}><i></i></button>
        <button class="soft r" {...hs.key("SoftRight", t("Правая софт-клавиша", "Right soft key"))}><i></i></button>
        <button class="call g" {...hs.key("Call", t("Вызов", "Call key"))}><svg viewBox="0 0 24 24"><path d="M3 10c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
        <button class="call e" {...hs.key("EndCall", t("Отбой", "End key"))}><svg viewBox="0 0 24 24"><path d="M3 14c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
        <button class="sm m" {...hs.key("ContextMenu", t("Меню", "Menu key"))}><Icon name="squares-four" size="21px" /></button>
        <button class="sm c" {...hs.key("Backspace", t("Клавиша C", "C key"))}>C</button>
        <div class="pad">
          <button class="d up" {...hs.key("ArrowUp", t("Вверх", "Up"))}></button><button class="d dn" {...hs.key("ArrowDown", t("Вниз", "Down"))}></button><button class="d lf" {...hs.key("ArrowLeft", t("Влево", "Left"))}></button><button class="d rt" {...hs.key("ArrowRight", t("Вправо", "Right"))}></button>
          <button class="ok" {...hs.key("Enter", t("ОК", "OK"))}></button>
        </div>
      </div>
      <button type="button" tabindex="-1" class="handle" aria-label={open ? t("Закрыть слайдер", "Close the slider") : t("Открыть слайдер", "Open the slider")} onclick={() => { open = !open; sim.sound("click-retro"); }}><i></i></button>
    {/snippet}
    <div class="lcd">
      <div class="app" inert={hs.home}>{@render children()}</div>
      {#if hs.home}
        <PhoneHome {sim} {b} {hs} {apps} center={t("Меню", "Menu")}>
          {#snippet status()}<div class="st"><span class="sig"><i></i><i></i><i></i><i></i><i></i></span><b>3G</b><span class="sp"></span><span class="sig r"><i></i><i></i><i></i><i></i><i></i></span></div>{/snippet}
          {#snippet idle()}
            <div class="idle"><b>{clock.hm}</b><small>{clock.date(sim.lang, { weekday: "short", day: "2-digit", month: "2-digit", year: "numeric" })}</small><span>{t("Льдина", "The Floe")}</span></div>
            <div class="short">
              <button type="button" tabindex="-1" aria-label={t("Браузер", "Web")} onclick={() => hs.toApp()}><Icon name="globe" size="22px" /></button><button type="button" tabindex="-1" aria-label={t("Сообщения", "Messages")} onclick={() => apps.open("messages")}><Icon name="envelope-simple" size="22px" />{#if apps.unread}<em>{apps.unread}</em>{/if}</button><button type="button" tabindex="-1" aria-label={t("Контакты", "Contacts")} onclick={() => apps.open("contacts")}><Icon name="users" size="22px" /></button><button type="button" tabindex="-1" aria-label={t("Календарь", "Calendar")} onclick={() => apps.open("calendar")}><Icon name="calendar-blank" size="22px" /></button>
            </div>
            <p class="today">{t("Непрочитанных сообщений", "Unread messages")}: {apps.unread}</p>
          {/snippet}
        </PhoneHome>
      {/if}
      <div class="dark" class:off={!hs.lit}></div>
    </div>
  </Device>
</Stage>

<style>
  button { font: inherit; cursor: pointer; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .upper { position: absolute; left: 0; right: 0; top: 0; height: 520px; border-radius: 32px 32px 26px 26px; background: linear-gradient(90deg, #4a3f38, #b9aa9e 3%, #7f7168 9%, #9b8c81 50%, #7a6c63 91%, #c5b7ab 97%, #463b35); box-shadow: 0 22px 34px -8px rgba(0, 0, 0, .62), 0 3px 6px rgba(0, 0, 0, .4), inset 0 2px 1px rgba(255, 255, 255, .7), inset 0 -3px 5px rgba(0, 0, 0, .4); }
  .glass { position: absolute; left: 8px; right: 8px; top: 8px; height: 372px; border-radius: 25px 25px 8px 8px; background: linear-gradient(112deg, rgba(255, 255, 255, .22), rgba(255, 255, 255, .04) 32%, transparent 33%), #0a0909; box-shadow: inset 0 0 0 1px #000, 0 1px 0 rgba(255, 255, 255, .3); }
  .ear { position: absolute; left: 50%; top: 25px; width: 70px; height: 7px; margin-left: -35px; border-radius: 5px; background: repeating-linear-gradient(90deg, #000 0 2px, #6b625c 2px 3px); box-shadow: inset 0 1px 2px #000; }
  .cam { position: absolute; right: 62px; top: 22px; width: 12px; height: 12px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #6d8fb8, #0b0e14 55%); box-shadow: 0 0 0 2px #2a2623; }
  .lower { position: absolute; left: 4px; right: 4px; top: 470px; bottom: 0; border-radius: 12px 12px 40px 40px; background: linear-gradient(90deg, #15110f, #5d524b 3%, #2b2522 9%, #39322e 50%, #2a2421 91%, #64584f 97%, #15110f); box-shadow: 0 40px 56px -22px rgba(0, 0, 0, .62), inset 0 -3px 4px rgba(0, 0, 0, .5); }
  .nav { position: absolute; left: 16px; right: 16px; top: 390px; height: 112px; }
  .soft, .call, .sm { position: absolute; display: grid; place-items: center; color: #2b2421; background: linear-gradient(180deg, #d9cdc2, #a39488 55%, #8f8075); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .8), 0 1px 2px rgba(0, 0, 0, .6); }
  .soft { top: 0; width: 84px; height: 35px; } .soft.l { left: 0; border-radius: 14px 6px 6px 6px; } .soft.r { right: 0; border-radius: 6px 14px 6px 6px; } .soft i { width: 24px; height: 3px; border-radius: 2px; background: currentColor; }
  .call { bottom: 0; width: 84px; height: 33px; } .call svg { width: 26px; height: 26px; fill: currentColor; } .call.g { left: 0; color: #0c7a35; border-radius: 6px 6px 6px 16px; } .call.e { right: 0; color: #c01717; border-radius: 6px 6px 16px 6px; }
  .sm { top: 38px; width: 84px; height: 38px; border-radius: 6px; font: 700 19px/1 "OP Open", system-ui, sans-serif; } .sm.m { left: 0; } .sm.c { right: 0; }
  .pad { position: absolute; left: 90px; right: 90px; top: 0; bottom: 0; border-radius: 22px; background: linear-gradient(160deg, #efe6dd, #a7998d 45%, #cdbfb3); box-shadow: 0 2px 4px rgba(0, 0, 0, .7), inset 0 1px 1px #fff, inset 0 -2px 3px rgba(0, 0, 0, .35); }
  .d { position: absolute; background: transparent; } .d::after { content: ""; position: absolute; left: 50%; top: 50%; width: 12px; height: 2px; margin: -1px -6px; border-radius: 2px; background: #4c4139; box-shadow: 0 1px 0 #fff; } .lf::after, .rt::after { transform: rotate(90deg); }
  .up { left: 20px; right: 20px; top: 0; height: 32px; } .dn { left: 20px; right: 20px; bottom: 0; height: 32px; } .lf { left: 0; width: 31px; top: 0; bottom: 0; } .rt { right: 0; width: 31px; top: 0; bottom: 0; }
  .ok { position: absolute; left: 30px; right: 30px; top: 30px; bottom: 30px; border-radius: 12px; background: radial-gradient(80% 80% at 35% 20%, #fffaf5, #baaca0 80%); box-shadow: 0 0 0 2px rgba(0, 0, 0, .5), 0 2px 3px rgba(0, 0, 0, .5), inset 0 1px 1px #fff; }
  .handle { position: absolute; left: 50%; top: 504px; width: 110px; height: 22px; margin-left: -55px; background: transparent; } .handle i { display: block; width: 66px; height: 5px; margin: 4px auto; border-radius: 4px; background: rgba(40, 32, 27, .7); box-shadow: 0 1px 0 rgba(255, 255, 255, .55); }
  .keys { position: absolute; left: 16px; right: 16px; top: 532px; height: 152px; display: grid; grid-template: repeat(4, 1fr) / repeat(3, 1fr); gap: 3px 4px; animation: out .22s ease-out; } @keyframes out { from { transform: translateY(-70px); } }
  .num { display: flex; align-items: center; justify-content: center; gap: 8px; color: #f6efe8; background: linear-gradient(180deg, #564b44, #332c28); border-radius: 5px; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .25), 0 1px 2px #000; } .num:nth-child(10) { border-radius: 5px 5px 5px 26px; } .num:nth-child(12) { border-radius: 5px 5px 26px 5px; }
  .num b { font: 500 20px/1 "OP Open", system-ui, sans-serif; min-width: 14px; text-align: right; } .num small { font: 600 10px/1 "OP Open", system-ui, sans-serif; opacity: .75; min-width: 26px; text-align: left; }
  [data-down] { filter: brightness(1.25); transform: translateY(1px); } .num[data-down] { filter: brightness(1.6); } .pad [data-down] { filter: none; transform: none; background: radial-gradient(closest-side, rgba(60, 30, 10, .3), transparent); } .pad .ok[data-down] { background: #9d8f83; }

  .lcd { position: absolute; inset: 0; background: #000; --h-font: 12px/1.25 "OP Open", "Open Sans", sans-serif; --a-font: 13px/1.3 "OP Open", "Open Sans", sans-serif; --a-h: linear-gradient(#4c86c4, #1f4f86); --a-sel: linear-gradient(#8dbdf0, #3f84cf); --a-s: linear-gradient(#2d5a8c, #163150); --a-s-h: 22px; --h-s: linear-gradient(rgba(20, 50, 85, .75), rgba(10, 25, 45, .9)); --h-s-h: 22px; --h-i: 42px; }
  .app { position: absolute; inset: 0; } .dark { position: absolute; inset: 0; z-index: 60; background: #020203; opacity: 0; pointer-events: none; transition: opacity .25s; } .dark.off { opacity: .95; }
  .st { display: flex; align-items: center; gap: 6px; height: 20px; padding: 0 6px; background: linear-gradient(rgba(0, 0, 0, .5), transparent); } .st b { font-size: 10px; } .sp { flex: 1; } .sig { display: flex; gap: 2px; align-items: flex-end; } .sig i { width: 4px; background: #fff; height: 4px; } .sig i:nth-child(2) { height: 6px; } .sig i:nth-child(3) { height: 8px; } .sig i:nth-child(4) { height: 10px; } .sig i:nth-child(5) { height: 12px; } .sig.r i { background: #a8e06a; height: 12px; } .sig.r i:last-child { opacity: .35; }
  .idle { display: grid; gap: 1px; padding: 8px 10px; text-shadow: 0 1px 3px rgba(0, 0, 0, .7); } .idle b { font: 600 34px/1 "OP Open", sans-serif; } .idle small { font-size: 12px; } .idle span { font-size: 13px; margin-top: 4px; }
  .short { display: flex; justify-content: space-between; gap: 4px; margin: auto 6px 4px; padding: 5px; border-radius: 6px; background: rgba(0, 0, 0, .42); } .short button { position: relative; flex: 1; height: 38px; color: #fff; display: grid; place-items: center; border-radius: 5px; background: linear-gradient(rgba(255, 255, 255, .28), rgba(255, 255, 255, .06)); } .short em { position: absolute; right: 6px; top: 2px; min-width: 14px; height: 14px; border-radius: 7px; background: #e02b2b; font: 700 10px/14px sans-serif; } .today { margin: 0 8px 10px; text-shadow: 0 1px 2px #000; }
</style>
