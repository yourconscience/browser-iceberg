<!--
  A 2007 messaging phone: landscape 320x240 screen, trackball between the call, Menu, Escape and end
  keys, and a full QWERTY keyboard with Alt symbols. Keys: Call ContextMenu (Menu) GoBack (Escape)
  EndCall Enter Arrow* (roll the ball), letters, " ", "/" (Shift + Space), Backspace (Del),
  HoldGoBack (hold Escape). Letters typed outside a field are the browser's shortcuts.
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
  hs.qwerty = true;
  // svelte-ignore state_referenced_locally
  const apps = new PhoneApps(sim, hs);
  // svelte-ignore state_referenced_locally
  const clock = new Clock(b.sim.year);
  $effect(() => hs.attach());

  // svelte-ignore state_referenced_locally
  let wall = $state(sim.getState("wall", 3));
  let all = $state(false);
  let sel = $state(0);
  const tiles = $derived([
    ...[b, ...BROWSERS.filter((x) => x.sim.desk === b.sim.desk && x.id !== b.id)].map((x) => ({ l: x.id === b.id ? t("Браузер", "Browser") : nameOf(x, sim.lang), b: x, i: "", act: () => (x.id === b.id ? hs.toApp() : (location.hash = "#/run/" + x.id)) })),
    { l: `${t("Сообщения", "Messages")}${apps.unread ? ` (${apps.unread})` : ""}`, b: null, i: "envelope-simple", act: () => apps.open("messages") },
    { l: t("Контакты", "Address Book"), b: null, i: "users", act: () => apps.open("contacts") },
    { l: t("Календарь", "Calendar"), b: null, i: "calendar-blank", act: () => apps.open("calendar") },
    { l: t("Темы", "Themes"), b: null, i: "palette", act: () => { wall = (wall + 1) % WALLS.length; sim.setState("wall", wall); } },
    { l: t("О программе", "About"), b: null, i: "info", act: () => sim.info() },
    { l: t("Выключить", "Turn Power Off"), b: null, i: "power", act: () => sim.exit() },
  ]);
  const N = $derived(all ? tiles.length : Math.min(6, tiles.length));
  hs.onHomeKey = (k) => {
    if (apps.app) return apps.key(k);
    if (apps.dial || /^[0-9*#]$/.test(k)) { if (apps.dialKey(k)) return true; }
    if (k === "Call") { apps.open("contacts"); return true; }
    if (k === "ContextMenu") { all = !all; sel = 0; return true; }
    if (k === "GoBack" || k === "Backspace") { if (all) all = false; else hs.toApp(); return true; }
    if (k === "EndCall") return false;
    if (k === "ArrowRight") sel = (sel + 1) % N; else if (k === "ArrowLeft") sel = (sel + N - 1) % N;
    else if (k === "ArrowDown") { if (all) sel = Math.min(N - 1, sel + 4); else return false; } else if (k === "ArrowUp") { if (all) sel = Math.max(0, sel - 4); else all = true; }
    else if (k === "Enter" || k === " ") tiles[sel].act();
    else if (/^[bB]$/.test(k)) hs.toApp(); else if (/^[mM]$/.test(k)) apps.open("messages"); else if (/^[cC]$/.test(k)) apps.open("contacts"); else if (/^[lL]$/.test(k)) apps.open("calendar");
    else return false;
    return true;
  };

  let alt = $state(false);
  let shift = $state(false);
  const ROWS: [string, string][][] = [
    [["q", "#"], ["w", "1"], ["e", "2"], ["r", "3"], ["t", "("], ["y", ")"], ["u", "_"], ["i", "-"], ["o", "+"], ["p", "@"]],
    [["a", "*"], ["s", "4"], ["d", "5"], ["f", "6"], ["g", "/"], ["h", ":"], ["j", ";"], ["k", "'"], ["l", "\""], ["Backspace", ""]],
    [["Alt", ""], ["z", "7"], ["x", "8"], ["c", "9"], ["v", "?"], ["b", "!"], ["n", ","], ["m", "."], ["$", "$"], ["Enter", ""]],
  ];
  function typed(k: string, s: string) {
    let c = k;
    if (k.length === 1) c = alt ? s || k : shift ? k.toUpperCase() : k;
    if (k === " " && shift) c = "/";
    alt = shift = false;
    hs.flash(k);
    hs.press(c);
  }
  const keyAttrs = (k: string, s: string, label = k) => ({ ...hs.key(k, label), onclick: () => typed(k, s), onpointerdown: () => (hs.down[k] = true) });
  const hints = $derived([
    { k: ["↑", "↓", "←", "→"], what: t("трекбол", "trackball"), press: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    { k: ["Enter"], what: t("нажать трекбол", "click the trackball"), press: ["Enter"] },
    { k: ["F10"], what: t("клавиша меню", "Menu key"), press: ["ContextMenu"] },
    { k: ["⌫"], what: t("назад", "back"), press: ["Backspace"] },
    { k: ["T", "B", "G"], what: t("в начало, в конец, адрес", "top, bottom, go to"), press: ["t", "b", "g", "T", "B", "G"] },
  ]);
</script>

<Stage {hs} {hints} tint="#6f7c90">
  <Device size={b.sim.device ?? [320, 240]} pad={[62, 30, 322, 30]} max={1.45} radius={2}>
    {#snippet body()}
      <div class="bodyb" aria-hidden="true"><div class="glass"></div><div class="ear"></div><div class="led" class:on={apps.unread > 0}></div><div class="plate"></div></div>
      <div class="nav">
        <button class="nk g" {...hs.key("Call", t("Вызов", "Send key"))}><svg viewBox="0 0 24 24"><path d="M3 10c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
        <button class="nk" {...hs.key("ContextMenu", t("Меню", "Menu key"))}><svg viewBox="0 0 24 24"><g><circle cx="6" cy="7" r="2.200" /><circle cx="12" cy="7" r="2.200" /><circle cx="18" cy="7" r="2.200" /><circle cx="6" cy="13" r="2.200" /><circle cx="12" cy="13" r="2.200" /><circle cx="18" cy="13" r="2.200" /><circle cx="12" cy="19" r="2.200" /></g></svg></button>
        <button class="ball" {...hs.ball(t("Трекбол", "Trackball"))}><i></i></button>
        <button class="nk" {...hs.key("GoBack", t("Назад", "Escape key"))}><svg viewBox="0 0 24 24"><path d="M10 5 4 10.500l6 5.500v-3.500h5a2.500 2.500 0 0 1 0 5h-4v3h4a5.500 5.500 0 0 0 0-11h-5z" /></svg></button>
        <button class="nk r" {...hs.key("EndCall", t("Отбой", "End key"))}><svg viewBox="0 0 24 24"><path d="M3 14c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
      </div>
      <div class="kb">
        {#each ROWS as r, ri (ri)}<div class="kr">{#each r as [k, s] (k)}
          {#if k === "Alt"}<button type="button" tabindex="-1" class="kk fn" class:on={alt} aria-label={t("Символы", "Alt")} onmousedown={(e) => e.preventDefault()} onclick={() => { alt = !alt; shift = false; }}>alt</button>
          {:else if k.length > 1}<button class="kk fn" {...keyAttrs(k, s, k === "Enter" ? t("Ввод", "Enter") : t("Удалить", "Delete"))}>{k === "Enter" ? "↵" : "del"}</button>
          {:else}<button class="kk" class:num={/\d/.test(s)} {...keyAttrs(k, s)}><small>{s === k ? "" : s}</small><b>{k === "$" ? "$" : k.toUpperCase()}</b></button>{/if}{/each}</div>{/each}
        <div class="kr last">
          <button type="button" tabindex="-1" class="kk fn" class:on={shift} aria-label="Shift" onmousedown={(e) => e.preventDefault()} onclick={() => { shift = !shift; alt = false; }}>⇧</button>
          <button class="kk num" {...keyAttrs("0", "0")}><b>0</b></button><button class="kk sp" {...keyAttrs(" ", "", t("Пробел", "Space"))}><i></i></button><button class="kk" {...keyAttrs(".", ".")}><b>.</b></button><button class="kk" {...keyAttrs("/", "/")}><b>/</b></button>
        </div>
      </div>
    {/snippet}
    <!-- svelte-ignore a11y_no_static_element_interactions -->
    <div class="lcd" {@attach (el) => { const f = () => hs.toHome(); el.addEventListener("simhome", f); return () => el.removeEventListener("simhome", f); }}>
      <div class="app" inert={hs.home}>{@render children()}</div>
      {#if hs.home}
        <div class="home" style:background={WALLS[wall]}>
          {#if apps.app}<PhoneAppView {apps} soft={false} />
          {:else}
            <div class="hb"><b>{clock.hm}</b><span>{clock.date(sim.lang, { weekday: "short", day: "numeric", month: "short" })}</span><em>{t("Льдина", "The Floe")}</em><i class="sg"><u></u><u></u><u></u><u></u><u></u></i><small>EDGE</small></div>
            {#if apps.dial}<div class="dial">{apps.dial}</div>{/if}
            <div class="lbl">{tiles[sel].l}</div>
            <div class="tiles" class:all>{#each tiles.slice(0, N) as x, i (i)}<button type="button" tabindex="-1" class:sel={i === sel} aria-label={x.l} onclick={() => { sel = i; x.act(); }}>{#if x.b}{@html mark(x.b, "t-mk")}{:else}<Icon name={x.i} size="32px" />{/if}</button>{/each}</div>
          {/if}
        </div>
      {/if}
      <div class="dark" class:off={!hs.lit}></div>
    </div>
  </Device>
</Stage>

<style>
  button { font: inherit; cursor: pointer; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .bodyb { position: absolute; inset: 0; border-radius: 46px 46px 62px 62px / 46px 46px 78px 78px; background: linear-gradient(90deg, #3d434c, #c9d0d9 2.500%, #78818d 7%, #99a2ae 50%, #747d89 93%, #d3d9e1 97.500%, #3a4049); box-shadow: 0 44px 60px -22px rgba(0, 0, 0, .6), 0 12px 22px -8px rgba(0, 0, 0, .4), inset 0 2px 1px rgba(255, 255, 255, .8), inset 0 -4px 6px rgba(0, 0, 0, .4); }
  .glass { position: absolute; left: 12px; right: 12px; top: 12px; height: 306px; border-radius: 36px 36px 14px 14px; background: linear-gradient(112deg, rgba(255, 255, 255, .2), rgba(255, 255, 255, .04) 34%, transparent 35%), #0a0b0d; box-shadow: inset 0 0 0 1px #000, 0 1px 0 rgba(255, 255, 255, .5); }
  .ear { position: absolute; left: 50%; top: 32px; width: 84px; height: 7px; margin-left: -42px; border-radius: 5px; background: repeating-linear-gradient(90deg, #000 0 2px, #5a6069 2px 3px); box-shadow: inset 0 1px 2px #000; }
  .led { position: absolute; right: 64px; top: 32px; width: 8px; height: 8px; border-radius: 50%; background: #2c1515; } .led.on { animation: led 3s infinite; } @keyframes led { 0%, 8% { background: #ff3b2e; box-shadow: 0 0 9px 2px #ff3b2e; } 12%, 100% { background: #2c1515; box-shadow: none; } } @media (prefers-reduced-motion: reduce) { .led.on { animation: none; background: #ff3b2e; } }
  .plate { position: absolute; left: 12px; right: 12px; top: 384px; bottom: 12px; border-radius: 12px 12px 50px 50px / 12px 12px 64px 64px; background: linear-gradient(180deg, rgba(0, 0, 0, .28), rgba(0, 0, 0, .12)); box-shadow: inset 0 1px 3px rgba(0, 0, 0, .45), 0 1px 0 rgba(255, 255, 255, .4); }
  .nav { position: absolute; left: 14px; right: 14px; top: 322px; height: 58px; display: flex; align-items: center; justify-content: space-between; }
  .nk { width: 66px; height: 46px; display: grid; place-items: center; border-radius: 10px; color: #eef1f5; background: linear-gradient(180deg, #3a3f47, #16181c); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .35), 0 1px 3px rgba(0, 0, 0, .7); } .nk svg { width: 26px; height: 26px; fill: currentColor; } .nk.g { color: #46d07b; border-radius: 10px 10px 10px 22px; } .nk.r { color: #ff5148; border-radius: 10px 10px 22px 10px; }
  .ball { width: 56px; height: 56px; flex: none; display: grid; place-items: center; border-radius: 50%; background: radial-gradient(circle, #0c0d10 50%, #cdd3db 54%, #6c7480 68%, #3c424b); touch-action: none; cursor: grab; } .ball i { width: 29px; height: 29px; border-radius: 50%; background: radial-gradient(circle at 36% 28%, #fff, #e9edf2 30%, #a7afba 75%, #6a727d); box-shadow: 0 1px 3px #000; }
  .kb { position: absolute; left: 18px; right: 18px; top: 392px; bottom: 22px; display: flex; flex-direction: column; gap: 5px; }
  .kr { flex: 1; display: flex; gap: 3px; min-height: 0; } .kr.last { margin: 0 34px; }
  .kk { position: relative; flex: 1; min-width: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 0; border-radius: 9px 9px 11px 11px / 8px 8px 16px 16px; color: #f7f8fa; background: linear-gradient(180deg, #4d535c, #24272c 55%, #17191d); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .5), inset 0 -2px 3px rgba(255, 255, 255, .07), 0 1px 2px rgba(0, 0, 0, .8); }
  .kk b { font: 600 18px/1 "OP Noto", system-ui, sans-serif; } .kk small { height: 11px; font: 600 11px/1 "OP Noto", system-ui, sans-serif; color: #ffb27a; } .kk.num { background: linear-gradient(180deg, #8b929c, #4a5059 55%, #353a42); } .kk.fn { font: 600 12px/1 "OP Noto", system-ui, sans-serif; } .kk.sp { flex: 4; } .sp i { width: 58%; height: 3px; border-radius: 2px; background: rgba(255, 255, 255, .6); } .kk.on { background: linear-gradient(180deg, #ff9a3d, #d65f00); color: #1d0b03; }
  [data-down] { filter: brightness(1.45); } .ball[data-down] i { transform: scale(.92); }

  .lcd { position: absolute; inset: 0; background: #000; font: 14px/1.2 "OP Noto", "Noto Sans", sans-serif; --a-font: 600 15px/1.25 "OP Noto", "Noto Sans", sans-serif; --a-bg: #fff; --a-h: linear-gradient(#3a4457, #141a26); --a-sel: linear-gradient(#5b9bf0, #2360bd); --a-row: 38px; --a-day: 24px; }
  .app { position: absolute; inset: 0; } .dark { position: absolute; inset: 0; z-index: 60; background: #020203; opacity: 0; pointer-events: none; transition: opacity .25s; } .dark.off { opacity: .97; }
  .home { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; color: #fff; }
  .hb { display: grid; grid-template-columns: auto 1fr auto auto; align-items: end; gap: 0 8px; padding: 6px 9px 7px; background: linear-gradient(rgba(0, 0, 0, .72), rgba(0, 0, 0, .35)); } .hb b { grid-row: span 2; font: 600 33px/1 "OP Noto", sans-serif; } .hb span { font-size: 13px; } .hb em { grid-row: 2; grid-column: 2; font-style: normal; font-size: 13px; opacity: .85; } .hb small { grid-column: 4; grid-row: 1 / 3; font-weight: 700; font-size: 11px; } .sg { grid-column: 3; grid-row: 1 / 3; display: flex; align-items: flex-end; gap: 2px; height: 16px; } .sg u { width: 4px; height: 4px; background: #fff; } .sg u:nth-child(2) { height: 7px; } .sg u:nth-child(3) { height: 10px; } .sg u:nth-child(4) { height: 13px; } .sg u:nth-child(5) { height: 16px; opacity: .4; }
  .dial { margin: 10px 10px 0; padding: 6px 10px; background: #fff; color: #111; font-size: 24px; text-align: right; }
  .lbl { margin-top: auto; padding: 4px; text-align: center; font-weight: 600; text-shadow: 0 1px 3px #000; } .tiles { display: flex; justify-content: space-around; padding: 4px 4px 10px; background: linear-gradient(rgba(0, 0, 0, .1), rgba(0, 0, 0, .6)); } .tiles.all { display: grid; grid-template-columns: repeat(4, 1fr); gap: 6px; padding-bottom: 12px; }
  .tiles button { width: 48px; height: 48px; justify-self: center; display: grid; place-items: center; border-radius: 10px; color: #fff; background: transparent; } .tiles .sel { background: radial-gradient(closest-side, rgba(110, 175, 255, .95), rgba(60, 120, 220, .35)); box-shadow: 0 0 12px 2px rgba(110, 175, 255, .7); } .tiles :global(.t-mk) { --s: 36px; }
</style>
