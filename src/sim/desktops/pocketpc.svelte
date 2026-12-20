<!--
  A 2003 handheld computer: 240x320 touch screen worked with a stylus, four application keys around a
  five-way pad, power on top. The system draws the bar with the Start menu, the connection, volume and
  clock bubbles and the close button; the browser gets the rest. Keys: Arrow* Enter to the browser;
  AppCalendar AppContacts AppInbox AppToday (hardware keys) and Power stay here.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Device from "../parts/Device.svelte";
  import Stage from "../skins/oldphones/kit/Stage.svelte";
  import Turn from "../skins/oldphones/kit/Turn.svelte";
  import PhoneAppView from "../skins/oldphones/kit/PhoneAppView.svelte";
  import "../skins/oldphones/kit/wm.css";
  import { Handset } from "../skins/oldphones/kit/handset.svelte";
  import { PhoneApps, Clock, type AppId } from "../skins/oldphones/kit/apps.svelte";
  import { WALLS } from "../skins/oldphones/kit/PhoneHome.svelte";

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

  let side = $state(false);
  let start = $state(false);
  let programs = $state(false);
  let bubble = $state<"" | "net" | "vol" | "time">("");
  // svelte-ignore state_referenced_locally
  let wall = $state(sim.getState("wall", 0));
  const browsers = $derived([b, ...BROWSERS.filter((x) => x.sim.desk === b.sim.desk && x.id !== b.id)]);
  const short = (x: Browser) => (x.id === "pocketie" ? "Internet Explorer" : x.id === "opera-mobile" ? "Opera" : nameOf(x, sim.lang));
  const title = $derived(!hs.home ? short(b) : apps.app ? apps.title : programs ? t("Программы", "Programs") : t("Пуск", "Start"));
  function app(a: AppId | "today") { start = false; bubble = ""; programs = false; hs.toHome(); if (a === "today") apps.close(); else apps.open(a); }
  function run(x: Browser) { start = false; programs = false; if (x.id === b.id) { apps.close(); hs.toApp(); } else location.hash = "#/run/" + x.id; }
  const progs = $derived([
    ...browsers.map((x) => ({ l: short(x), b: x as Browser | null, i: "", act: () => run(x) })),
    { l: t("Входящие", "Inbox"), b: null, i: "envelope-simple", act: () => app("messages") }, { l: t("Контакты", "Contacts"), b: null, i: "users", act: () => app("contacts") }, { l: t("Календарь", "Calendar"), b: null, i: "calendar-blank", act: () => app("calendar") },
    { l: t("Темы", "Themes"), b: null, i: "palette", act: () => { wall = (wall + 1) % WALLS.length; sim.setState("wall", wall); programs = false; } }, { l: t("О браузере", "About"), b: null, i: "info", act: () => sim.info() }, { l: t("Выключить", "Turn off"), b: null, i: "power", act: () => sim.exit() },
  ]);
  hs.onDeviceKey = (k) => {
    if (k === "AppCalendar") app("calendar"); else if (k === "AppContacts") app("contacts"); else if (k === "AppInbox") app("messages"); else if (k === "AppToday") app("today");
    else if (k === "Power") hs.lit = false;
    else if (k === "Escape" && (start || bubble)) { start = false; bubble = ""; } else return false;
    return true;
  };
  let sel = $state(-1);
  hs.onHomeKey = (k) => {
    if (apps.app) return apps.key(k);
    const box = [...document.querySelectorAll<HTMLElement>(".dev-screen .today button, .dev-screen .progs button")];
    if (!box.length) return false;
    if (k === "ArrowDown" || k === "ArrowRight") sel = (sel + 1) % box.length; else if (k === "ArrowUp" || k === "ArrowLeft") sel = (sel + box.length - 1) % box.length; else if (k === "Enter" && sel >= 0) { box[sel]?.click(); return true; } else return false;
    box[sel].focus();
    return true;
  };
  function x() { if (hs.home) { if (apps.app) apps.close(); else programs = false; } else hs.toHome(); }
  const hints = $derived([
    { k: [t("Мышь", "Mouse")], what: t("стилус, удерживайте для меню", "the stylus, hold for a menu") },
    { k: ["↑", "↓", "←", "→"], what: t("кнопка-джойстик", "five-way button"), press: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    { k: ["Enter"], what: t("центр джойстика", "centre of the button"), press: ["Enter"] },
  ]);
  const STYLUS = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="30" height="30"><path d="M2 2l5.500 2.200L27 24l-2.800 2.800L4.200 7.500z" fill="#2b3038" stroke="#fff" stroke-width="1"/><path d="M2 2l5.500 2.200-3.300 3.300z" fill="#dfe4ea" stroke="#555" stroke-width=".6"/></svg>`)}") 2 2, default`;
</script>

<Stage {hs} {hints} tint="#7f8ea6" quiet={side}>
  <Turn bind:side>
    <Device size={b.sim.device ?? [240, 320]} pad={[46, 28, 116, 28]} max={1.75}>
      {#snippet body()}
        <div class="pen" aria-hidden="true"></div>
        <div class="bodyb" aria-hidden="true"><div class="bez"></div><div class="spk"></div><div class="led"></div></div>
        <button class="pw" {...hs.key("Power", t("Питание", "Power button"))}></button>
        <div class="hw">
          <button class="ak" {...hs.key("AppCalendar", t("Клавиша: Календарь", "Calendar key"))}><Icon name="calendar-blank" size="19px" /></button>
          <button class="ak" {...hs.key("AppContacts", t("Клавиша: Контакты", "Contacts key"))}><Icon name="users" size="19px" /></button>
          <div class="pad"><button class="d up" {...hs.key("ArrowUp", t("Вверх", "Up"))}></button><button class="d dn" {...hs.key("ArrowDown", t("Вниз", "Down"))}></button><button class="d lf" {...hs.key("ArrowLeft", t("Влево", "Left"))}></button><button class="d rt" {...hs.key("ArrowRight", t("Вправо", "Right"))}></button><button class="ok" {...hs.key("Enter", t("Действие", "Action"))}></button></div>
          <button class="ak" {...hs.key("AppInbox", t("Клавиша: Входящие", "Inbox key"))}><Icon name="envelope-simple" size="19px" /></button>
          <button class="ak" {...hs.key("AppToday", t("Клавиша: Сегодня", "Today key"))}><Icon name="house" size="19px" /></button>
        </div>
      {/snippet}
      <div class="lcd" style:cursor={STYLUS}>
        <div class="bar">
          <button type="button" tabindex="-1" class="st" class:on={start} aria-label={t("Пуск", "Start menu")} onclick={() => { start = !start; bubble = ""; }}><svg viewBox="0 0 16 16" width="15" height="15"><path d="M1 3.200c2-1 4-1 6 .2v4.800c-2-1.200-4-1.200-6-.2z" fill="#ff8a3d" /><path d="M8.200 4c2 1.100 4 1.100 6.300.1V9c-2.300 1-4.300 1-6.300-.1z" fill="#9bd14e" /><path d="M1 9.200c2-1 4-1 6 .2v4.500c-2-1.200-4-1.200-6-.2z" fill="#7db8ff" /><path d="M8.200 10c2 1.100 4 1.100 6.300.1v4.500c-2.300 1-4.300 1-6.300-.1z" fill="#ffd84d" /></svg><b>{title}</b></button>
          <button type="button" tabindex="-1" class="ti" aria-label={t("Связь", "Connectivity")} onclick={() => { bubble = bubble === "net" ? "" : "net"; start = false; }}><Icon name="cell-signal-full" size="14px" /></button>
          <button type="button" tabindex="-1" class="ti" aria-label={t("Громкость", "Volume")} onclick={() => { bubble = bubble === "vol" ? "" : "vol"; start = false; }}><Icon name={prefs.sound ? "speaker-high" : "speaker-slash"} size="14px" /></button>
          <button type="button" tabindex="-1" class="ti clk" aria-label={t("Часы", "Clock")} onclick={() => { bubble = bubble === "time" ? "" : "time"; start = false; }}>{clock.h12}</button>
          {#if !hs.home || apps.app || programs}<button type="button" tabindex="-1" class="cl" aria-label={t("Свернуть", "Close window")} onclick={x}><svg viewBox="0 0 10 10" width="9" height="9"><path d="M1 1l8 8M9 1l-8 8" stroke="currentColor" stroke-width="2" /></svg></button>{/if}
        </div>
        <div class="scr">
          <div class="app" inert={hs.home}>{@render children()}</div>
          {#if hs.home}
            <div class="home wm">
              {#if apps.app}<PhoneAppView {apps} soft={false} head={false} />
              {:else if programs}<div class="progs">{#each progs as p (p.l)}<button type="button" onclick={p.act}><span>{#if p.b}{@html mark(p.b, "p-mk")}{:else}<Icon name={p.i} size="26px" />{/if}</span><small>{p.l}</small></button>{/each}</div>
              {:else}
                <div class="today" style:background={WALLS[wall]}>
                  <button type="button" class="big" onclick={() => app("calendar")}><Icon name="clock" size="20px" /><b>{clock.date(sim.lang, { weekday: "long", day: "numeric", month: "long", year: "numeric" })}</b></button>
                  <button type="button" onclick={() => sim.info()}><Icon name="user" size="18px" /><span>{t("Владелец: Пингвин", "Owner: Penguin")}</span></button>
                  <button type="button" onclick={() => app("messages")}><Icon name="envelope-simple" size="18px" /><span>{apps.unread ? `${t("Непрочитанных сообщений", "Unread messages")}: ${apps.unread}` : t("Нет новых сообщений", "No unread messages")}</span></button>
                  <button type="button" onclick={() => app("calendar")}><Icon name="calendar-blank" size="18px" /><span>{t("Нет предстоящих встреч", "No upcoming appointments")}</span></button>
                  {#each browsers as p (p.id)}<button type="button" onclick={() => run(p)}><Icon name="globe" size="18px" /><span>{short(p)}</span></button>{/each}
                </div>
                <div class="wm-bar"><button type="button" class="t" onclick={() => app("calendar")}>{t("Календарь", "Calendar")}</button><span class="sp"></span><button type="button" class="t" onclick={() => app("contacts")}>{t("Контакты", "Contacts")}</button></div>
              {/if}
            </div>
          {/if}
          {#if start}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div class="cover" onclick={() => (start = false)}></div>
            <div class="menu" role="menu">
              <div class="mru">{#each browsers as p (p.id)}<button type="button" tabindex="-1" aria-label={short(p)} onclick={() => run(p)}>{@html mark(p, "s-mk")}</button>{/each}</div>
              <button type="button" role="menuitem" tabindex="-1" onclick={() => app("today")}><Icon name="house" size="17px" />{t("Сегодня", "Today")}</button>
              {#each browsers as p (p.id)}<button type="button" role="menuitem" tabindex="-1" onclick={() => run(p)}>{@html mark(p, "s-mk sm")}{short(p)}</button>{/each}
              <button type="button" role="menuitem" tabindex="-1" onclick={() => app("messages")}><Icon name="envelope-simple" size="17px" />{t("Входящие", "Inbox")}</button>
              <button type="button" role="menuitem" tabindex="-1" onclick={() => app("contacts")}><Icon name="users" size="17px" />{t("Контакты", "Contacts")}</button>
              <button type="button" role="menuitem" tabindex="-1" onclick={() => app("calendar")}><Icon name="calendar-blank" size="17px" />{t("Календарь", "Calendar")}</button>
              <hr />
              <button type="button" role="menuitem" tabindex="-1" onclick={() => { start = false; apps.close(); hs.toHome(); programs = true; }}><Icon name="folder" size="17px" />{t("Программы", "Programs")}</button>
              <button type="button" role="menuitem" tabindex="-1" onclick={() => sim.exit()}><Icon name="power" size="17px" />{t("Выключить", "Turn Off")}</button>
            </div>
          {/if}
          {#if bubble}
            <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
            <div class="cover" onclick={() => (bubble = "")}></div>
            <div class="bub {bubble}"><b>{bubble === "net" ? t("Связь", "Connectivity") : bubble === "vol" ? t("Громкость", "Volume") : clock.date(sim.lang, { weekday: "long", day: "numeric", month: "long" })}</b>
              {#if bubble === "net"}<p>{t("Подключено: Льдина, GPRS", "Connected: The Floe, GPRS")}</p>
              {:else if bubble === "vol"}<label><input type="radio" name="vol" checked={prefs.sound} onchange={() => { prefs.setSound(true); play("chime"); }} />{t("Вкл.", "On")}</label><label><input type="radio" name="vol" checked={!prefs.sound} onchange={() => prefs.setSound(false)} />{t("Выкл.", "Off")}</label>
              {:else}<p>{clock.h12} {clock.ap}. {t("Нет предстоящих встреч.", "No upcoming appointments.")}</p>{/if}
              <button type="button" tabindex="-1" class="wm-btn" onclick={() => (bubble = "")}>{t("Скрыть", "Hide")}</button></div>
          {/if}
        </div>
        <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
        <div class="dark" class:off={!hs.lit} onclick={() => (hs.lit = true)}></div>
      </div>
    </Device>
  </Turn>
</Stage>

<style>
  button { font: inherit; color: inherit; cursor: inherit; border: 0; padding: 0; background: transparent; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .bodyb { position: absolute; inset: 0; border-radius: 26px 26px 44px 44px / 22px 22px 34px 34px; background: linear-gradient(90deg, #59616d, #e6eaef 3%, #a9b1bc 9%, #c7cdd6 50%, #a3abb6 91%, #eef1f5 97%, #555d69); box-shadow: 0 44px 60px -22px rgba(0, 0, 0, .55), 0 12px 22px -8px rgba(0, 0, 0, .35), inset 0 2px 1px #fff, inset 0 -4px 6px rgba(0, 0, 0, .3); }
  .bez { position: absolute; left: 14px; right: 14px; top: 34px; height: 344px; border-radius: 9px; background: linear-gradient(112deg, #4a5059, #22262c 40%, #2c3138); box-shadow: inset 0 2px 5px #000, 0 1px 0 rgba(255, 255, 255, .8); }
  .spk { position: absolute; left: 50%; top: 15px; width: 54px; height: 6px; margin-left: -27px; border-radius: 4px; background: repeating-linear-gradient(90deg, #23272e 0 3px, transparent 3px 6px); } .led { position: absolute; right: 34px; top: 14px; width: 9px; height: 9px; border-radius: 50%; background: radial-gradient(circle at 35% 30%, #ffe9b0, #ff9d00 60%); box-shadow: 0 0 6px rgba(255, 170, 30, .8); }
  .pen { position: absolute; right: 14px; top: -10px; width: 11px; height: 220px; border-radius: 5px 5px 2px 2px; background: linear-gradient(90deg, #171a1f, #6c747f 45%, #23272e); box-shadow: 0 1px 2px rgba(0, 0, 0, .5); }
  .pw { position: absolute; left: 32px; top: -5px; width: 40px; height: 9px; border-radius: 5px 5px 0 0; background: linear-gradient(#5d6672, #2b3038); } .pw::after { content: ""; position: absolute; inset: -9px -8px -14px; }
  .hw { position: absolute; left: 16px; right: 16px; bottom: 16px; height: 84px; display: flex; align-items: center; justify-content: space-between; color: #2a3039; }
  .ak { width: 42px; height: 34px; display: grid; place-items: center; border-radius: 17px; background: linear-gradient(180deg, #f2f4f7, #a6aeb9); box-shadow: inset 0 1px 1px #fff, 0 1px 3px rgba(0, 0, 0, .55); position: relative; } .ak::after { content: ""; position: absolute; inset: -14px -2px; } .ak:nth-child(1), .ak:nth-child(5) { transform: translateY(-9px); } .ak:nth-child(2), .ak:nth-child(4) { transform: translateY(5px); }
  .pad { position: relative; width: 82px; height: 82px; border-radius: 50%; background: radial-gradient(circle at 35% 25%, #f7f9fb, #a4acb7 75%); box-shadow: 0 2px 4px rgba(0, 0, 0, .6), inset 0 1px 1px #fff; overflow: hidden; } .d { position: absolute; } .d::after { content: ""; position: absolute; left: 50%; top: 50%; border: 5px solid transparent; border-bottom: 7px solid #4b5461; margin: -9px -5px; } .up { left: 20px; right: 20px; top: 0; height: 27px; } .dn { left: 20px; right: 20px; bottom: 0; height: 27px; } .dn::after { transform: rotate(180deg); margin: -3px -5px; } .lf { left: 0; top: 18px; bottom: 18px; width: 27px; } .lf::after { transform: rotate(-90deg); margin: -6px -7px; } .rt { right: 0; top: 18px; bottom: 18px; width: 27px; } .rt::after { transform: rotate(90deg); margin: -6px -4px; } .ok { position: absolute; inset: 27px; border-radius: 50%; background: radial-gradient(circle at 35% 25%, #fff, #b9c1cb 80%); box-shadow: 0 0 0 1px rgba(0, 0, 0, .45), 0 1px 3px rgba(0, 0, 0, .5); }
  [data-down] { filter: brightness(.82); }

  .lcd { position: absolute; inset: 0; display: flex; flex-direction: column; background: #fff; font: 12px/1.25 Tahoma, "Segoe UI", "OP Noto", Geneva, sans-serif; color: #000; user-select: none; -webkit-user-select: none; --op-tahoma: Tahoma, "Segoe UI", "OP Noto", Geneva, sans-serif; --a-font: 12px/1.3 Tahoma, "OP Noto", sans-serif; --a-sel: #1f4fa3; --a-row: 34px; --a-day: 30px; }
  .bar { flex: none; position: relative; z-index: 40; display: flex; align-items: center; height: 26px; color: #fff; background: linear-gradient(#6aa0ee, #2f66bf 50%, #1f4fa3); border-bottom: 1px solid #16305e; } .st { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 6px; padding: 0 6px; } .st.on { background: rgba(255, 255, 255, .25); } .st b { font-size: 13px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .ti { height: 100%; min-width: 20px; padding: 0 2px; display: grid; place-items: center; } .clk { padding: 0 4px; } .cl { width: 20px; height: 20px; margin: 0 3px 0 1px; border-radius: 50%; background: #fff; color: #1f4fa3; display: grid; place-items: center; }
  .scr { position: relative; flex: 1; min-height: 0; } .app { position: absolute; inset: 0; } .home { position: absolute; inset: 0; z-index: 30; }
  .today { flex: 1; color: #fff; text-shadow: 0 1px 2px rgba(0, 0, 0, .75); } .today button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 34px; padding: 4px 9px; text-align: left; border-bottom: 1px solid rgba(255, 255, 255, .3); } .today .big { min-height: 42px; } .today button:focus { background: rgba(255, 255, 255, .28); outline: 0; }
  .progs { flex: 1; display: grid; grid-template-columns: repeat(3, 1fr); align-content: start; gap: 10px 2px; padding: 12px 4px; } .progs button { display: grid; justify-items: center; gap: 4px; min-width: 0; padding: 4px 0; } .progs button:focus { outline: 1px dotted #1f4fa3; background: #dce8fb; } .progs span { width: 34px; height: 34px; display: grid; place-items: center; color: #2f6cc9; } .progs :global(.p-mk) { --s: 32px; } .progs small { font-size: 11px; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .cover { position: absolute; inset: 0; z-index: 41; }
  .menu { position: absolute; left: 0; top: 0; z-index: 42; width: 168px; background: #fff; border: 1px solid #16305e; box-shadow: 2px 2px 5px rgba(0, 0, 0, .4); } .menu > button { display: flex; align-items: center; gap: 9px; width: 100%; min-height: 27px; padding: 0 8px; text-align: left; } .menu > button:hover { background: #1f4fa3; color: #fff; } .menu hr { margin: 2px 0; border: 0; border-top: 1px solid #9fb3d3; } .mru { display: flex; gap: 4px; padding: 4px 6px; background: #dce8fb; border-bottom: 1px solid #9fb3d3; } .mru :global(.s-mk) { --s: 22px; } .menu :global(.s-mk.sm) { --s: 17px; }
  .bub { position: absolute; right: 5px; top: 8px; z-index: 42; width: 188px; padding: 8px 10px; background: #ffffe6; border: 1px solid #16305e; border-radius: 6px; box-shadow: 2px 3px 5px rgba(0, 0, 0, .35); } .bub::before { content: ""; position: absolute; top: -8px; right: 46px; border: 8px solid transparent; border-top: 0; border-bottom-color: #16305e; } .bub.net::before { right: 82px; } .bub.vol::before { right: 62px; } .bub p { margin: 5px 0 8px; } .bub label { display: flex; align-items: center; gap: 6px; min-height: 26px; }
  .dark { position: absolute; inset: 0; z-index: 60; background: #1d211f; opacity: 0; pointer-events: none; transition: opacity .25s; } .dark.off { opacity: 1; pointer-events: auto; }
</style>
