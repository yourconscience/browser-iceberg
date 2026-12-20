<!--
  The Home Screen of iPhone OS 1 and the apps on it that a web museum can make work: Calendar,
  Clock, Calculator, Weather on the Floe, Notes, Settings, plus the other phones of the iceberg.
-->
<script lang="ts" module>
  export type App1 = "calendar" | "clock" | "calc" | "weather" | "notes" | "settings" | "phones";
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS, nameOf } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import IosKeyboard from "./IosKeyboard.svelte";
  import { phoneOf } from "./phone.svelte";
  interface Props { sim: Sim; clock: Date; app: App1 | null; dim: number; onopen: () => void }
  let { sim, clock, app = $bindable(), dim = $bindable(), onopen }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  // svelte-ignore state_referenced_locally
  const phone = phoneOf(sim);
  const loc = $derived(sim.lang === "ru" ? "ru-RU" : "en-US");
  const others = BROWSERS.filter((b) => b.form === "mobile" && b.id !== sim.b.id).sort((a, b) => a.born - b.born);

  // Browsers of the phones people carried then, straight on the Home Screen.
  const era = others.filter((b) => b.sim.year >= 1999 && b.sim.year <= 2008);

  // ---------- Calculator ----------
  let disp = $state("0"), acc = $state<number | null>(null), op = $state<string | null>(null), fresh = $state(true);
  const run = (a: number, b: number, o: string) => (o === "+" ? a + b : o === "−" ? a - b : o === "×" ? a * b : b === 0 ? NaN : a / b);
  const fmt = (n: number) => (Number.isFinite(n) ? String(+n.toPrecision(9)) : T("Ошибка", "Error"));
  function key(k: string) {
    if (/\d/.test(k)) { disp = fresh || disp === "0" ? k : (disp + k).slice(0, 10); fresh = false; }
    else if (k === ".") { if (fresh) { disp = "0."; fresh = false; } else if (!disp.includes(".")) disp += "."; }
    else if (k === "C") { disp = "0"; acc = null; op = null; fresh = true; }
    else if (k === "±") disp = fmt(-parseFloat(disp) || 0);
    else if (k === "√") { disp = fmt(Math.sqrt(parseFloat(disp))); fresh = true; }
    else { const v = parseFloat(disp); acc = op && acc !== null && !fresh ? run(acc, v, op) : v; disp = fmt(acc); op = k === "=" ? null : k; fresh = true; }
  }
  // ---------- Calendar: opens on the month the iPhone went on sale ----------
  let ym = $state([2007, 5]), day = $state(29);
  const DAYS: Record<string, [string, string]> = { "2007-5-29": ["iPhone поступает в продажу", "The iPhone goes on sale"] };
  const first = $derived((new Date(ym[0], ym[1], 1).getDay() + 6) % 7);
  const len = $derived(new Date(ym[0], ym[1] + 1, 0).getDate());
  function month(d: number) { const n = new Date(ym[0], ym[1] + d, 1); ym = [n.getFullYear(), n.getMonth()]; day = 1; }
  // ---------- Clock, Weather ----------
  const CITIES = $derived<[string, string][]>([[T("Купертино", "Cupertino"), "America/Los_Angeles"], [T("Женева", "Geneva"), "Europe/Zurich"], [T("Тбилиси", "Tbilisi"), "Asia/Tbilisi"], [T("Токио", "Tokyo"), "Asia/Tokyo"]]);
  const at = (tz: string) => { const [h, m] = clock.toLocaleTimeString("en-GB", { timeZone: tz, hour: "2-digit", minute: "2-digit" }).split(":").map(Number); return { h, m, t: clock.toLocaleTimeString(loc, { timeZone: tz, hour: "numeric", minute: "2-digit" }) }; };
  let far = $state(false);
  const deg = (c: number) => `${Math.round(far ? c * 1.8 + 32 : c)}°`.replace("-", "−");
  const WEEK: [number, number, string][] = [[-12, -19, "cloud"], [-9, -17, "sun"], [-7, -15, "sun"], [-11, -18, "cloud"], [-14, -22, "cloud"], [-10, -16, "sun"]];
  // ---------- Notes ----------
  let sel = $state<number | null>(null);
  const note = $derived(phone.notes.find((n) => n.id === sel));
  let typing = $state(false);
</script>

{#snippet ic(id: App1 | "safari" | "map", label: string)}
  <button class="i" onclick={() => { if (id === "safari") onopen(); else if (id === "map") sim.exit(); else app = id; }}><span class="q {id}">
    {#if id === "calendar"}<b>{new Date().toLocaleDateString(loc, { weekday: "short" })}</b><em>{clock.getDate()}</em>
    {:else if id === "clock"}<i class="fc"><u style:transform="rotate({clock.getHours() * 30 + clock.getMinutes() / 2}deg)"></u><u class="m" style:transform="rotate({clock.getMinutes() * 6}deg)"></u></i>
    {:else if id === "calc"}<s>+</s><s>−</s><s>×</s><s class="o">=</s>
    {:else if id === "weather"}<Icon name="sun" size="34px" /><small>{deg(-12)}</small>
    {:else if id === "safari"}<Icon name="compass" size="42px" />
    {:else if id === "settings"}<Icon name="gear-six" size="42px" />
    {:else if id === "phones"}<Icon name="device-mobile" size="38px" />
    {:else if id === "map"}<Icon name="iceberg" size="36px" />{/if}
  </span><small>{label}</small></button>
{/snippet}
{#snippet bar(title: string, back: () => void, label?: string)}
  <header><button class="bk" onclick={back}>{label ?? T("Домой", "Home")}</button><b>{title}</b><span></span></header>
{/snippet}

<div class="hs">
  <div class="g">{@render ic("calendar", T("Календарь", "Calendar"))}{@render ic("clock", T("Часы", "Clock"))}{@render ic("calc", T("Калькулятор", "Calculator"))}{@render ic("weather", T("Погода", "Weather"))}{@render ic("notes", T("Заметки", "Notes"))}{#each era as b (b.id)}<button class="i" onclick={() => (location.hash = "#/run/" + b.id)}><span class="q bz" style:background={b.mk[0]} style:color={b.mk[1]}>{b.mk[2]}</span><small>{nameOf(b, sim.lang).replace(/ \(.*/, "")}</small></button>{/each}</div>
  <div class="d">{@render ic("phones", T("Телефоны", "Phones"))}{@render ic("map", T("Айсберг", "Iceberg"))}{@render ic("safari", "Safari")}{@render ic("settings", T("Настройки", "Settings"))}</div>
  {#if app}
    <div class="a {app}">
      {#if app === "calc"}
        <output>{disp}</output>
        <div class="ks">{#each ["C", "±", "√", "÷", "7", "8", "9", "×", "4", "5", "6", "−", "1", "2", "3", "+", "0", ".", "="] as k (k)}<button class:o={/[÷×−+=]/.test(k)} class:f={/[C±√]/.test(k)} class:z={k === "0"} class:on={op === k} onclick={() => key(k)}>{k}</button>{/each}</div>
      {:else if app === "calendar"}
        {@render bar(T("Календарь", "Calendar"), () => (app = null))}
        <div class="mo"><button onclick={() => month(-1)} aria-label={T("Прошлый месяц", "Previous month")}><Icon name="caret-left" size="18px" /></button><b>{new Date(ym[0], ym[1], 1).toLocaleDateString(loc, { month: "long", year: "numeric" })}</b><button onclick={() => month(1)} aria-label={T("Следующий месяц", "Next month")}><Icon name="caret-right" size="18px" /></button></div>
        <div class="cg">{#each { length: first } as _, i (i)}<span></span>{/each}{#each { length: len } as _, i (i)}<button class:on={day === i + 1} onclick={() => (day = i + 1)}>{i + 1}{#if DAYS[`${ym[0]}-${ym[1]}-${i + 1}`]}<i></i>{/if}</button>{/each}</div>
        <div class="ev">{DAYS[`${ym[0]}-${ym[1]}-${day}`]?.[sim.lang === "ru" ? 0 : 1] ?? T("Событий нет", "No events")}</div>
      {:else if app === "clock"}
        {@render bar(T("Мировые часы", "World Clock"), () => (app = null))}
        <ul class="cl">{#each CITIES as [n, tz] (tz)}{@const c = at(tz)}<li><i class="fc" class:nt={c.h < 6 || c.h > 18}><u style:transform="rotate({c.h * 30 + c.m / 2}deg)"></u><u class="m" style:transform="rotate({c.m * 6}deg)"></u></i><b>{n}</b><span>{c.t}</span></li>{/each}</ul>
      {:else if app === "weather"}
        <div class="wx"><header><b>{T("Льдина", "The Floe")}</b><strong>{deg(-12)}</strong></header>{#each WEEK as [hi, lo, w], i (i)}<p><span>{new Date(+clock + i * 864e5).toLocaleDateString(loc, { weekday: "long" })}</span><Icon name={w} size="26px" /><b>{deg(hi)}</b><em>{deg(lo)}</em></p>{/each}</div>
        <div class="wf"><button onclick={() => (app = null)}>{T("Домой", "Home")}</button><button onclick={() => (far = !far)}>{far ? "°C" : "°F"}</button></div>
      {:else if app === "notes"}
        {#if note}
          {@render bar(note.text.split("\n")[0].slice(0, 14) || T("Заметка", "New Note"), () => { sel = null; typing = false; }, T("Заметки", "Notes"))}
          <textarea inputmode="none" bind:value={note.text} oninput={() => phone.saveNotes()} onfocus={() => (typing = true)} onblur={() => (typing = false)} aria-label={T("Текст заметки", "Note text")} spellcheck="false"></textarea>
          <footer><button onclick={() => { phone.notes = phone.notes.filter((n) => n.id !== sel); phone.saveNotes(); sel = null; }} aria-label={T("Удалить", "Delete")}><Icon name="trash" size="22px" /></button></footer>
          {#if typing}<IosKeyboard look="i1" go={T("Ввод", "return")} />{/if}
        {:else}
          {@render bar(T("Заметки", "Notes"), () => (app = null))}
          <div class="nl">{#each phone.notes as n (n.id)}<button onclick={() => (sel = n.id)}>{n.text.split("\n")[0] || T("Новая заметка", "New Note")}<Icon name="caret-right" size="13px" /></button>{/each}<button class="nw" onclick={() => (sel = phone.addNote(""))}><Icon name="plus" size="17px" /> {T("Новая заметка", "New note")}</button></div>
        {/if}
      {:else if app === "phones"}
        {@render bar(T("Телефоны", "Phones"), () => (app = null))}
        <div class="tb">{#each others as b (b.id)}<button onclick={() => (location.hash = "#/run/" + b.id)}><i style:background={b.mk[0]} style:color={b.mk[1]}>{b.mk[2]}</i><span>{nameOf(b, sim.lang)}</span><em>{b.born}</em></button>{/each}</div>
      {:else}
        {@render bar(T("Настройки", "Settings"), () => (app = null))}
        <div class="gr">
          <section><div><span>{T("Звуки", "Sounds")}</span><button class="sw" role="switch" aria-checked={prefs.sound} aria-label={T("Звуки", "Sounds")} onclick={() => prefs.setSound(!prefs.sound)}><b>{T("ВКЛ", "ON")}</b><em>{T("ВЫКЛ", "OFF")}</em></button></div><div><Icon name="sun" size="18px" /><input type="range" min=".35" max="1" step=".01" bind:value={dim} aria-label={T("Яркость", "Brightness")} /></div></section>
          <h4>Safari</h4>
          <section>
            <div><span>{T("Картинки", "Images")}</span><button class="sw" role="switch" aria-checked={sim.caps.img === 1} aria-label={T("Картинки", "Images")} onclick={() => sim.setCap("img", sim.caps.img !== 1)}><b>{T("ВКЛ", "ON")}</b><em>{T("ВЫКЛ", "OFF")}</em></button></div>
            <div><span>JavaScript</span><button class="sw" role="switch" aria-checked={sim.caps.js === 1} aria-label="JavaScript" onclick={() => sim.setCap("js", sim.caps.js !== 1)}><b>{T("ВКЛ", "ON")}</b><em>{T("ВЫКЛ", "OFF")}</em></button></div>
            <button class="rw" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}>{sim.visits.length ? T("Стереть историю", "Clear History") : T("История пуста", "History is empty")}</button>
          </section>
          <h4>{T("Язык", "Language")}</h4>
          <section><button class="rw ck" onclick={() => prefs.setLang("en")}>English{#if sim.lang === "en"}<Icon name="check" size="18px" />{/if}</button><button class="rw ck" onclick={() => prefs.setLang("ru")}>Русский{#if sim.lang === "ru"}<Icon name="check" size="18px" />{/if}</button></section>
        </div>
      {/if}
    </div>
  {/if}
</div>

<style>
  @font-face { font-family: "IosArimo"; src: url(/fonts/ui/arimo-wght.woff2) format("woff2"); font-weight: 400 700; font-display: swap; }
  .hs { position: absolute; inset: 0; background: #000; color: #fff; font: 17px/1.25 Helvetica, "IosArimo", Arial, sans-serif; } .hs button { font: inherit; color: inherit; cursor: pointer; }
  .g { display: grid; grid-template-columns: repeat(4, 1fr); gap: 16px 0; padding: 12px 8px; } .d { position: absolute; inset: auto 0 0; height: 92px; display: grid; grid-template-columns: repeat(4, 1fr); align-items: center; padding: 6px 8px 0; background: linear-gradient(#5c5f64, #33353a 48%, #202225 50%, #3b3d42); border-top: 1px solid #7b7e83; }
  .i { display: grid; justify-items: center; gap: 4px; padding: 0; border: 0; background: none; } .i > small { font-size: 11px; font-weight: 700; max-width: 78px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .i:active .q { filter: brightness(.6); }
  .q { position: relative; width: 57px; height: 57px; border-radius: 11px; overflow: hidden; display: grid; place-items: center; box-shadow: 0 1px 3px rgba(0, 0, 0, .7); } .q::after { content: ""; position: absolute; left: -20%; right: -20%; top: -62%; height: 110%; border-radius: 50%; background: linear-gradient(rgba(255, 255, 255, .75), rgba(255, 255, 255, .16)); }
  .calendar.q { background: linear-gradient(#c93030 0 17px, #fff 17px); grid-template-rows: 17px 1fr; } .calendar b { font-size: 11px; line-height: 17px; } .calendar em { font: 700 34px/1 Helvetica, Arial, sans-serif; color: #222; } .clock.q { background: linear-gradient(#3b3d41, #0a0a0b); } .calc.q { grid-template-columns: 1fr 1fr; gap: 2px; padding: 5px; background: #222; } .calc s { width: 100%; height: 100%; display: grid; place-items: center; border-radius: 3px; background: #5a5d62; text-decoration: none; font-weight: 700; } .calc .o { background: #f08a1d; } .weather.q { background: linear-gradient(#5aa9ee, #1c5fc0); } .weather small { margin-top: -8px; font-weight: 700; font-size: 14px; } .notes.q { background: repeating-linear-gradient(#fdf3a6 0 9px, #d8c97a 9px 10px); border-top: 10px solid #8a5a33; box-sizing: border-box; } .settings.q { background: linear-gradient(#c8ccd2, #777d86); color: #2d3138; } .safari.q { background: linear-gradient(#cfe4fb, #3e86dd 55%, #1a5bb4); } .phones.q { background: linear-gradient(#86e07a, #1f9a27); } .map.q { background: linear-gradient(#ffb48a, #e2572b); }
  .bz { font: 700 21px/1 Helvetica, "IosArimo", Arial, sans-serif; text-shadow: 0 -1px 0 rgba(0, 0, 0, .3); }
  .fc { position: relative; width: 45px; height: 45px; border-radius: 50%; background: #fff; display: block; } .fc u { position: absolute; left: 50%; bottom: 50%; width: 3px; height: 12px; margin-left: -1.5px; background: #111; transform-origin: 50% 100%; } .fc u.m { height: 18px; width: 2px; margin-left: -1px; } .fc.nt { background: #2a2c30; } .fc.nt u { background: #fff; }
  .a { position: absolute; inset: 0; z-index: 2; display: flex; flex-direction: column; background: #fff; color: #000; animation: op .25s ease-out; } @keyframes op { from { transform: scale(.1); opacity: 0; } }
  .a > header, .a :global(header.x) { flex: none; display: grid; grid-template-columns: 84px 1fr 84px; align-items: center; height: 44px; background: linear-gradient(#b2bfd0, #889bb3 50%, #8195ae 50%, #6d84a2); border-bottom: 1px solid #2d3642; color: #fff; text-align: center; text-shadow: 0 -1px 0 rgba(0, 0, 0, .45); } header b { font-size: 19px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .bk { justify-self: start; height: 32px; margin-left: 6px; padding: 0 9px; border: 1px solid #3f5878; border-radius: 6px; background: linear-gradient(#8ba1c0, #5f7da6 50%, #4d6d99 50%, #56749d); font-size: 12px !important; font-weight: 700 !important; color: #fff !important; text-shadow: inherit; box-shadow: 0 1px 0 rgba(255, 255, 255, .35); }
  .calc.a { background: #101113; } output { flex: none; height: 92px; padding: 24px 14px 0; background: linear-gradient(#f3f6ea, #cfd8bd 50%, #c2ccae 50%, #dbe3c9); text-align: right; font: 300 50px/1 Helvetica, "IosArimo", sans-serif; overflow: hidden; } .ks { flex: 1; display: grid; grid-template-columns: repeat(4, 1fr); gap: 7px; padding: 10px; } .ks button { border: 0; border-radius: 50px; background: linear-gradient(#6b6e73, #35373b 50%, #1f2023 50%, #313337); color: #fff; font-size: 27px !important; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .4), 0 1px 2px #000; } .ks .z { grid-column: span 2; } .ks .f { background: linear-gradient(#a08c6c, #65543a 50%, #4d3f29 50%, #5f5036); } .ks .o { background: linear-gradient(#ffc27a, #f4902a 50%, #e57a0b 50%, #f29438); } .ks .on { box-shadow: inset 0 0 0 3px #fff; } .ks button:active { filter: brightness(.7); }
  .mo { flex: none; display: flex; align-items: center; justify-content: space-between; height: 44px; background: linear-gradient(#f5f6f8, #d3d8de); } .mo button { width: 48px; height: 44px; border: 0; background: none; } .mo b::first-letter { text-transform: uppercase; } .cg { display: grid; grid-template-columns: repeat(7, 1fr); } .cg > * { height: 42px; } .cg button { position: relative; border: 0; border-right: 1px solid #a2a8b2; border-bottom: 1px solid #a2a8b2; background: linear-gradient(#e7e9ed, #cfd3d9); font-weight: 700 !important; font-size: 20px !important; color: #3c4a5c; text-shadow: 0 1px 0 #fff; padding: 0; } .cg .on { background: linear-gradient(#5d9bef, #1a66d6); color: #fff; text-shadow: none; } .cg i { position: absolute; left: 50%; bottom: 4px; width: 5px; height: 5px; margin-left: -2px; border-radius: 50%; background: currentColor; } .ev { padding: 12px 14px; font-weight: 700; border-top: 1px solid #a2a8b2; }
  .cl { list-style: none; margin: 0; padding: 0; } .cl li { display: grid; grid-template-columns: 60px 1fr auto; align-items: center; gap: 10px; padding: 12px 12px; border-bottom: 1px solid #d5d8dc; font-size: 20px; } .cl .fc { box-shadow: 0 0 0 2px #444; } .cl b { font-size: 20px; } .cl span { color: #53606f; }
  .weather.a { background: #0d0e10; color: #fff; padding: 14px; } .wx { border-radius: 14px; overflow: hidden; background: linear-gradient(#4f8fe0, #1f53a8); flex: 1; display: flex; flex-direction: column; } .wx header { display: flex; justify-content: space-between; align-items: center; padding: 14px 16px; background: rgba(0, 0, 0, .18); } .wx header b { font-size: 24px; } .wx strong { font: 300 54px/1 Helvetica, "IosArimo", sans-serif; } .wx p { flex: 1; display: grid; grid-template-columns: 1fr 36px 52px 48px; align-items: center; margin: 0; padding: 0 14px; border-top: 1px solid rgba(255, 255, 255, .2); } .wx p span::first-letter { text-transform: uppercase; } .wx em { font-style: normal; opacity: .6; } .wx p b, .wx em { text-align: right; } .wf { display: flex; justify-content: space-between; padding-top: 10px; } .wf button { min-width: 64px; height: 36px; border: 1px solid #555; border-radius: 8px; background: linear-gradient(#55585d, #26282b); font-weight: 700 !important; font-size: 14px !important; }
  .notes.a { background: #fdf6bd; } .notes.a > header { background: linear-gradient(#a87b55, #7a4f2e); } .nl { overflow: auto; } .nl button { display: flex; justify-content: space-between; align-items: center; width: 100%; height: 48px; padding: 0 14px; border: 0; border-bottom: 1px solid #d9cb86; background: none; font-size: 19px !important; font-family: "Marker Felt", "Chalkboard SE", "Comic Neue", Helvetica, sans-serif !important; } .nl .nw { justify-content: flex-start; gap: 8px; color: #8a5a33; } .notes textarea { flex: 1; min-height: 0; padding: 4px 14px; border: 0; outline: 0; resize: none; background: repeating-linear-gradient(transparent 0 27px, #d9cb86 27px 28px) local; font: 20px/28px "Marker Felt", "Chalkboard SE", "Comic Neue", Helvetica, sans-serif; color: #2c2415; } .notes footer { display: grid; place-items: center; height: 46px; background: linear-gradient(#a87b55, #7a4f2e); color: #fff; } .notes footer button { width: 60px; height: 44px; border: 0; background: none; }
  .tb { flex: 1; overflow: auto; scrollbar-width: none; } .tb button { display: grid; grid-template-columns: 34px 1fr auto; align-items: center; gap: 10px; width: 100%; min-height: 48px; padding: 0 12px; border: 0; border-bottom: 1px solid #d5d8dc; background: #fff; font-weight: 700 !important; text-align: left; } .tb button:active { background: #2a6fd6; color: #fff; } .tb i { width: 32px; height: 32px; border-radius: 7px; display: grid; place-items: center; font: 700 12px/1 Helvetica, Arial, sans-serif; } .tb em { font-style: normal; font-weight: 400; color: #53606f; }
  .gr { flex: 1; overflow: auto; scrollbar-width: none; padding: 14px 10px; background: repeating-linear-gradient(90deg, #c5ccd4 0 5px, #cbd2d8 5px 7px); } .gr section { border: 1px solid #a8abae; border-radius: 10px; background: #fff; overflow: hidden; margin-bottom: 14px; } .gr section > * { display: flex; align-items: center; justify-content: space-between; gap: 10px; width: 100%; box-sizing: border-box; min-height: 44px; padding: 0 12px; border: 0; background: none; font-weight: 700 !important; } .gr section > * + * { border-top: 1px solid #c8cacd; } .gr h4 { margin: 0 10px 6px; color: #4c566c; text-shadow: 0 1px 0 #fff; font-size: 17px; } .gr input { flex: 1; accent-color: #2a6fd6; } .rw:not(.ck) { justify-content: center !important; color: #324f85 !important; } .rw:disabled { color: #9aa0a8 !important; } .ck :global(.ic) { color: #324f85; }
  .sw { position: relative; width: 94px; height: 27px; padding: 0; border: 1px solid #8b8f95; border-radius: 5px; background: #fff; overflow: hidden; } .sw::after { content: ""; position: absolute; top: 0; left: 0; width: 40px; height: 25px; border-radius: 4px; background: linear-gradient(#fafafa, #d3d5d8); box-shadow: 0 0 2px rgba(0, 0, 0, .6); transition: left .18s; } .sw[aria-checked="true"] { background: linear-gradient(#2e6bd0, #6ea2f2); } .sw[aria-checked="true"]::after { left: 52px; } .sw b, .sw em { position: absolute; top: 3px; font: 700 14px/19px Helvetica, "IosArimo", Arial, sans-serif; } .sw b { left: 10px; color: #fff; } .sw em { right: 6px; color: #7a7f86; } .sw[aria-checked="false"] b, .sw[aria-checked="true"] em { visibility: hidden; }
</style>
