<!--
  A 1999 candybar phone with a 96x65 monochrome display: green-grey LCD with a pixel grid, two soft
  keys, up and down, Home and Back keys of a WAP handset, call and end keys, twelve keys. Keys:
  SoftLeft SoftRight ArrowUp ArrowDown GoBack Home Call EndCall 0-9 * #. The red key shows the idle
  screen; its menu has messages, contacts, calendar and a small snake game.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import Device from "../parts/Device.svelte";
  import Stage from "../skins/oldphones/kit/Stage.svelte";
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

  // ---------- the phone's own screens, four lines of text each ----------
  let menu = $state(false);
  let sel = $state(0);
  const items = $derived([
    ...[b, ...BROWSERS.filter((x) => x.sim.desk === b.sim.desk && x.id !== b.id)].map((x) => ({ l: x.id === b.id ? t("Интернет", "Internet") : nameOf(x, sim.lang), act: () => { if (x.id === b.id) { menu = false; hs.toApp(); } else location.hash = "#/run/" + x.id; } })),
    { l: t("Сообщения", "Messages"), act: () => apps.open("messages") }, { l: t("Контакты", "Phone book"), act: () => apps.open("contacts") }, { l: t("Календарь", "Calendar"), act: () => apps.open("calendar") },
    { l: t("Змейка", "Snake"), act: newGame }, { l: t("О браузере", "About"), act: () => sim.info() }, { l: t("Выключить", "Switch off"), act: () => sim.exit() },
  ]);

  // ---------- snake: 24x12 cells of 4 pixels ----------
  const GW = 23, GH = 12;
  let snake = $state<[number, number][]>([]);
  let food = $state<[number, number]>([5, 5]);
  let score = $state(0);
  let over = $state(false);
  let playing = $state(false);
  let dir: [number, number] = [1, 0], turn: [number, number] = [1, 0];
  function put() { do { food = [Math.floor(Math.random() * GW), Math.floor(Math.random() * GH)]; } while (snake.some(([x, y]) => x === food[0] && y === food[1])); }
  function newGame() { snake = [[8, 6], [7, 6], [6, 6], [5, 6]]; dir = turn = [1, 0]; score = 0; over = false; playing = true; put(); }
  $effect(() => {
    if (!playing || over || !hs.home) return;
    const id = setInterval(() => {
      dir = turn;
      const h: [number, number] = [(snake[0][0] + dir[0] + GW) % GW, (snake[0][1] + dir[1] + GH) % GH];
      if (snake.some(([x, y], i) => i < snake.length - 1 && x === h[0] && y === h[1])) { over = true; sim.sound("error"); return; }
      const ate = h[0] === food[0] && h[1] === food[1];
      snake = [h, ...(ate ? snake : snake.slice(0, -1))];
      if (ate) { score += 7; sim.sound("beep"); put(); }
    }, 190);
    return () => clearInterval(id);
  });
  function steer(k: string) {
    const d = ({ ArrowUp: [0, -1], "2": [0, -1], ArrowDown: [0, 1], "8": [0, 1], ArrowLeft: [-1, 0], "4": [-1, 0], ArrowRight: [1, 0], "6": [1, 0] } as Record<string, [number, number]>)[k];
    if (d && !(d[0] === -dir[0] && d[1] === -dir[1])) turn = d;
    return !!d;
  }

  hs.onDeviceKey = (k) => { if (k === "Home" && hs.home) { playing = false; apps.close(); menu = false; return true; } return false; };
  hs.onHomeKey = (k) => {
    if (playing) {
      if (over && (k === "SoftLeft" || k === "Enter")) newGame(); else if (!steer(k) && /^(SoftRight|GoBack|EndCall|Escape|Backspace)$/.test(k)) playing = false;
      return true;
    }
    if (apps.app) return apps.key(k);
    if (menu) {
      if (k === "ArrowDown") sel = (sel + 1) % items.length; else if (k === "ArrowUp") sel = (sel + items.length - 1) % items.length;
      else if (k === "SoftLeft" || k === "Enter") items[sel].act(); else if (/^[1-9]$/.test(k) && items[+k - 1]) { sel = +k - 1; items[sel].act(); }
      else if (/^(SoftRight|GoBack|EndCall|Escape|Backspace)$/.test(k)) menu = false;
      return true;
    }
    if (apps.dialKey(k)) return true;
    if (k === "SoftLeft" || k === "Enter" || k === "ArrowUp") { menu = true; return true; }
    if (k === "SoftRight") { hs.toApp(); return true; }
    if (k === "ArrowDown") { apps.open("contacts"); return true; }
    return false;
  };
  // Lines of the open list, a window of four rows around the selected one.
  const lines = $derived.by<{ l: string; on: boolean }[]>(() => {
    const all = apps.app === "messages" ? (apps.msg ? [] : apps.messages.map((m, i) => (apps.read.includes(i) ? "" : "*") + m.from)) : apps.app === "contacts" ? apps.contacts.map((c) => c.name) : menu ? items.map((x, i) => `${i + 1} ${x.l}`) : [];
    const s = apps.app ? apps.sel : sel, from = Math.max(0, Math.min(all.length - 4, s - 2));
    return all.slice(from, from + 4).map((l, i) => ({ l, on: from + i === s }));
  });
  const softL = $derived(playing ? (over ? t("Ещё раз", "Again") : "") : apps.app ? (apps.app === "call" ? "" : apps.app === "calendar" ? "" : apps.msg ? t("Сайт", "Go to") : "OK") : apps.dial ? t("Вызов", "Call") : menu ? "OK" : t("Меню", "Menu"));
  const softR = $derived(playing ? t("Выход", "Exit") : apps.app === "call" ? t("Отбой", "End") : apps.app || menu ? t("Назад", "Back") : apps.dial ? t("Стереть", "Clear") : "WAP");

  const PAD: [string, string][] = [["1", ""], ["2", "abc"], ["3", "def"], ["4", "ghi"], ["5", "jkl"], ["6", "mno"], ["7", "pqrs"], ["8", "tuv"], ["9", "wxyz"], ["*", "+"], ["0", "⎵"], ["#", "⇧"]];
  const hints = $derived([
    { k: ["↑", "↓"], what: t("клавиши прокрутки", "scroll keys"), press: ["ArrowUp", "ArrowDown"] },
    { k: ["Enter", "F1"], what: t("левая софт-клавиша", "left soft key"), press: ["SoftLeft", "Enter"] },
    { k: ["F2"], what: t("правая софт-клавиша", "right soft key"), press: ["SoftRight"] },
    { k: ["1-9"], what: t("пункты меню по номеру", "numbered menu lines"), press: [..."0123456789*#"] },
    { k: ["⌫"], what: t("клавиша «Назад»", "Back key"), press: ["GoBack", "Backspace"] },
  ]);
  hs.extra = { Backspace: "GoBack" };
</script>

<Stage {hs} {hints} tint="#6f8a6a">
  <!-- The body is drawn in LCD pixels: 96x65 in the window, the whole phone 150x354. -->
  <Device size={b.sim.device ?? [96, 65]} pad={[60, 27, 229, 27]} max={2.9}>
    {#snippet body()}
      <div class="ant" aria-hidden="true"></div>
      <div class="bodyb" aria-hidden="true"><div class="ear"><i></i><i></i><i></i></div><div class="win"></div><div class="mic"></div></div>
      <div class="nav">
        <button class="s l" {...hs.key("SoftLeft", t("Левая софт-клавиша", "Left soft key"))}><i></i></button>
        <button class="s r" {...hs.key("SoftRight", t("Правая софт-клавиша", "Right soft key"))}><i></i></button>
        <div class="roll"><button {...hs.key("ArrowUp", t("Вверх", "Up"))}><i class="u"></i></button><button {...hs.key("ArrowDown", t("Вниз", "Down"))}><i class="d"></i></button></div>
        <button class="c g" {...hs.key("Call", t("Вызов", "Call key"))}><svg viewBox="0 0 24 24"><path d="M3 10c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
        <button class="m" {...hs.key("Home", t("Домой", "Home key"))}><svg viewBox="0 0 24 24"><path d="M12 4 3 12h3v7h5v-5h2v5h5v-7h3z" /></svg></button>
        <button class="m" {...hs.key("GoBack", t("Назад", "Back key"))}><svg viewBox="0 0 24 24"><path d="M10 5 4 10.500l6 5.500v-3.500h5a2.500 2.500 0 0 1 0 5h-4v3h4a5.500 5.500 0 0 0 0-11h-5z" /></svg></button>
        <button class="c e" {...hs.key("EndCall", t("Отбой", "End key"))}><svg viewBox="0 0 24 24"><path d="M3 14c5-5 13-5 18 0l-2.4 3.2-4-1.6v-2.2a9 9 0 0 0-5.2 0v2.2l-4 1.6z" /></svg></button>
      </div>
      <div class="keys">{#each PAD as [k, s] (k)}<button class="num" {...hs.key(k)}><b>{k}</b><small>{s}</small></button>{/each}</div>
    {/snippet}
    <div class="lcd" class:off={!hs.lit}>
      <div class="app" inert={hs.home}>{@render children()}</div>
      {#if hs.home}
        <div class="home">
          {#if playing}
            <svg class="game" viewBox="0 0 96 50" width="96" height="50" shape-rendering="crispEdges"><rect x=".5" y=".5" width="95" height="49" fill="none" stroke="currentColor" />{#each snake as [x, y], i (i)}<rect x={2 + x * 4} y={1 + y * 4} width="4" height="4" fill="currentColor" />{/each}<path d="M{3 + food[0] * 4} {2 + food[1] * 4}h2v2h-2z" fill="currentColor" /></svg>
            {#if over}<b class="ov">{t("Очки", "Score")}: {score}</b>{/if}
          {:else if apps.app === "messages" && apps.msg}<p>{apps.messages[apps.sel].text}</p>
          {:else if apps.app === "call"}<div class="mid"><b>{apps.callee}</b><span>{apps.callText}</span></div>
          {:else if apps.app === "calendar"}<div class="mid"><span>{apps.monthName}</span><b class="big">{apps.day}</b><span>{new Date(sim.year, apps.month, apps.day).toLocaleDateString(sim.lang === "ru" ? "ru-RU" : "en-GB", { weekday: "long" })}</span></div>
          {:else if lines.length}<ul>{#each lines as x, i (i)}<li class:on={x.on}>{x.l}</li>{/each}</ul>
          {:else if apps.dial}<div class="dial">{apps.dial}</div>
          {:else}<div class="idle"><span class="bar"><i></i><i></i><i></i><i></i></span><div><b>{clock.hm}</b><span>{t("Льдина", "The Floe")}</span><small>{clock.date(sim.lang, { day: "numeric", month: "short" })}{apps.unread ? ` ✉${apps.unread}` : ""}</small></div><span class="bar r"><i></i><i></i><i></i><i></i></span></div>{/if}
          <div class="sk"><button type="button" tabindex="-1" disabled={!softL} onclick={() => hs.press("SoftLeft")}>{softL}</button><button type="button" tabindex="-1" onclick={() => hs.press("SoftRight")}>{softR}</button></div>
        </div>
      {/if}
      <div class="grid" aria-hidden="true"></div>
    </div>
  </Device>
</Stage>

<style>
  button { font: inherit; cursor: pointer; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .ant { position: absolute; left: 19px; top: 0; width: 13px; height: 34px; border-radius: 6px 6px 0 0; background: linear-gradient(90deg, #1d211f, #5b635f 35%, #232826); }
  .bodyb { position: absolute; inset: 8px 0 0; border-radius: 27px 27px 33px 33px / 24px 24px 60px 60px; background: radial-gradient(90% 40% at 32% 6%, rgba(255, 255, 255, .3), transparent 70%), linear-gradient(90deg, #171c1a, #49524e 5%, #313a36 14%, #3c4642 50%, #2e3633 86%, #505954 95%, #141816); box-shadow: 0 22px 30px -10px rgba(0, 0, 0, .55), 0 6px 11px -4px rgba(0, 0, 0, .4), inset 0 1px .5px rgba(255, 255, 255, .45), inset 0 -3px 5px rgba(0, 0, 0, .5); }
  .ear { position: absolute; left: 50%; top: 13px; margin-left: -14px; width: 28px; display: grid; gap: 2px; justify-items: center; } .ear i { height: 1.6px; width: 24px; border-radius: 1px; background: #0c0f0e; box-shadow: 0 .5px 0 rgba(255, 255, 255, .25); } .ear i:nth-child(2) { width: 28px; }
  .win { position: absolute; left: 14px; right: 14px; top: 31px; height: 99px; border-radius: 13px 13px 20px 20px / 13px 13px 26px 26px; background: linear-gradient(115deg, rgba(255, 255, 255, .22), transparent 32%), #101412; box-shadow: inset 0 1px 3px #000, 0 .6px 0 rgba(255, 255, 255, .3); }
  .mic { position: absolute; left: 50%; bottom: 8px; width: 7px; height: 2px; margin-left: -3.5px; border-radius: 1px; background: #0a0d0c; }
  .nav { position: absolute; left: 15px; right: 15px; top: 142px; height: 76px; }
  .s, .c, .m { position: absolute; display: grid; place-items: center; color: #e8f0ea; background: linear-gradient(180deg, #6a746f, #39423e 60%, #2a322f); box-shadow: inset 0 .6px 0 rgba(255, 255, 255, .5), 0 .8px 1.4px rgba(0, 0, 0, .8); }
  .s { top: 0; width: 38px; height: 23px; } .s i { width: 13px; height: 2.4px; border-radius: 2px; background: #bfe6a0; } .s.l { left: 0; border-radius: 11px 4px 4px 11px; } .s.r { right: 0; border-radius: 4px 11px 11px 4px; }
  .roll { position: absolute; left: 43px; right: 43px; top: 0; height: 49px; border-radius: 12px; overflow: hidden; display: grid; grid-template-rows: 1fr 1fr; background: linear-gradient(180deg, #d4dcd5, #8b958f 50%, #c0c9c2); box-shadow: 0 .8px 1.6px #000, inset 0 .6px .6px #fff; } .roll button { background: transparent; display: grid; place-items: center; } .roll i { border: 4px solid transparent; } .roll .u { border-bottom: 5.5px solid #2b332f; border-top: 0; } .roll .d { border-top: 5.5px solid #2b332f; border-bottom: 0; }
  .m { top: 26px; width: 38px; height: 23px; border-radius: 5px; } .m svg { width: 13px; height: 13px; fill: currentColor; } .nav .m:nth-of-type(4) { left: 0; } .nav .m:nth-of-type(5) { right: 0; }
  .c { top: 52px; width: 57px; height: 22px; border-radius: 7px; } .c svg { width: 17px; height: 17px; fill: currentColor; } .c.g { left: 0; color: #6ff09a; } .c.e { right: 0; color: #ff6d62; }
  .keys { position: absolute; left: 15px; right: 15px; top: 222px; height: 112px; display: grid; grid-template: repeat(4, 1fr) / repeat(3, 1fr); gap: 4px 5px; }
  .num { display: flex; align-items: center; justify-content: center; gap: 3px; border-radius: 11px; color: #22302a; background: radial-gradient(90% 90% at 40% 15%, #f3fbe9, #c2d8b4 70%, #9db78e); box-shadow: 0 .9px 1.6px rgba(0, 0, 0, .85), inset 0 -1px 1.5px rgba(40, 70, 40, .35); } .num b { font: 700 12px/1 "OP Arimo", Arial, sans-serif; } .num small { font: 600 5.600px/1 "OP Arimo", Arial, sans-serif; min-width: 10px; text-align: left; opacity: .85; }
  [data-down] { filter: brightness(1.25); transform: translateY(.6px); } .num[data-down] { filter: brightness(1.1) saturate(1.8); } .roll [data-down] { filter: none; transform: none; background: rgba(0, 30, 10, .22); }

  .lcd { position: absolute; inset: 0; overflow: hidden; --lcd: #a9b88a; --px: #1c2614; color: var(--px); background: radial-gradient(120% 120% at 50% 40%, #b9c99a, #a2b281 90%); font: 10px/11px "OP Ark10", "OP Ark12", Tahoma, sans-serif; -webkit-font-smoothing: none; user-select: none; -webkit-user-select: none; transition: filter .3s; } .lcd.off { filter: brightness(.55) saturate(.6); }
  .app { position: absolute; inset: 0; } .home { position: absolute; inset: 0; z-index: 5; background: inherit; background: radial-gradient(120% 120% at 50% 40%, #b9c99a, #a2b281 90%); }
  .grid { position: absolute; inset: 0; z-index: 20; pointer-events: none; background: linear-gradient(rgba(170, 186, 138, .42) .14px, transparent .14px) 0 0 / 1px 1px, linear-gradient(90deg, rgba(170, 186, 138, .42) .14px, transparent .14px) 0 0 / 1px 1px; box-shadow: inset 0 2px 5px rgba(20, 30, 10, .4), inset 0 0 1px rgba(0, 0, 0, .6); }
  .home ul { margin: 0; padding: 2px 0 0; list-style: none; } .home li { height: 12px; padding: 1px 3px 0; white-space: nowrap; overflow: hidden; } .home li.on { background: var(--px); color: #b4c495; }
  .home p { margin: 2px 3px; max-height: 45px; overflow: hidden; }
  .mid { height: 52px; display: grid; place-content: center; justify-items: center; gap: 2px; text-align: center; } .mid b { font-weight: 400; } .mid .big { font-size: 20px; line-height: 20px; }
  .dial { height: 52px; display: grid; align-items: end; justify-items: end; padding: 0 4px 6px; font-size: 20px; line-height: 20px; }
  .idle { height: 52px; display: flex; justify-content: space-between; align-items: flex-end; padding: 2px 3px; } .idle > div { display: grid; justify-items: center; gap: 2px; align-self: center; } .idle b { font: 400 20px/20px "OP Ark10", sans-serif; } .idle small { font-size: 10px; } .bar { display: flex; flex-direction: column; align-items: flex-start; gap: 2px; padding-bottom: 2px; } .bar i { height: 7px; width: 6px; background: var(--px); } .bar i:nth-child(2) { width: 5px; } .bar i:nth-child(3) { width: 4px; } .bar i:nth-child(4) { width: 3px; } .bar.r { align-items: flex-end; }
  .game { display: block; } .ov { position: absolute; left: 50%; top: 17px; transform: translateX(-50%); padding: 3px 6px; font-weight: 400; white-space: nowrap; background: var(--px); color: #b4c495; }
  .sk { position: absolute; left: 0; right: 0; bottom: 0; height: 12px; display: flex; justify-content: space-between; } .sk button { padding: 1px 3px 0; min-width: 34px; text-align: left; color: inherit; background: transparent; } .sk button + button { text-align: right; } .sk button:disabled { color: inherit; }
</style>
