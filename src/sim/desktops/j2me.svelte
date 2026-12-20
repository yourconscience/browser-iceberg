<!--
  A 2008 candybar phone, 240x320, for Java applications: aluminium frame, black glass front, two
  soft keys, a five-way pad, call keys and a flat keypad. Keys (see oldphones/kit/handset.svelte.ts):
  SoftLeft SoftRight Arrow* Enter Call EndCall 0-9 * #. The red key leaves the application for the
  idle screen with a menu; the applications of this phone are there.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import Device from "../parts/Device.svelte";
  import Stage from "../skins/oldphones/kit/Stage.svelte";
  import Turn from "../skins/oldphones/kit/Turn.svelte";
  import PhoneHome from "../skins/oldphones/kit/PhoneHome.svelte";
  import { Handset } from "../skins/oldphones/kit/handset.svelte";
  import { PhoneApps, Clock } from "../skins/oldphones/kit/apps.svelte";

  interface Props { sim: Sim; b: Browser; compact: boolean; w: number; h: number; children: Snippet }
  let { sim, b, children }: Props = $props();
  // svelte-ignore state_referenced_locally
  const hs = new Handset(sim);
  // svelte-ignore state_referenced_locally
  const apps = new PhoneApps(sim, hs);
  // svelte-ignore state_referenced_locally
  const clock = new Clock(b.sim.year);
  $effect(() => hs.attach());
  let side = $state(false);

  const size = $derived(b.sim.device ?? ([240, 320] as [number, number]));
  const t = (ru: string, en: string) => sim.t(ru, en);
  const PAD: [string, string][] = [["1", "oo"], ["2", "abc"], ["3", "def"], ["4", "ghi"], ["5", "jkl"], ["6", "mno"], ["7", "pqrs"], ["8", "tuv"], ["9", "wxyz"], ["*", "+"], ["0", "⎵"], ["#", "⇧"]];
  const hints = $derived([
    { k: ["↑", "↓", "←", "→"], what: t("джойстик", "five-way pad"), press: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    { k: ["Enter"], what: t("центр джойстика", "centre of the pad"), press: ["Enter"] },
    { k: ["F1", "F2"], what: t("софт-клавиши, также [ и ]", "soft keys, also [ and ]"), press: ["SoftLeft", "SoftRight"] },
    { k: ["0-9", "*", "#"], what: t("клавиатура телефона", "the keypad"), press: [..."0123456789*#"] },
    { k: ["F4"], what: t("красная клавиша", "the red key"), press: ["EndCall"] },
  ]);
</script>

<Stage {hs} {hints} tint="#8a97a8" quiet={side}>
  <Turn bind:side>
  <Device {size} pad={[62, 26, 330, 26]} max={1.5} radius={2}>
    {#snippet body()}
      <div class="ph" aria-hidden="true"><div class="edge"></div><div class="front"><div class="glass"></div></div><div class="ear"></div><div class="sensor"></div></div>
      <div class="nav">
        <button class="soft l" {...hs.key("SoftLeft", t("Левая софт-клавиша", "Left soft key"))}><i></i></button>
        <button class="soft r" {...hs.key("SoftRight", t("Правая софт-клавиша", "Right soft key"))}><i></i></button>
        <button class="call g" {...hs.key("Call", t("Вызов", "Call key"))}><svg viewBox="0 0 24 24"><path d="M3 10c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
        <button class="call e" {...hs.key("EndCall", t("Отбой", "End key"))}><svg viewBox="0 0 24 24"><path d="M3 14c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
        <div class="pad">
          <button class="d up" {...hs.key("ArrowUp", t("Вверх", "Up"))}></button>
          <button class="d dn" {...hs.key("ArrowDown", t("Вниз", "Down"))}></button>
          <button class="d lf" {...hs.key("ArrowLeft", t("Влево", "Left"))}></button>
          <button class="d rt" {...hs.key("ArrowRight", t("Вправо", "Right"))}></button>
          <button class="ok" {...hs.key("Enter", t("ОК", "OK"))}></button>
        </div>
      </div>
      <div class="keys">
        {#each PAD as [k, s] (k)}<button class="num" {...hs.key(k)}><b>{k}</b><small>{s}</small></button>{/each}
      </div>
    {/snippet}
    <div class="lcd" class:off={!hs.lit}>
      <div class="app" inert={hs.home}>{@render children()}</div>
      {#if hs.home}
        <PhoneHome {sim} {b} {hs} {apps}>
          {#snippet status()}
            <div class="st"><span class="sig"><i></i><i></i><i></i><i></i></span><span class="op-n">3G</span><b>{clock.hm}</b><span class="bat"><i></i></span></div>
          {/snippet}
          {#snippet idle()}
            <div class="idle"><span>{t("Льдина", "The Floe")}</span><b>{clock.hm}</b><small>{clock.date(sim.lang, { weekday: "short", day: "numeric", month: "long" })}</small></div>
          {/snippet}
        </PhoneHome>
      {/if}
      <div class="dark"></div>
    </div>
  </Device>
  </Turn>
</Stage>

<style>
  .ph { position: absolute; inset: 0; }
  .edge { position: absolute; inset: 0; border-radius: 40px 40px 46px 46px; background:
      linear-gradient(90deg, #6d737b, #e9edf1 4%, #b9c0c8 9%, #d9dee3 50%, #b4bbc3 91%, #eef1f4 96%, #666c74);
      box-shadow: 0 44px 60px -22px rgba(0, 0, 0, .55), 0 12px 22px -8px rgba(0, 0, 0, .35), inset 0 2px 1px #fff, inset 0 -3px 4px rgba(0, 0, 0, .35); }
  .front { position: absolute; inset: 5px 6px 6px; border-radius: 35px 35px 41px 41px; overflow: hidden; background: linear-gradient(180deg, #17191d, #0b0c0e 55%, #1b1e22 57%, #24282d); box-shadow: inset 0 0 0 1px #000, inset 0 1px 2px rgba(255, 255, 255, .5); }
  .glass { position: absolute; left: 0; right: 0; top: 0; height: 392px; border-radius: 0 0 18px 18px; background: linear-gradient(112deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, .05) 34%, transparent 35%), #050607; box-shadow: 0 1px 0 rgba(255, 255, 255, .22); }
  .ear { position: absolute; left: 50%; top: 26px; width: 62px; height: 6px; margin-left: -31px; border-radius: 4px; background: repeating-linear-gradient(90deg, #07080a 0 2px, #4a4f57 2px 3px); box-shadow: inset 0 1px 2px #000, 0 1px 0 rgba(255, 255, 255, .2); }
  .sensor { position: absolute; right: 78px; top: 25px; width: 8px; height: 8px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #4f74a8, #0a0f18 60%); }
  button { font: inherit; cursor: pointer; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }

  .nav { position: absolute; left: 14px; right: 14px; top: 404px; height: 104px; }
  .soft, .call { position: absolute; width: 78px; height: 47px; color: #cfd6de; background: linear-gradient(180deg, #343940, #1d2024); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .28), 0 1px 2px #000; display: grid; place-items: center; }
  .soft { top: 0; } .call { bottom: 4px; }
  .soft.l { left: 0; border-radius: 12px 4px 4px 4px; } .soft.r { right: 0; border-radius: 4px 12px 4px 4px; }
  .call.g { left: 0; border-radius: 4px 4px 4px 12px; color: #43d17a; } .call.e { right: 0; border-radius: 4px 4px 12px 4px; color: #ff4d4d; }
  .soft i { width: 22px; height: 3px; border-radius: 2px; background: currentColor; opacity: .85; }
  .call svg { width: 28px; height: 28px; fill: currentColor; }
  .pad { position: absolute; left: 84px; right: 84px; top: 0; height: 100px; border-radius: 22px; background: linear-gradient(160deg, #e7ebef, #9aa2ab 45%, #c8ced5); box-shadow: 0 2px 4px #000, inset 0 1px 1px #fff, inset 0 -2px 3px rgba(0, 0, 0, .35); }
  .d { position: absolute; background: transparent; }
  .d::after { content: ""; position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #4a5159; box-shadow: 0 1px 0 #fff; }
  .up { left: 22px; right: 22px; top: 0; height: 30px; } .dn { left: 22px; right: 22px; bottom: 0; height: 30px; }
  .lf { left: 0; width: 30px; top: 0; bottom: 0; } .rt { right: 0; width: 30px; top: 0; bottom: 0; }
  .ok { position: absolute; left: 29px; right: 29px; top: 27px; bottom: 27px; border-radius: 13px; background: radial-gradient(80% 80% at 35% 20%, #f7f9fb, #b1b8c0 80%); box-shadow: 0 0 0 2px rgba(0, 0, 0, .55), 0 2px 3px rgba(0, 0, 0, .5), inset 0 1px 1px #fff; }

  .keys { position: absolute; left: 14px; right: 14px; top: 516px; height: 178px; display: grid; grid-template: repeat(4, 1fr) / repeat(3, 1fr); gap: 4px 5px; }
  .num { display: flex; align-items: center; justify-content: center; gap: 7px; color: #f3f6f9; border-radius: 7px; background: linear-gradient(180deg, #3d434b, #262a30 60%, #1c1f24); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .26), 0 1px 2px #000; }
  .num:nth-child(10) { border-radius: 7px 7px 7px 26px; } .num:nth-child(12) { border-radius: 7px 7px 26px 7px; }
  .num b { font: 500 21px/1 "OP Open", system-ui, sans-serif; min-width: 15px; text-align: right; }
  .num small { font: 600 10px/1 "OP Open", system-ui, sans-serif; opacity: .72; min-width: 26px; text-align: left; letter-spacing: .02em; }
  [data-down] { filter: brightness(1.5); transform: translateY(1px); }
  .pad [data-down] { filter: none; transform: none; background: radial-gradient(closest-side, rgba(10, 30, 60, .35), transparent); }
  .pad .ok[data-down] { background: #8f98a2; }

  .lcd { position: absolute; inset: 0; background: #000; }
  .app { position: absolute; inset: 0; }
  .dark { position: absolute; inset: 0; z-index: 60; background: #050607; opacity: 0; pointer-events: none; transition: opacity .25s; }
  .off .dark { opacity: .93; }
  .lcd { --h-font: 12px/1.2 "OP Ark12", Tahoma, sans-serif; --a-font: 12px/1.25 "OP Ark12", Tahoma, sans-serif; --h-i: 42px; --a-h: linear-gradient(#37699f, #1b3f6b); --a-s: #101a27; --a-s-h: 22px; --h-s-h: 22px; }
  .st { display: flex; align-items: center; gap: 5px; height: 18px; padding: 0 6px; background: rgba(0, 0, 0, .35); } .st b { margin-left: auto; font-weight: 400; }
  .sig { display: flex; align-items: flex-end; gap: 1px; height: 10px; } .sig i { width: 2px; background: #fff; height: 4px; } .sig i:nth-child(2) { height: 6px; } .sig i:nth-child(3) { height: 8px; } .sig i:nth-child(4) { height: 10px; }
  .bat { width: 15px; height: 8px; border: 1px solid #fff; padding: 1px; } .bat i { display: block; width: 80%; height: 100%; background: #8ee35b; }
  .idle { display: grid; justify-items: center; gap: 4px; padding-top: 34px; text-shadow: 0 1px 3px rgba(0, 0, 0, .6); }
  .idle b { font: 400 48px/1 "OP Ark12", sans-serif; } .idle small, .idle span { font-size: 12px; }
</style>
