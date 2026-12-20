<!--
  A 2004 colour flip phone, open: the lid with a 240x320 screen and a small outside display on the
  edge, the hinge, and the lower half with two soft keys, a ring pad, web, mail and clear keys, call
  keys and the keypad. Keys: SoftLeft SoftRight Arrow* Enter Home (web key) Backspace (clear) Call
  EndCall 0-9 * #. The handle on the hinge closes and opens the phone.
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
  let shut = $state(false);
  // The web key opens the browser from anywhere; inside the browser it goes to the home page.
  hs.onDeviceKey = (k) => {
    if (shut) { if (k !== "Escape") { shut = false; return true; } return false; }
    if (k === "Home" && hs.home) { apps.close(); hs.toApp(); return true; }
    if (k === "Mail") { hs.toHome(); apps.open("messages"); return true; }
    return false;
  };
  const PAD: [string, string][] = [["1", "@."], ["2", "abc"], ["3", "def"], ["4", "ghi"], ["5", "jkl"], ["6", "mno"], ["7", "pqrs"], ["8", "tuv"], ["9", "wxyz"], ["*", "+"], ["0", "⎵"], ["#", "⇧"]];
  const hints = $derived([
    { k: ["↑", "↓", "←", "→"], what: t("кольцо", "ring pad"), press: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    { k: ["Enter"], what: t("центр кольца", "centre of the ring"), press: ["Enter"] },
    { k: ["F1", "F2"], what: t("софт-клавиши, также [ и ]", "soft keys, also [ and ]"), press: ["SoftLeft", "SoftRight"] },
    { k: ["0-9", "*", "#"], what: t("клавиатура телефона", "the keypad"), press: [..."0123456789*#"] },
    { k: ["⌫"], what: t("клавиша «Сброс»", "clear key"), press: ["Backspace"] },
  ]);
</script>

<Stage {hs} {hints} tint="#8794ad">
  {#if shut}
    <Device size={[292, 396]} max={1.5}>
      <div class="closed">
        <div class="lidb"><span class="lens"></span><button type="button" class="out" aria-label={t("Открыть телефон", "Open the phone")} onclick={() => { shut = false; sim.sound("click-retro"); }}><b>{clock.hm}</b><small>{clock.date(sim.lang, { weekday: "short", day: "numeric", month: "short" })}</small>{#if apps.unread}<em><Icon name="envelope-simple" size="13px" /> {apps.unread}</em>{/if}</button><span class="line"></span><p>{t("Нажмите на экран, чтобы открыть", "Press the display to open")}</p></div>
      </div>
    </Device>
  {:else}
    <Device size={b.sim.device ?? [240, 320]} pad={[42, 28, 350, 28]} max={1.5} radius={2}>
      {#snippet body()}
        <div class="lid" aria-hidden="true"><div class="glass"></div><div class="ear"></div></div>
        <div class="base" aria-hidden="true"><div class="deck"></div></div>
        <div class="hinge" aria-hidden="true"><i></i><i></i><i></i></div>
        <button type="button" tabindex="-1" class="flip" aria-label={t("Закрыть телефон", "Close the phone")} title={t("Закрыть телефон", "Close the phone")} onclick={() => { shut = true; sim.sound("click-retro"); }}><Icon name="caret-down" size="14px" /></button>
        <div class="nav">
          <button class="sf l" {...hs.key("SoftLeft", t("Левая софт-клавиша", "Left soft key"))}><i></i></button><button class="sf r" {...hs.key("SoftRight", t("Правая софт-клавиша", "Right soft key"))}><i></i></button>
          <button class="ex l" {...hs.key("Mail", t("Почта", "Mail key"))}><Icon name="envelope-simple" size="17px" /></button><button class="ex r" {...hs.key("Home", t("Интернет", "Web key"))}><Icon name="globe-simple" size="17px" /></button>
          <button class="cl g" {...hs.key("Call", t("Вызов", "Call key"))}><svg viewBox="0 0 24 24"><path d="M3 10c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
          <button class="cl c" {...hs.key("Backspace", t("Сброс", "Clear key"))}>CLR</button>
          <button class="cl e" {...hs.key("EndCall", t("Отбой", "End key"))}><svg viewBox="0 0 24 24"><path d="M3 14c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
          <div class="ring"><button class="d up" {...hs.key("ArrowUp", t("Вверх", "Up"))}></button><button class="d dn" {...hs.key("ArrowDown", t("Вниз", "Down"))}></button><button class="d lf" {...hs.key("ArrowLeft", t("Влево", "Left"))}></button><button class="d rt" {...hs.key("ArrowRight", t("Вправо", "Right"))}></button><button class="ok" {...hs.key("Enter", t("ОК", "OK"))}></button></div>
        </div>
        <div class="keys">{#each PAD as [k, s] (k)}<button class="num" {...hs.key(k)}><b>{k}</b><small>{s}</small></button>{/each}</div>
      {/snippet}
      <div class="lcd">
        <div class="app" inert={hs.home}>{@render children()}</div>
        {#if hs.home}
          <PhoneHome {sim} {b} {hs} {apps}>
            {#snippet status()}<div class="st"><span class="sig"><i></i><i></i><i></i></span><span class="sp"></span>{#if apps.unread}<Icon name="envelope-simple" size="13px" />{/if}<span class="bat"><i></i><i></i><i></i></span></div>{/snippet}
            {#snippet idle()}<div class="idle"><small>{clock.date(sim.lang, { year: "numeric", month: "2-digit", day: "2-digit" })} ({clock.date(sim.lang, { weekday: "short" })})</small><b>{clock.hm}</b></div>{/snippet}
          </PhoneHome>
        {/if}
        <div class="dark" class:off={!hs.lit}></div>
      </div>
    </Device>
  {/if}
</Stage>

<style>
  button { font: inherit; cursor: pointer; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .lid { position: absolute; left: 0; right: 0; top: 0; height: 380px; border-radius: 38px 38px 12px 12px / 30px 30px 12px 12px; background: linear-gradient(90deg, #7f8aa0, #f4f7fb 3%, #c5cedd 8%, #e6ebf3 50%, #c1cada 92%, #f7f9fc 97%, #78839a); box-shadow: 0 10px 20px -8px rgba(0, 0, 0, .35), inset 0 2px 1px #fff, inset 0 -2px 4px rgba(0, 0, 0, .25); }
  .glass { position: absolute; left: 13px; right: 13px; top: 14px; bottom: 10px; border-radius: 27px 27px 7px 7px / 22px 22px 7px 7px; background: linear-gradient(112deg, rgba(255, 255, 255, .25), rgba(255, 255, 255, .04) 32%, transparent 33%), #10131a; box-shadow: inset 0 1px 4px #000, 0 1px 0 #fff; }
  .ear { position: absolute; left: 50%; top: 24px; width: 46px; height: 6px; margin-left: -23px; border-radius: 4px; background: repeating-linear-gradient(90deg, #000 0 2px, #6a748a 2px 3px); box-shadow: inset 0 1px 1px #000; }
  .base { position: absolute; left: 0; right: 0; top: 384px; bottom: 0; border-radius: 12px 12px 46px 46px / 12px 12px 36px 36px; background: linear-gradient(90deg, #7f8aa0, #f4f7fb 3%, #c5cedd 8%, #dfe5ee 50%, #bdc7d7 92%, #f7f9fc 97%, #78839a); box-shadow: 0 44px 60px -22px rgba(0, 0, 0, .5), 0 12px 22px -8px rgba(0, 0, 0, .3), inset 0 2px 1px #fff, inset 0 -4px 6px rgba(0, 0, 0, .28); }
  .deck { position: absolute; left: 11px; right: 11px; top: 12px; bottom: 12px; border-radius: 10px 10px 38px 38px / 10px 10px 30px 30px; background: linear-gradient(#e9eef6, #c9d2e0); box-shadow: inset 0 1px 3px rgba(0, 0, 0, .35), 0 1px 0 #fff; }
  .hinge { position: absolute; left: 10px; right: 10px; top: 370px; height: 22px; display: grid; grid-template-columns: 54px 1fr 54px; gap: 3px; } .hinge i { border-radius: 7px; background: linear-gradient(#6f7b92, #f1f4f9 35%, #a7b2c6 65%, #5f6a80); box-shadow: 0 2px 4px rgba(0, 0, 0, .35); }
  .flip { position: absolute; left: 50%; top: 368px; width: 70px; height: 26px; margin-left: -35px; display: grid; place-items: center; background: transparent; color: #3a4458; }
  .nav { position: absolute; left: 20px; right: 20px; top: 402px; height: 136px; color: #27324a; }
  .sf, .ex, .cl { position: absolute; display: grid; place-items: center; background: linear-gradient(180deg, #fff, #d5dce8 55%, #b4bfd1); box-shadow: inset 0 1px 0 #fff, 0 1px 2px rgba(20, 30, 60, .6); }
  .sf { top: 0; width: 70px; height: 34px; } .sf i { width: 22px; height: 3px; border-radius: 2px; background: #2c5fb8; } .sf.l { left: 0; border-radius: 12px 6px 16px 6px; } .sf.r { right: 0; border-radius: 6px 12px 6px 16px; }
  .ex { top: 39px; width: 60px; height: 32px; border-radius: 8px; } .ex.l { left: 0; color: #2a7d46; } .ex.r { right: 0; color: #2c5fb8; }
  .cl { bottom: 0; width: 78px; height: 32px; font: 700 12px/1 "OP Arimo", Arial, sans-serif; } .cl svg { width: 25px; height: 25px; fill: currentColor; } .cl.g { left: 0; color: #128a3c; border-radius: 16px 6px 6px 16px; } .cl.e { right: 0; color: #cf1f1f; border-radius: 6px 16px 16px 6px; } .cl.c { left: 50%; margin-left: -39px; border-radius: 6px; }
  .ring { position: absolute; left: 50%; top: 0; width: 98px; height: 98px; margin-left: -49px; border-radius: 50%; overflow: hidden; background: conic-gradient(from 45deg, #9aa6bb, #fff, #9aa6bb, #f2f5fa, #9aa6bb); box-shadow: 0 1px 4px rgba(20, 30, 60, .7), inset 0 0 0 1px rgba(255, 255, 255, .7); } .d { position: absolute; background: transparent; } .d::after { content: ""; position: absolute; left: 50%; top: 50%; border: 4px solid transparent; border-bottom: 6px solid #3a4458; margin: -8px -4px; } .up { left: 26px; right: 26px; top: 0; height: 31px; } .dn { left: 26px; right: 26px; bottom: 0; height: 31px; } .dn::after { transform: rotate(180deg); margin: -2px -4px; } .lf { left: 0; top: 18px; bottom: 18px; width: 31px; } .lf::after { transform: rotate(-90deg); margin: -5px -6px; } .rt { right: 0; top: 18px; bottom: 18px; width: 31px; } .rt::after { transform: rotate(90deg); margin: -5px -3px; } .ok { position: absolute; inset: 31px; border-radius: 50%; background: radial-gradient(circle at 35% 25%, #fff, #b9c4d6 85%); box-shadow: 0 0 0 2px rgba(60, 75, 105, .5), 0 1px 3px rgba(0, 0, 0, .5); }
  .keys { position: absolute; left: 20px; right: 20px; top: 544px; height: 150px; display: grid; grid-template: repeat(4, 1fr) / repeat(3, 1fr); gap: 3px 4px; }
  .num { display: flex; align-items: center; justify-content: center; gap: 7px; color: #1f2a42; border-radius: 9px; background: linear-gradient(180deg, #fff, #dce3ee 55%, #bac5d7); box-shadow: inset 0 1px 0 #fff, 0 1px 2px rgba(20, 30, 60, .6); } .num b { font: 700 20px/1 "OP Arimo", Arial, sans-serif; min-width: 13px; text-align: right; } .num small { font: 600 10px/1 "OP Arimo", Arial, sans-serif; color: #2c5fb8; min-width: 26px; text-align: left; } .num:nth-child(10) { border-radius: 9px 9px 9px 24px; } .num:nth-child(12) { border-radius: 9px 9px 24px 9px; }
  [data-down] { filter: brightness(.86); transform: translateY(1px); } .ring [data-down] { filter: none; transform: none; background: radial-gradient(closest-side, rgba(30, 70, 160, .4), transparent); } .ring .ok[data-down] { background: #9fb0cb; }

  .lcd { position: absolute; inset: 0; background: #000; --h-font: 12px/1.2 "OP Ark12", Tahoma, sans-serif; --a-font: 12px/1.25 "OP Ark12", Tahoma, sans-serif; --a-h: linear-gradient(#5b86c9, #27508f); --a-s: linear-gradient(#dfe7f3, #a9b8d0); --a-s-ink: #10203c; --h-s: linear-gradient(#dfe7f3, #a9b8d0); --h-s-ink: #10203c; --a-s-h: 21px; --h-s-h: 21px; --h-menu: linear-gradient(#f5f8fc, #c8d5e8); --h-menu-ink: #14233f; --h-sel: #fff; --h-sel-b: #2c5fb8; --h-t: linear-gradient(#5b86c9, #27508f); --a-sel: #2c5fb8; --h-i: 40px; }
  .app { position: absolute; inset: 0; } .dark { position: absolute; inset: 0; z-index: 60; background: #030406; opacity: 0; pointer-events: none; transition: opacity .25s; } .dark.off { opacity: .94; }
  .st { display: flex; align-items: center; gap: 5px; height: 17px; padding: 0 5px; color: #fff; background: linear-gradient(rgba(10, 25, 60, .75), rgba(10, 25, 60, .35)); } .sp { flex: 1; } .sig, .bat { display: flex; align-items: flex-end; gap: 1px; } .sig i { width: 3px; background: #7fe0ff; height: 4px; } .sig i:nth-child(2) { height: 7px; } .sig i:nth-child(3) { height: 10px; } .bat { padding: 1px; border: 1px solid #fff; } .bat i { width: 4px; height: 6px; background: #8ee35b; }
  .idle { display: grid; justify-items: end; gap: 2px; padding: 8px 9px; text-shadow: 0 1px 2px rgba(0, 0, 0, .7); } .idle b { font: 400 36px/1 "OP Ark12", sans-serif; } .idle small { font-size: 12px; }
  .closed { position: absolute; inset: 0; } .lidb { position: absolute; inset: 0; border-radius: 40px 40px 46px 46px / 32px 32px 40px 40px; display: flex; flex-direction: column; align-items: center; background: radial-gradient(90% 50% at 35% 12%, #fff, transparent 70%), linear-gradient(90deg, #8792a8, #eef2f8 4%, #ccd5e3 50%, #f3f6fa 96%, #8490a6); box-shadow: 0 44px 60px -22px rgba(0, 0, 0, .5), inset 0 2px 1px #fff, inset 0 -5px 8px rgba(0, 0, 0, .25); } .lens { width: 30px; height: 30px; margin-top: 34px; border-radius: 50%; background: radial-gradient(circle at 38% 32%, #8fb2e0, #16233c 45%, #05070c); box-shadow: 0 0 0 4px #b8c3d5, 0 0 0 5px #7d89a0; }
  .out { display: grid; justify-items: center; align-content: center; gap: 4px; width: 150px; height: 112px; margin-top: 30px; border-radius: 12px; color: #bfe4ff; background: radial-gradient(circle at 50% 30%, #23498c, #0b1a38); box-shadow: 0 0 0 5px #14192a, 0 0 0 6px #fff, inset 0 2px 6px #000; } .out b { font: 400 36px/1 "OP Ark12", sans-serif; } .out small { font: 12px/1 "OP Ark12", sans-serif; } .out em { display: flex; align-items: center; gap: 4px; font: 12px/1 "OP Ark12", sans-serif; font-style: normal; } .line { width: 190px; height: 2px; margin-top: 44px; background: rgba(60, 75, 105, .35); box-shadow: 0 1px 0 #fff; } .lidb p { margin: 18px 20px; color: #47536b; font: 600 13px/1.3 "OP Open", system-ui, sans-serif; text-align: center; }
</style>
