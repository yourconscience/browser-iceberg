<!--
  A 2019 smart feature phone, 240x320, no touch screen: a soft polycarbonate body with a lamp on the
  top edge, two soft keys, a round five-way pad, call, back and end keys, the keypad. The system is the
  app launcher of the time: clock, notices on the left, shortcuts on the right, the apps menu in three
  layouts (grid, list, one by one) with the sites pinned by the browser, a calculator and a camera.

  Keys: SoftLeft SoftRight Arrow* Enter Call EndCall Backspace (back key, also clears) 0-9 * #.
  The browser keeps its pinned sites in sim.setState("apps", [{ url, title }]); the launcher reads them.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, nameOf, type Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import Device from "../parts/Device.svelte";
  import Stage from "../skins/oldphones/kit/Stage.svelte";
  import PhoneAppView from "../skins/oldphones/kit/PhoneAppView.svelte";
  import { Handset } from "../skins/oldphones/kit/handset.svelte";
  import { PhoneApps, Clock } from "../skins/oldphones/kit/apps.svelte";
  import { reveal } from "../skins/oldphones/kit/menu.svelte";
  import { WALLS } from "../skins/oldphones/kit/PhoneHome.svelte";
  import { fav } from "../skins/distinct/kit";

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

  type Pin = { url: string; title: string };
  type Place = "idle" | "menu" | "notices" | "quick" | "calc" | "camera";
  let place = $state<Place>("idle");
  let sel = $state(0);
  let opts = $state(-1);
  // svelte-ignore state_referenced_locally
  let look = $state<"grid" | "list" | "single">(sim.getState("look", "grid"));
  // svelte-ignore state_referenced_locally
  let wall = $state(sim.getState("wall", 0));
  let pins = $state<Pin[]>([]);
  let torch = $state(false);
  let bright = $state(1);
  $effect(() => { if (hs.home) pins = sim.getState<Pin[]>("apps", []); });
  function to(p: Place) { place = p; sel = 0; opts = -1; }

  // ---------- apps menu ----------
  interface Tile { id: string; label: string; col: string; icon?: string; svg?: string; b?: Browser; pin?: Pin; act: () => void }
  const CALC = "M6 3h12a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zm1 3v3h10V6zm0 6v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2zm-8 4v2h2v-2zm4 0v2h2v-2zm4 0v2h2v-2z";
  const tiles = $derived<Tile[]>([
    { id: b.id, label: nameOf(b, sim.lang), b, col: "#fff", act: () => hs.toApp() },
    { id: "sms", label: t("Сообщения", "Messages"), icon: "chat-circle-dots", col: "#2fb8a6", act: () => apps.open("messages") },
    { id: "ppl", label: t("Контакты", "Contacts"), icon: "users", col: "#f08a3c", act: () => apps.open("contacts") },
    { id: "cam", label: t("Камера", "Camera"), icon: "camera", col: "#e14d6a", act: () => to("camera") },
    { id: "calc", label: t("Калькулятор", "Calculator"), svg: CALC, col: "#5b6ee1", act: () => to("calc") },
    ...pins.map((p) => ({ id: "pin:" + p.url, label: p.title, pin: p, col: fav(p.url, sim.lang)?.color ?? "#4b5563", act: () => { hs.toApp(); sim.go(p.url); } })),
    { id: "cal", label: t("Календарь", "Calendar"), icon: "calendar-blank", col: "#d4a017", act: () => apps.open("calendar") },
    ...BROWSERS.filter((x) => x.sim.desk === b.sim.desk && x.id !== b.id).map((x) => ({ id: x.id, label: nameOf(x, sim.lang), b: x, col: "#fff", act: () => { location.hash = "#/run/" + x.id; } })),
    { id: "wall", label: t("Обои", "Wallpaper"), icon: "image", col: "#3f9be0", act: () => { wall = (wall + 1) % WALLS.length; sim.setState("wall", wall); to("idle"); } },
    { id: "info", label: t("О браузере", "About"), icon: "info", col: "#8a5bd6", act: () => sim.info() },
    { id: "off", label: t("Выключить", "Power off"), icon: "power", col: "#59616d", act: () => sim.exit() },
  ]);
  const LOOKS: [typeof look, string, string][] = [["grid", "Вид: сетка", "Grid view"], ["list", "Вид: список", "List view"], ["single", "Вид: по одному", "Single view"]];
  const optList = $derived<{ label: string; act: () => void }[]>([
    ...LOOKS.filter((x) => x[0] !== look).map((x) => ({ label: t(x[1], x[2]), act: () => { look = x[0]; sim.setState("look", look); } })),
    ...(tiles[sel]?.pin ? [{ label: t("Открепить сайт", "Unpin this site"), act: () => { pins = pins.filter((p) => p.url !== tiles[sel].pin!.url); sim.setState("apps", $state.snapshot(pins)); sel = Math.max(0, sel - 1); } }] : []),
  ]);
  function pickOpt(i: number) { const o = optList[i]; opts = -1; o?.act(); }

  // ---------- notices, shortcuts ----------
  const notes = $derived([
    ...(sim.url && sim.url !== "newtab" ? [{ icon: "globe-simple", a: sim.tab?.title ?? "", b: nameOf(b, sim.lang), act: () => hs.toApp() }] : []),
    ...apps.messages.map((m, i) => ({ icon: "chat-circle-dots", a: m.from, b: m.text, i, act: () => { apps.open("messages"); apps.openMsg(i); } })).filter((x) => !apps.read.includes(x.i)),
  ]);
  const quick = $derived([
    { icon: prefs.sound ? "speaker-high" : "speaker-slash", label: t("Звук", "Sound"), v: prefs.sound ? t("Вкл.", "On") : t("Выкл.", "Off"), on: prefs.sound, act: () => prefs.setSound(!prefs.sound) },
    { icon: "lightbulb", label: t("Фонарик", "Flashlight"), v: torch ? t("Вкл.", "On") : t("Выкл.", "Off"), on: torch, act: () => (torch = !torch) },
    { icon: "sun", label: t("Яркость", "Brightness"), v: Math.round(bright * 100) + "%", on: bright > 0.5, act: () => (bright = bright <= 0.4 ? 1 : Math.round((bright - 0.2) * 10) / 10) },
    { icon: "moon", label: t("Погасить экран", "Screen off"), v: "", on: false, act: () => (hs.lit = false) },
  ]);

  // ---------- calculator: the pad is + - x /, its centre is "=" ----------
  let a = $state<number | null>(null);
  let op = $state("");
  let cur = $state("0");
  let fresh = $state(true);
  const num = (n: number) => String(Math.round(n * 1e8) / 1e8).slice(0, 12);
  function eq() {
    if (a === null || !op) return;
    const y = +cur, r = op === "+" ? a + y : op === "−" ? a - y : op === "×" ? a * y : y ? a / y : NaN;
    cur = Number.isFinite(r) ? num(r) : t("Ошибка", "Error");
    a = null; op = ""; fresh = true;
  }
  function calcKey(k: string): boolean {
    const o = { ArrowUp: "+", ArrowDown: "−", ArrowLeft: "×", ArrowRight: "÷", "+": "+", "-": "−", "/": "÷" }[k];
    if (/^[0-9]$/.test(k)) { cur = fresh || cur === "0" ? k : (cur + k).slice(0, 12); fresh = false; }
    else if (k === "*" || k === ".") { if (fresh) { cur = "0."; fresh = false; } else if (!cur.includes(".")) cur += "."; }
    else if (k === "#") { if (cur !== "0" && !Number.isNaN(+cur)) cur = cur[0] === "-" ? cur.slice(1) : "-" + cur; }
    else if (o) { if (op && !fresh) eq(); if (!Number.isNaN(+cur)) { a = +cur; op = o; fresh = true; } }
    else if (k === "Enter" || k === "=") eq();
    else if (k === "SoftLeft") { a = null; op = ""; cur = "0"; fresh = true; }
    else if (k === "Backspace") { if (cur === "0" || fresh) to("menu"); else cur = cur.length > 1 ? cur.slice(0, -1) : "0"; }
    else if (k === "SoftRight" || k === "EndCall") to("menu");
    else return false;
    return true;
  }

  // ---------- camera ----------
  type Shot = { z: number; s: number; at: string };
  // svelte-ignore state_referenced_locally
  let shots = $state<Shot[]>(sim.getState<Shot[]>("photos", []));
  let cz = $state(1);
  let cs = $state(0);
  let blink = $state(false);
  let album = $state(false);
  const SCENES = ["linear-gradient(#7cc4ee 0 46%, #dff3fb 46% 52%, #2d7fa6 52%)", "linear-gradient(#2b2147, #e2735a 48%, #f3d7a2 52%, #35506b 52%)", "linear-gradient(#0d1b34 0 50%, #dbe7ee 50% 56%, #123a52 56%)"];
  function snap() { blink = true; setTimeout(() => (blink = false), 160); sim.sound("click"); shots = [{ z: cz, s: cs, at: clock.hm }, ...shots].slice(0, 12); sim.setState("photos", $state.snapshot(shots)); }
  function camKey(k: string): boolean {
    if (k === "SoftRight" || k === "EndCall" || k === "Backspace") { if (album) album = false; else to("menu"); }
    else if (k === "SoftLeft") album = !album;
    else if (album) { if (k === "Enter" && shots.length) { shots = shots.slice(1); sim.setState("photos", $state.snapshot(shots)); } else return /^Arrow/.test(k); }
    else if (k === "Enter") snap();
    else if (k === "ArrowUp") cz = Math.min(3, Math.round((cz + 0.5) * 10) / 10);
    else if (k === "ArrowDown") cz = Math.max(1, Math.round((cz - 0.5) * 10) / 10);
    else if (k === "ArrowRight") cs = (cs + 1) % SCENES.length;
    else if (k === "ArrowLeft") cs = (cs + SCENES.length - 1) % SCENES.length;
    else return false;
    return true;
  }

  // ---------- keys of the phone's own screens ----------
  hs.onHomeKey = (k) => {
    if (apps.app) return apps.key(k);
    if (place === "calc") return calcKey(k);
    if (place === "camera") return camKey(k);
    if (opts >= 0) {
      if (k === "ArrowDown") opts = (opts + 1) % optList.length; else if (k === "ArrowUp") opts = (opts + optList.length - 1) % optList.length;
      else if (k === "Enter" || k === "SoftLeft") pickOpt(opts); else if (/^(SoftRight|Backspace|EndCall|Escape)$/.test(k)) opts = -1; else return false;
      return true;
    }
    if (place === "idle") {
      if (apps.dialKey(k)) return true;
      if (k === "Enter" || k === "ArrowUp" || k === "ArrowDown") to("menu");
      else if (k === "SoftLeft" || k === "ArrowLeft") to("notices");
      else if (k === "SoftRight" || k === "ArrowRight") to("quick");
      else return false;
      return true;
    }
    const n = place === "menu" ? tiles.length : place === "notices" ? notes.length : quick.length, c = place === "menu" && look === "grid" ? 3 : place === "quick" ? 2 : 1;
    if (/^(Backspace|EndCall|Escape|GoBack)$/.test(k)) { to("idle"); return true; }
    if (k === "SoftRight") { if (place === "menu") opts = 0; else to("idle"); return true; }
    if (!n) return /^Arrow|^Enter|^Soft/.test(k);
    if (k === "ArrowRight") { if (c > 1 || look === "single") sel = (sel + 1) % n; }
    else if (k === "ArrowLeft") { if (c > 1 || look === "single") sel = (sel + n - 1) % n; }
    else if (k === "ArrowDown") sel = sel + c < n ? sel + c : c === 1 ? 0 : sel % c;
    else if (k === "ArrowUp") sel = sel - c >= 0 ? sel - c : c === 1 ? n - 1 : Math.min(n - 1, sel + c * Math.floor((n - 1) / c));
    else if (k === "Enter" || k === "SoftLeft") run(sel);
    else if (/^[1-9]$/.test(k) && +k <= n) run(+k - 1);
    else return false;
    return true;
  };
  function run(i: number) { sel = i; if (place === "menu") tiles[i]?.act(); else if (place === "notices") notes[i]?.act(); else quick[i]?.act(); }
  const soft = $derived<[string, string, string]>(
    opts >= 0 ? ["", t("ВЫБРАТЬ", "SELECT"), t("Назад", "Back")]
    : place === "menu" ? ["", t("ВЫБРАТЬ", "SELECT"), t("Опции", "Options")]
    : place === "notices" ? ["", notes.length ? t("ОТКРЫТЬ", "OPEN") : "", t("Закрыть", "Dismiss")]
    : place === "quick" ? ["", t("ВЫБРАТЬ", "SELECT"), t("Назад", "Back")]
    : place === "calc" ? [t("Сброс", "Clear"), "=", t("Назад", "Back")]
    : place === "camera" ? [album ? t("Камера", "Camera") : t("Галерея", "Gallery"), album ? (shots.length ? t("УДАЛИТЬ", "DELETE") : "") : t("СНЯТЬ", "CAPTURE"), t("Назад", "Back")]
    : apps.dial ? [t("Вызов", "Call"), "", t("Стереть", "Clear")]
    : [t("Уведомл.", "Notices"), "grid", t("Ярлыки", "Shortcuts")]);

  const PAD: [string, string][] = [["1", "oo"], ["2", "abc"], ["3", "def"], ["4", "ghi"], ["5", "jkl"], ["6", "mno"], ["7", "pqrs"], ["8", "tuv"], ["9", "wxyz"], ["*", "+"], ["0", "⎵"], ["#", "⇧"]];
  const hints = $derived([
    { k: ["↑", "↓", "←", "→"], what: t("джойстик", "five-way pad"), press: ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"] },
    { k: ["Enter"], what: t("центр джойстика", "centre of the pad"), press: ["Enter"] },
    { k: ["F1", "F2"], what: t("софт-клавиши, также [ и ]", "soft keys, also [ and ]"), press: ["SoftLeft", "SoftRight"] },
    { k: ["⌫"], what: t("клавиша «Назад»", "back key"), press: ["Backspace"] },
    { k: ["0-9", "*", "#"], what: t("клавиатура телефона", "the keypad"), press: [..."0123456789*#"] },
    { k: ["F4"], what: t("красная клавиша", "the red key"), press: ["EndCall"] },
  ]);
</script>

{#snippet scene(s: number, z: number)}
  <span class="scene" style:background={SCENES[s]}><svg viewBox="0 0 60 60" style:transform="scale({z})" aria-hidden="true"><path d="M4 46 14 40h34l8 6-8 5H14z" fill="#fff" /><ellipse cx="30" cy="31" rx="8" ry="12" fill="#20262f" /><ellipse cx="30.500" cy="34" rx="5" ry="8.500" fill="#fff" /><circle cx="30" cy="18" r="6" fill="#20262f" /><circle cx="28" cy="17" r="1" fill="#fff" /><circle cx="32.500" cy="17" r="1" fill="#fff" /><path d="m28.500 19.500 2 2.300 2-2.300zM25 43h4l-1 2h-4zM32 43h4l1 2h-4z" fill="#f2a33a" /></svg></span>
{/snippet}

<Stage {hs} {hints} tint="#5f8f8c">
  <Device size={b.sim.device ?? [240, 320]} pad={[50, 30, 336, 30]} max={1.5} radius={3}>
    {#snippet body()}
      <div class="ph" class:torch aria-hidden="true"><i class="beam"></i><div class="edge"></div><div class="front"></div><div class="ear"></div><div class="cam"></div></div>
      <div class="nav">
        <button class="k soft l" {...hs.key("SoftLeft", t("Левая софт-клавиша", "Left soft key"))}><i></i></button>
        <button class="k soft r" {...hs.key("SoftRight", t("Правая софт-клавиша", "Right soft key"))}><i></i></button>
        <button class="k call" {...hs.key("Call", t("Вызов", "Call key"))}><svg viewBox="0 0 24 24"><path d="M3 10c5-5 13-5 18 0l-2.400 3.200-4-1.600v-2.200a9 9 0 0 0-5.200 0v2.200l-4 1.600z" /></svg></button>
        <button class="k end" {...hs.key("EndCall", t("Отбой", "End key"))}><svg viewBox="0 0 24 24"><path d="M3 14c5-5 13-5 18 0l-2.400 3.200-4-1.600v-2.200a9 9 0 0 0-5.200 0v2.200l-4 1.600z" /></svg></button>
        <div class="pad">
          <button class="d up" {...hs.key("ArrowUp", t("Вверх", "Up"))}></button><button class="d dn" {...hs.key("ArrowDown", t("Вниз", "Down"))}></button>
          <button class="d lf" {...hs.key("ArrowLeft", t("Влево", "Left"))}></button><button class="d rt" {...hs.key("ArrowRight", t("Вправо", "Right"))}></button>
          <button class="ok" {...hs.key("Enter", t("ОК", "OK"))}></button>
        </div>
        <button class="k back" {...hs.key("Backspace", t("Назад, стереть", "Back, clear"))}><svg viewBox="0 0 24 24"><path d="M9 6 4 11l5 5M5 11h10a4.500 4.500 0 0 1 0 9h-3" fill="none" stroke="currentColor" stroke-width="2.200" /></svg></button>
      </div>
      <div class="keys">{#each PAD as [k, s] (k)}<button class="num" {...hs.key(k)}><b>{k}</b><small>{s}</small></button>{/each}</div>
    {/snippet}

    <div class="lcd" style:filter={bright < 1 ? `brightness(${0.3 + bright * 0.7})` : null}>
      <div class="st" class:over={hs.home && place === "idle" && !apps.app}><span class="sig"><i></i><i></i><i></i><i></i></span><em>4G</em>{#if torch}<Icon name="lightbulb" size="11px" />{/if}{#if !prefs.sound}<Icon name="speaker-slash" size="11px" />{/if}<span class="sp"></span><svg viewBox="0 0 18 14" width="13" height="10" aria-hidden="true"><path d="M9 13 .600 3.400a12.600 12.600 0 0 1 16.800 0z" fill="currentColor" /></svg><span class="bat"><i></i></span><b>{clock.hm}</b></div>
      <div class="app" inert={hs.home}>{@render children()}</div>
      {#if hs.home}
        <div class="home" style:--wall={WALLS[wall % WALLS.length]}>
          {#if apps.app}<div class="full"><PhoneAppView {apps} /></div>
          {:else if place === "idle"}
            <div class="idle"><b>{clock.hm}</b><span>{clock.date(sim.lang, { weekday: "long", day: "numeric", month: "long" })}</span>{#if apps.unread}<button type="button" tabindex="-1" onclick={() => to("notices")}><Icon name="chat-circle-dots" size="15px" /> {apps.unread}</button>{/if}{#if apps.dial}<strong>{apps.dial}</strong>{/if}</div>
          {:else if place === "menu"}
            <div class="menu {look}">
              {#if look === "grid"}<h4>{tiles[sel]?.label}</h4>{/if}
              <div class="tiles" data-scroll>
                {#each tiles as x, i (x.id)}
                  {#if look !== "single" || i === sel}
                    <button type="button" tabindex="-1" class:sel={i === sel} aria-label={x.label} onclick={() => run(i)} {@attach reveal(i === sel)}><span class="ic" style:--c={x.col}>{#if x.b}{@html mark(x.b, "k-mk")}{:else if x.pin}<b>{fav(x.pin.url, sim.lang)?.letter ?? "W"}</b>{:else if x.svg}<svg viewBox="0 0 24 24"><path d={x.svg} fill="currentColor" fill-rule="evenodd" /></svg>{:else}<Icon name={x.icon!} size="60%" />{/if}</span>{#if look !== "grid"}<span class="nm">{x.label}</span>{/if}</button>
                  {/if}
                {/each}
              </div>
              {#if look === "single"}<p>{sel + 1}/{tiles.length}</p>{/if}
            </div>
            {#if opts >= 0}<div class="veil" aria-hidden="true"></div><div class="opt"><h5>{t("Опции", "Options")}</h5>{#each optList as o, i (o.label)}<button type="button" tabindex="-1" class:sel={i === opts} onclick={() => pickOpt(i)}>{o.label}</button>{/each}</div>{/if}
          {:else if place === "notices"}
            <div class="pane"><h4>{t("Уведомления", "Notices")}</h4><div class="lst" data-scroll>{#each notes as x, i (x.a + x.b)}<button type="button" tabindex="-1" class:sel={i === sel} onclick={() => run(i)} {@attach reveal(i === sel)}><Icon name={x.icon} size="20px" /><span><b>{x.a}</b><small>{x.b}</small></span></button>{:else}<p>{t("Новых уведомлений нет", "No new notices")}</p>{/each}</div></div>
          {:else if place === "quick"}
            <div class="pane q"><h4>{t("Ярлыки", "Shortcuts")}</h4><div class="qs">{#each quick as x, i (x.label)}<button type="button" tabindex="-1" class:sel={i === sel} class:on={x.on} onclick={() => run(i)}><Icon name={x.icon} size="26px" /><b>{x.label}</b><small>{x.v}</small></button>{/each}</div></div>
          {:else if place === "calc"}
            <div class="pane calc"><h4>{t("Калькулятор", "Calculator")}</h4><div class="out"><small>{a === null ? "" : num(a)} {op}</small><b>{cur}</b></div>
              <div class="ops">{#each [["ArrowUp", "+", "u"], ["ArrowDown", "−", "d"], ["ArrowLeft", "×", "l"], ["ArrowRight", "÷", "r"], ["Enter", "=", "c"]] as [k, l, c] (k)}<button type="button" tabindex="-1" class={c} class:on={op === l} onclick={() => hs.press(k)}>{l}</button>{/each}</div><p>{t("* запятая, # знак", "* point, # sign")}</p></div>
          {:else}
            <div class="pane shoot">{#if album}<h4>{t("Галерея", "Gallery")}</h4><div class="alb">{#each shots as s, i (i)}<span class:sel={i === 0}>{@render scene(s.s, s.z)}<small>{s.at}</small></span>{:else}<p>{t("Снимков пока нет", "No photos yet")}</p>{/each}</div>
              {:else}{@render scene(cs, cz)}<em>{cz}x</em><em class="n">{shots.length}</em>{#if blink}<i class="flash"></i>{/if}{/if}</div>
          {/if}
          {#if !apps.app}<div class="sk" class:over={place === "idle"}><button type="button" tabindex="-1" disabled={!soft[0]} onclick={() => hs.press("SoftLeft")}>{soft[0]}</button><button type="button" tabindex="-1" class="c" disabled={!soft[1]} onclick={() => hs.press("Enter")} aria-label={soft[1] === "grid" ? t("Все приложения", "All apps") : soft[1]}>{#if soft[1] === "grid"}<Icon name="dots-nine" size="18px" />{:else}{soft[1]}{/if}</button><button type="button" tabindex="-1" onclick={() => hs.press("SoftRight")}>{soft[2]}</button></div>{/if}
        </div>
      {/if}
      <div class="dark" class:off={!hs.lit}></div>
    </div>
  </Device>
</Stage>

<style>
  .ph { position: absolute; inset: 0; --body: #2f6a68; }
  .edge { position: absolute; inset: 0; border-radius: 44px 44px 54px 54px; background: linear-gradient(90deg, #173c3b, #4f9390 5%, var(--body) 14% 84%, #5aa09c 95%, #143635); box-shadow: 0 44px 60px -22px rgba(0, 0, 0, .5), 0 12px 22px -8px rgba(0, 0, 0, .3), inset 0 2px 2px rgba(255, 255, 255, .55), inset 0 -5px 8px rgba(0, 0, 0, .3); }
  .front { position: absolute; left: 11px; right: 11px; top: 11px; height: 390px; border-radius: 34px 34px 16px 16px; background: linear-gradient(118deg, rgba(255, 255, 255, .17), rgba(255, 255, 255, .03) 36%, transparent 37%), #0a0c0d; box-shadow: 0 0 0 1px rgba(0, 0, 0, .6), 0 1px 0 1px rgba(255, 255, 255, .22); }
  .ear { position: absolute; left: 50%; top: 28px; width: 46px; height: 5px; margin-left: -23px; border-radius: 4px; background: #23282b; box-shadow: inset 0 1px 2px #000, 0 1px 0 rgba(255, 255, 255, .16); }
  .cam { position: absolute; left: 92px; top: 26px; width: 9px; height: 9px; border-radius: 50%; background: radial-gradient(circle at 35% 35%, #5d7fb0, #0c121c 60%); }
  .beam { position: absolute; left: 50%; top: -3px; width: 30px; height: 6px; margin-left: -15px; border-radius: 4px 4px 0 0; background: #c8d4d3; }
  .torch .beam { background: #fffbe0; box-shadow: 0 -6px 40px 16px rgba(255, 244, 190, .95); } .torch .beam::before { content: ""; position: absolute; left: 50%; bottom: 4px; width: 380px; height: 260px; transform: translateX(-50%); background: radial-gradient(50% 100% at 50% 100%, rgba(255, 246, 200, .75), transparent 75%); pointer-events: none; }
  button { font: inherit; cursor: pointer; border: 0; padding: 0; -webkit-tap-highlight-color: transparent; touch-action: manipulation; }
  .k, .num { color: #eef5f4; background: linear-gradient(180deg, #3b7c79, #255a58); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .35), inset 0 -1px 2px rgba(0, 0, 0, .3), 0 2px 3px rgba(0, 0, 0, .35), 0 0 0 1px rgba(12, 40, 39, .7); }
  .nav { position: absolute; left: 18px; right: 18px; top: 408px; height: 126px; }
  .k { position: absolute; width: 66px; height: 42px; display: grid; place-items: center; } .k svg { width: 25px; height: 25px; fill: currentColor; }
  .soft { top: 2px; } .soft i { width: 20px; height: 3px; border-radius: 2px; background: currentColor; opacity: .9; }
  .soft.l, .call { left: 0; } .soft.r, .end { right: 0; } .call, .end { top: 52px; }
  .soft.l { border-radius: 20px 10px 10px 10px; } .soft.r { border-radius: 10px 20px 10px 10px; } .call { border-radius: 10px 10px 10px 20px; color: #7df0a4; } .end { border-radius: 10px 10px 20px 10px; color: #ff8476; }
  .back { left: 50%; bottom: 0; width: 62px; height: 22px; margin-left: -31px; border-radius: 11px; } .back svg { width: 19px; height: 19px; }
  .pad { position: absolute; left: 50%; top: 0; width: 98px; height: 98px; margin-left: -49px; border-radius: 50%; background: linear-gradient(160deg, #4b918d, #1e4f4d); box-shadow: 0 3px 5px rgba(0, 0, 0, .45), inset 0 1px 1px rgba(255, 255, 255, .5), 0 0 0 1px rgba(12, 40, 39, .8); }
  .d { position: absolute; background: transparent; } .d::after { content: ""; position: absolute; left: 50%; top: 50%; width: 5px; height: 5px; margin: -2.5px; border-radius: 50%; background: #dff0ee; opacity: .75; }
  .up { left: 24px; right: 24px; top: 0; height: 27px; } .dn { left: 24px; right: 24px; bottom: 0; height: 27px; } .lf { left: 0; width: 27px; top: 22px; bottom: 22px; } .rt { right: 0; width: 27px; top: 22px; bottom: 22px; }
  .ok { position: absolute; inset: 27px; border-radius: 50%; background: radial-gradient(80% 80% at 35% 22%, #cfe9e6, #6fa9a5 80%); box-shadow: 0 0 0 2px rgba(10, 34, 33, .6), inset 0 1px 1px #fff; }
  .keys { position: absolute; left: 22px; right: 22px; top: 546px; height: 142px; display: grid; grid-template: repeat(4, 1fr) / repeat(3, 1fr); gap: 5px 8px; }
  .num { display: flex; align-items: center; justify-content: center; gap: 7px; border-radius: 12px; } .num:nth-child(10) { border-radius: 12px 12px 12px 26px; } .num:nth-child(12) { border-radius: 12px 12px 26px 12px; }
  .num b { font: 600 19px/1 "OP Open", system-ui, sans-serif; min-width: 13px; text-align: right; } .num small { font: 600 10px/1 "OP Open", system-ui, sans-serif; opacity: .8; min-width: 26px; text-align: left; }
  [data-down] { filter: brightness(1.4); transform: translateY(1px); } .pad [data-down] { transform: none; background: radial-gradient(closest-side, rgba(255, 255, 255, .4), transparent); } .pad .ok[data-down] { background: #57908c; }

  .lcd { position: absolute; inset: 0; background: #000; color: #fff; font: 14px/1.25 "OP Open", "Open Sans", sans-serif; user-select: none; -webkit-user-select: none; --a-font: 14px/1.25 "OP Open", sans-serif; --a-h: #320374; --a-h-pad: 5px 8px; --a-row: 48px; --a-sel: #6f3cff; --a-s: #f2f2f2; --a-s-ink: #202020; --a-s-h: 30px; --a-ink: #202020; }
  .st { position: absolute; left: 0; right: 0; top: 0; z-index: 40; display: flex; align-items: center; gap: 5px; height: 26px; padding: 0 7px; background: #1b1b1f; font-size: 13px; pointer-events: none; } .st.over { background: transparent; } .st em { font: 700 10px/1 inherit; font-style: normal; font-size: 10px; } .st b { font-weight: 600; } .sp { flex: 1; }
  .sig { display: flex; align-items: flex-end; gap: 1px; height: 10px; } .sig i { width: 2.5px; height: 3px; background: #fff; } .sig i:nth-child(2) { height: 5px; } .sig i:nth-child(3) { height: 7.5px; } .sig i:nth-child(4) { height: 10px; }
  .bat { width: 8px; height: 12px; border: 1px solid #fff; border-radius: 1px; padding: 1px; display: flex; align-items: flex-end; } .bat i { width: 100%; height: 80%; background: #fff; }
  .app { position: absolute; inset: 26px 0 0; } .home { position: absolute; inset: 0; z-index: 30; padding-top: 26px; background: var(--wall); } .home > div:not(.sk, .opt, .veil) { position: absolute; inset: 26px 0 30px; } .home > .full.full { bottom: 0; }
  .home button { color: inherit; cursor: default; } .home h4 { margin: 0; height: 28px; font: 600 15px/28px "OP Open", sans-serif; text-align: center; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; padding: 0 8px; }
  .idle { display: flex; flex-direction: column; align-items: center; padding-top: 26px; text-shadow: 0 1px 4px rgba(0, 0, 0, .55); } .idle b { font: 300 62px/1 "OP Open", sans-serif; letter-spacing: -2px; } .idle > span { margin-top: 5px; font-size: 14px; } .idle > span::first-letter { text-transform: uppercase; } .idle button { margin-top: 12px; display: flex; align-items: center; gap: 4px; padding: 3px 10px; border-radius: 12px; background: rgba(0, 0, 0, .4); } .idle strong { position: absolute; inset: auto 0 0; padding: 6px 10px; background: #fff; color: #202020; font: 400 26px/1.1 "OP Open", sans-serif; text-align: right; text-shadow: none; overflow-wrap: anywhere; }
  .menu { display: flex; flex-direction: column; background: rgba(14, 12, 24, .72); } .tiles { position: relative; flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; }
  .ic { position: relative; flex: none; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 14px; background: linear-gradient(rgba(255, 255, 255, .22), transparent), var(--c); color: #fff; overflow: hidden; } .ic svg { width: 60%; height: 60%; } .ic b { font: 700 24px/1 "OP Open", sans-serif; } .ic :global(.k-mk) { position: absolute; inset: 0; width: 100%; height: 100%; --s: 52px; border-radius: inherit; }
  .grid .tiles { display: grid; grid-template-columns: repeat(3, 1fr); align-content: start; } .grid .tiles button { display: grid; place-items: center; height: 72px; background: transparent; border-radius: 12px; } .grid .sel { background: rgba(255, 255, 255, .28); } .grid .sel .ic { transform: scale(1.08); }
  .list .tiles button { display: flex; align-items: center; gap: 12px; width: 100%; height: 54px; padding: 0 10px; background: #fff; color: #202020; text-align: left; border-bottom: 1px solid #e4e4e8; } .list .ic { width: 38px; height: 38px; border-radius: 10px; } .list .ic :global(.k-mk) { --s: 38px; } .list .sel.sel { background: #6f3cff; color: #fff; } .nm { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 16px; }
  .single .tiles { display: grid; place-items: center; } .single button { display: grid; justify-items: center; gap: 12px; width: 220px; background: transparent; } .single .ic { width: 118px; height: 118px; border-radius: 30px; } .single .ic :global(.k-mk) { --s: 118px; } .single .ic b { font-size: 54px; } .single .nm { max-width: 100%; font-size: 20px; } .single p { margin: 0 0 6px; text-align: center; opacity: .7; font-size: 12px; }
  .veil { position: absolute; inset: 0; background: rgba(0, 0, 0, .5); } .opt { position: absolute; left: 0; right: 0; bottom: 30px; background: #fff; color: #202020; } .opt h5, .opt button { display: block; width: 100%; margin: 0; } .opt h5 { height: 28px; font: 600 14px/28px "OP Open", sans-serif; text-align: center; background: #dcdce0; } .opt button { height: 38px; padding: 0 10px; background: transparent; text-align: left; font-size: 16px; } .opt .sel { background: #6f3cff; color: #fff; }
  .pane { display: flex; flex-direction: column; background: #f5f5f7; color: #202020; } .pane h4 { flex: none; background: #320374; color: #fff; } .pane p { margin: 0; padding: 18px 12px; text-align: center; color: #6b6b75; }
  .lst { flex: 1; min-height: 0; overflow-y: auto; scrollbar-width: none; position: relative; } .lst button { display: flex; align-items: center; gap: 10px; width: 100%; min-height: 54px; padding: 4px 10px; background: #fff; border-bottom: 1px solid #e4e4e8; text-align: left; } .lst span { min-width: 0; display: grid; } .lst b, .lst small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .lst b { font-weight: 600; font-size: 15px; } .lst small { font-size: 12.5px; opacity: .8; } .lst .sel { background: #6f3cff; color: #fff; }
  .q.q { background: rgba(14, 12, 24, .82); color: #fff; } .qs { flex: 1; display: grid; grid-template: 1fr 1fr / 1fr 1fr; gap: 6px; padding: 8px; } .qs button { display: grid; align-content: center; justify-items: center; gap: 3px; border: 2px solid transparent; border-radius: 12px; background: rgba(255, 255, 255, .13); } .qs b { font-weight: 600; font-size: 13px; } .qs small { min-height: 1.2em; font-size: 11.5px; opacity: .85; } .qs .on { background: #6f3cff; } .qs .sel { border-color: #fff; }
  .out { flex: none; display: grid; justify-items: end; padding: 8px 12px 6px; background: #fff; border-bottom: 1px solid #dcdce0; } .out small { min-height: 18px; color: #6b6b75; } .out b { font: 300 34px/1.1 "OP Open", sans-serif; } .ops { position: relative; width: 126px; height: 108px; margin: 8px auto 0; } .ops button { position: absolute; width: 38px; height: 34px; border-radius: 8px; background: #e2dcfa; color: #320374; font-size: 21px; } .ops .u { left: 44px; top: 0; } .ops .d { left: 44px; top: 74px; } .ops .d::after { display: none; } .ops .l { left: 0; top: 37px; } .ops .r { right: 0; top: 37px; } .ops .c, .ops .on { background: #6f3cff; color: #fff; } .ops .c { left: 44px; top: 37px; } .calc p { padding: 4px; font-size: 12px; }
  .scene { position: relative; display: grid; place-items: center; width: 100%; height: 100%; overflow: hidden; } .scene svg { width: 62%; transition: transform .2s; } .shoot em { position: absolute; left: 10px; top: 8px; padding: 1px 8px; border-radius: 9px; background: rgba(0, 0, 0, .5); color: #fff; font-style: normal; font-size: 12px; } .shoot .n { left: auto; right: 10px; } .flash { position: absolute; inset: 0; background: #fff; }
  .alb { display: grid; grid-template-columns: repeat(3, 1fr); gap: 4px; padding: 4px; } .alb > span { position: relative; height: 70px; border: 2px solid transparent; } .alb > .sel { border-color: #6f3cff; } .alb small { position: absolute; left: 2px; bottom: 1px; font-size: 10px; color: #fff; text-shadow: 0 1px 2px #000; } .alb p { grid-column: 1 / -1; }
  .sk { position: absolute; left: 0; right: 0; bottom: 0; display: grid; grid-template-columns: 1fr 1fr 1fr; align-items: center; height: 30px; background: #f2f2f2; color: #202020; } .sk.over { background: rgba(0, 0, 0, .35); color: #fff; } .sk button { height: 30px; padding: 0 7px; background: transparent; text-align: left; font-size: 13px; font-weight: 600; white-space: nowrap; overflow: hidden; } .sk button:last-child { text-align: right; } .sk .c { padding: 0; text-align: center; font-weight: 700; display: grid; place-items: center; }
  .dark { position: absolute; inset: 0; z-index: 60; background: #050607; opacity: 0; pointer-events: none; transition: opacity .25s; } .dark.off { opacity: .95; }
</style>
