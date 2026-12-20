<!-- Reader View: the page as clean text, with type, theme and Listen (real speech synthesis). -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { readable, hostOf } from "../gecko.svelte";
  import GkIcon from "./GkIcon.svelte";
  let { gk, classic = false }: { gk: Gk; classic?: boolean } = $props();
  const sim = gk.sim;
  const T = (ru: string, en: string) => gk.t(ru, en);

  type RP = { font: "sans" | "serif"; size: number; width: number; lh: number; theme: "light" | "sepia" | "dark" | "contrast" | "gray" };
  let rp = $state<RP>(sim.getState<RP>("gk.reader", { font: "sans", size: 4, width: 3, lh: 3, theme: "light" }));
  $effect(() => sim.setState("gk.reader", $state.snapshot(rp)));
  let pop = $state<"type" | "theme" | null>(null);
  let listen = $state(false);
  let speaking = $state<"idle" | "play" | "pause">("idle");
  let rate = $state(1);

  const doc = $derived(readable(sim.page?.html ?? ""));
  const title = $derived(doc.title || sim.tab?.title || "");
  const mins = $derived([Math.max(1, Math.round(doc.words / 240)), Math.max(1, Math.ceil(doc.words / 170))]);
  const canSpeak = typeof speechSynthesis !== "undefined";
  const THEMES = $derived([["light", T("Светлая", "Light")], ["sepia", T("Сепия", "Sepia")], ["dark", T("Тёмная", "Dark")], ["contrast", T("Контрастная", "Contrast")], ["gray", T("Серая", "Gray")]] as const);

  function speak() {
    if (!canSpeak) return;
    if (speaking === "pause") { speechSynthesis.resume(); speaking = "play"; return; }
    if (speaking === "play") { speechSynthesis.pause(); speaking = "pause"; return; }
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance([title, ...doc.blocks.map((b) => b.text)].join(". "));
    u.lang = (sim.pageLang ?? sim.lang) === "ru" ? "ru-RU" : "en-GB";
    u.rate = rate;
    u.onend = () => (speaking = "idle");
    speechSynthesis.speak(u);
    speaking = "play";
  }
  function stopSpeech() { if (canSpeak) speechSynthesis.cancel(); speaking = "idle"; }
  $effect(() => () => { if (canSpeak) speechSynthesis.cancel(); });
  const clamp = (v: number) => Math.min(9, Math.max(1, v));
</script>

<div class="rd th-{rp.theme}" class:serif={rp.font === "serif"} class:classic style:--rd-size="{13 + rp.size * 2}px" style:--rd-w="{26 + rp.width * 6}em" style:--rd-lh={1.2 + rp.lh * 0.12}>
  <div class="rd-bar" role="toolbar" aria-label={T("Панель вида для чтения", "Reader View toolbar")}>
    <button onclick={() => { stopSpeech(); gk.reader = null; }} title={T("Закрыть вид для чтения", "Close Reader View")} aria-label={T("Закрыть вид для чтения", "Close Reader View")}><GkIcon n="x" size="20px" /></button>
    <button class:on={pop === "type"} onclick={() => (pop = pop === "type" ? null : "type")} title={T("Текст и макет", "Text and layout")} aria-label={T("Текст и макет", "Text and layout")}><GkIcon n="text-aa" size="20px" /></button>
    <button class:on={pop === "theme"} onclick={() => (pop = pop === "theme" ? null : "theme")} title={T("Тема", "Theme")} aria-label={T("Тема", "Theme")}><GkIcon n="palette" size="20px" /></button>
    {#if canSpeak}<button class:on={listen} onclick={() => { listen = !listen; if (!listen) stopSpeech(); }} title={T("Слушать", "Listen")} aria-label={T("Слушать", "Listen")}><GkIcon n="headphones" size="20px" /></button>{/if}
    {#if pop === "type"}
      <div class="rd-pop" role="dialog" aria-label={T("Текст и макет", "Text and layout")}>
        <div class="seg">
          <button class:on={rp.font === "sans"} onclick={() => (rp.font = "sans")}>{T("Без засечек", "Sans-serif")}</button>
          <button class:on={rp.font === "serif"} class="sf" onclick={() => (rp.font = "serif")}>{T("С засечками", "Serif")}</button>
        </div>
        {#each [["size", T("Размер текста", "Text size")], ["width", T("Ширина текста", "Content width")], ["lh", T("Межстрочный интервал", "Line spacing")]] as [k, label] (k)}
          <div class="stp"><span>{label}</span>
            <button onclick={() => (rp[k as "size"] = clamp(rp[k as "size"] - 1))} aria-label="−"><GkIcon n="minus" /></button>
            <b>{rp[k as "size"]}</b>
            <button onclick={() => (rp[k as "size"] = clamp(rp[k as "size"] + 1))} aria-label="+"><GkIcon n="plus" /></button>
          </div>
        {/each}
      </div>
    {:else if pop === "theme"}
      <div class="rd-pop" role="dialog" aria-label={T("Тема", "Theme")}>
        <div class="themes">
          {#each THEMES as [k, label] (k)}
            <button class="tb th-{k}" class:on={rp.theme === k} onclick={() => (rp.theme = k)}>{label}</button>
          {/each}
        </div>
      </div>
    {/if}
  </div>
  {#if listen}
    <div class="rd-tts" role="toolbar" aria-label={T("Слушать", "Listen")}>
      <button class="play" onclick={speak} aria-label={speaking === "play" ? T("Пауза", "Pause") : T("Слушать", "Play")}><GkIcon n={speaking === "play" ? "pause" : "play"} size="20px" /></button>
      <button onclick={stopSpeech} disabled={speaking === "idle"} aria-label={T("Стоп", "Stop")}><GkIcon n="stop" size="18px" /></button>
      <label>{T("Скорость", "Speed")} <input type="range" min="0.5" max="2" step="0.25" bind:value={rate} onchange={() => { if (speaking !== "idle") { stopSpeech(); speak(); } }} /> {rate}×</label>
    </div>
  {/if}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="rd-scroll" onclick={() => (pop = null)}>
    <article>
      <div class="dom">{hostOf(sim.url)}</div>
      <h1>{title}</h1>
      <div class="meta">{mins[0] === mins[1] ? T(`${mins[0]} мин`, `${mins[0]} minute${mins[0] > 1 ? "s" : ""}`) : T(`${mins[0]}–${mins[1]} мин`, `${mins[0]}-${mins[1]} minutes`)}</div>
      <hr />
      {#each doc.blocks as bl, i (i)}
        {#if bl.tag === "h2"}<h2>{bl.text}</h2>{:else if bl.tag === "h3"}<h3>{bl.text}</h3>{:else if bl.tag === "li"}<p class="li">{bl.text}</p>{:else}<p>{bl.text}</p>{/if}
      {/each}
    </article>
  </div>
</div>

<style>
  .rd { position: absolute; inset: 0; display: flex; --bg: #fff; --ink: #15141a; --mut: #5b5b66; --line: #e0e0e6; --link: #0061e0; background: var(--bg); color: var(--ink); }
  .th-sepia { --bg: #f4ecd8; --ink: #5b4636; --mut: #8b7360; --line: #e0d4b8; }
  .th-dark { --bg: #1c1b22; --ink: #eeeeee; --mut: #a7a7b0; --line: #3a3944; }
  .th-contrast { --bg: #000; --ink: #fff; --mut: #ffee32; --line: #fff; }
  .th-gray { --bg: #4a4a52; --ink: #f0f0f4; --mut: #cfcfd8; --line: #63636d; }
  .rd-bar { position: relative; width: 56px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 4px; padding-top: 24px; border-right: 1px solid var(--line); z-index: 2; }
  .rd-bar > button { width: 40px; height: 40px; border-radius: 6px; border: 0; background: transparent; color: var(--ink); display: grid; place-items: center; }
  .rd-bar > button:hover, .rd-bar > button.on { background: color-mix(in srgb, var(--ink) 12%, transparent); }
  .rd-pop { position: absolute; left: 60px; top: 60px; width: 290px; padding: 14px; border-radius: 8px; background: var(--f-panel, #fff); color: var(--f-panel-ink, #15141a); box-shadow: 0 6px 24px rgba(0, 0, 0, .3); display: grid; gap: 12px; font: 13px/1.3 var(--gk-font); }
  .seg { display: flex; gap: 6px; }
  .seg button { flex: 1; height: 36px; border-radius: 6px; border: 1px solid var(--f-panel-line, #ccc); background: transparent; color: inherit; }
  .seg button.sf { font-family: Georgia, "Times New Roman", serif; }
  .seg button.on, .themes button.on { outline: 2px solid var(--f-accent, #0061e0); outline-offset: 1px; }
  .stp { display: flex; align-items: center; gap: 6px; }
  .stp span { flex: 1; }
  .stp button { width: 32px; height: 30px; border-radius: 6px; border: 1px solid var(--f-panel-line, #ccc); background: transparent; color: inherit; display: grid; place-items: center; }
  .stp b { width: 18px; text-align: center; }
  .themes { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 8px; }
  .themes .tb { height: 40px; border-radius: 6px; border: 1px solid var(--line); background: var(--bg); color: var(--ink); font-size: 12px; }
  .rd-tts { position: absolute; left: 66px; top: 12px; z-index: 3; display: flex; align-items: center; gap: 8px; padding: 6px 12px 6px 6px; border-radius: 24px; background: var(--f-panel, #fff); color: var(--f-panel-ink, #15141a); box-shadow: 0 4px 16px rgba(0, 0, 0, .25); font: 12px var(--gk-font); }
  .rd-tts button { width: 36px; height: 36px; border-radius: 18px; border: 0; background: transparent; color: inherit; display: grid; place-items: center; }
  .rd-tts button.play { background: var(--f-accent, #0061e0); color: var(--f-accent-ink, #fff); }
  .rd-tts label { display: flex; align-items: center; gap: 6px; }
  .rd-scroll { flex: 1; overflow: auto; user-select: text; -webkit-user-select: text; }
  article { max-width: var(--rd-w); margin: 0 auto; padding: 40px 32px 80px; font: var(--rd-size)/var(--rd-lh) system-ui, -apple-system, "Segoe UI", sans-serif; }
  .serif article { font-family: Georgia, "Times New Roman", Times, serif; }
  .dom { color: var(--link); font-size: .8em; text-decoration: underline; }
  .th-dark .dom, .th-gray .dom { color: #80ebff; }
  .th-contrast .dom { color: #ffee32; }
  h1 { font-size: 1.6em; line-height: 1.25; margin: 10px 0 8px; }
  h2 { font-size: 1.25em; margin: 1.3em 0 .4em; }
  h3 { font-size: 1.05em; margin: 1.1em 0 .3em; }
  .meta { color: var(--mut); font-size: .85em; }
  hr { border: 0; border-top: 1px solid var(--line); margin: 18px 0 22px; }
  p { margin: 0 0 1em; }
  p.li { padding-left: 1.2em; position: relative; }
  p.li::before { content: "•"; position: absolute; left: .2em; }
  .classic .rd-bar { background: #e8e8e8; }
  @container (max-width: 560px) {
    .rd { flex-direction: column; }
    .rd-bar { width: auto; height: 48px; flex-direction: row; justify-content: center; padding: 0; border-right: 0; border-bottom: 1px solid var(--line); }
    .rd-pop { left: 8px; right: 8px; top: 52px; width: auto; }
    .rd-tts { left: 8px; top: 56px; }
    article { padding: 24px 18px 60px; }
  }
</style>
