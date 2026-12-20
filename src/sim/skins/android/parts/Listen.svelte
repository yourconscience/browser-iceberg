<!--
  "Listen to this page": a player that goes through the page's text block by block and shows the line
  it is on. With the site's sounds on it speaks with the system voice; otherwise it keeps reading pace.
-->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { prefs } from "$lib/prefs.svelte";
  import { readPage } from "$sim/skins/distinct/kit";
  import type { Mob } from "./mob.svelte";
  let { m }: { m: Mob<any> } = $props();
  const sim = $derived(m.sim);
  const o = $derived(readPage(sim));
  let i = $state(0);
  let on = $state(true);
  let speed = $state(1);
  let timer: ReturnType<typeof setTimeout> | undefined;
  function hush() { clearTimeout(timer); try { speechSynthesis?.cancel(); } catch { /* none */ } }
  $effect(() => {
    if (!on || !o.blocks.length) return;
    const text = o.blocks[Math.min(i, o.blocks.length - 1)].text;
    const next = () => { if (i < o.blocks.length - 1) i++; else on = false; };
    if (prefs.sound && "speechSynthesis" in window) {
      const u = new SpeechSynthesisUtterance(text);
      u.lang = (sim.pageLang ?? sim.lang) === "ru" ? "ru-RU" : "en-GB";
      u.rate = speed;
      u.onend = next;
      speechSynthesis.speak(u);
    } else timer = setTimeout(next, Math.max(900, text.split(/\s+/).length * 330) / speed);
    return hush;
  });
  $effect(() => { if (!m.page) m.listen = false; });
  const SPEEDS = [1, 1.25, 1.5, 2, 0.75];
</script>

<div class="pl" role="region" aria-label={m.t("Прослушивание страницы", "Listening to the page")}>
  <p>{o.blocks[i]?.text ?? ""}</p>
  <div class="bar"><i style:width="{((i + 1) / Math.max(1, o.blocks.length)) * 100}%"></i></div>
  <div class="c">
    <span class="t"><b>{m.title()}</b><small>{i + 1} / {o.blocks.length}{prefs.sound ? "" : m.t(" · звук сайта выключен", " · site sound is off")}</small></span>
    <button class="ib sp" onclick={() => (speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length])} aria-label={m.t("Скорость", "Speed")}>{speed}x</button>
    <button class="ib" disabled={i === 0} onclick={() => i--} aria-label={m.t("Назад по тексту", "Previous line")}><Icon name="skip-back" /></button>
    <button class="ib pri" onclick={() => { if (!on && i >= o.blocks.length - 1) i = 0; on = !on; }} aria-label={on ? m.t("Пауза", "Pause") : m.t("Играть", "Play")}><Icon name={on ? "pause" : "play"} /></button>
    <button class="ib" disabled={i >= o.blocks.length - 1} onclick={() => i++} aria-label={m.t("Вперёд по тексту", "Next line")}><Icon name="skip-forward" /></button>
    <button class="ib" onclick={() => (m.listen = false)} aria-label={m.t("Закрыть плеер", "Close player")}><Icon name="x" /></button>
  </div>
</div>

<style>
  .pl { flex: none; position: relative; z-index: 6; margin: 0 8px 8px; padding: 10px 8px 4px 14px; border-radius: 20px; background: var(--a-surf2); box-shadow: 0 6px 24px -10px rgba(0, 0, 0, .5); animation: an-up .25s; }
  p { margin: 0 6px 8px 0; font-size: 14px; line-height: 1.4; max-height: 2.8em; overflow: hidden; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; }
  .bar { height: 3px; margin-right: 6px; border-radius: 2px; background: var(--a-line); } .bar i { display: block; height: 100%; border-radius: 2px; background: var(--a-acc); transition: width .3s; }
  .c { display: flex; align-items: center; }
  .t { flex: 1; min-width: 0; display: grid; } .t b, .t small { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .t b { font-weight: 500; font-size: 14px; } .t small { font-size: 12px; color: var(--a-mut); }
  .c .ib { width: 40px; } .sp { font-size: 13px; font-weight: 600; }
  .c .pri { background: var(--a-acc); color: var(--a-onacc); width: 44px; }
</style>
