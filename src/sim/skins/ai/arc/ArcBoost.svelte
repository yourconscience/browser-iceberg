<!-- The Boost editor: colours, fonts, Zap and code for one site. Changes apply to the page live. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { tr } from "$lib/prefs.svelte";
  import { FONTS, type Boost } from "./boost";

  interface Props { boost: Boost; host: string; page: string; zapping: boolean; onzap: () => void; ondelete: () => void; onclose: () => void }
  let { boost = $bindable(), host, page, zapping, onzap, ondelete, onclose }: Props = $props();
  let tab = $state<"look" | "code">("look");
  const zaps = $derived(Object.values(boost.zaps).reduce((n, l) => n + l.length, 0));
  const here = $derived(boost.zaps[page]?.length ?? 0);
</script>

<div class="bz" role="dialog" aria-label={tr("Буст", "Boost")}>
  <header>
    <span class="bz-ic"><Icon name="paint-brush" /></span>
    <div class="bz-tt"><b>{tr("Буст", "Boost")}</b><small>{host}</small></div>
    <label class="sw" title={boost.on ? tr("Выключить буст", "Turn Boost off") : tr("Включить буст", "Turn Boost on")}>
      <input type="checkbox" bind:checked={boost.on} /><span></span>
    </label>
    <button class="x" onclick={onclose} aria-label={tr("Закрыть", "Close")}><Icon name="x" /></button>
  </header>
  <nav class="bz-tabs">
    <button class:on={tab === "look"} onclick={() => (tab = "look")}>{tr("Вид", "Style")}</button>
    <button class:on={tab === "code"} onclick={() => (tab = "code")}><Icon name="code" />{tr("Код", "Code")}</button>
  </nav>
  {#if tab === "look"}
    <section>
      <div class="row"><span class="lbl">{tr("Цвет", "Color")}</span>
        <button class="chip" class:on={boost.hue === null} onclick={() => (boost.hue = null)}>{tr("Как на сайте", "Original")}</button>
        <div class="seg">
          <button class:on={boost.tone === "light"} onclick={() => { boost.tone = "light"; boost.hue ??= 200; }} aria-label={tr("Светлый", "Light")}><Icon name="sun" /></button>
          <button class:on={boost.tone === "dark"} onclick={() => { boost.tone = "dark"; boost.hue ??= 200; }} aria-label={tr("Тёмный", "Dark")}><Icon name="moon" /></button>
        </div>
      </div>
      <input class="hue" type="range" min="0" max="359" value={boost.hue ?? 200} oninput={(e) => (boost.hue = +e.currentTarget.value)} aria-label={tr("Оттенок", "Hue")} />
      <div class="row"><span class="lbl">{tr("Насыщенность", "Intensity")}</span>
        <input class="rng" type="range" min="0" max="100" bind:value={boost.vivid} disabled={boost.hue === null} aria-label={tr("Насыщенность", "Intensity")} />
      </div>
      <div class="lbl top">{tr("Шрифт", "Font")}</div>
      <div class="fonts">
        {#each FONTS as f (f.id)}
          <button class:on={boost.font === f.id} style:font-family={f.stack || null} onclick={() => (boost.font = f.id)}><span>Aa</span><small>{tr(f.ru, f.en)}</small></button>
        {/each}
      </div>
      <div class="row"><span class="lbl">{tr("Размер", "Size")}</span>
        <button class="sq" onclick={() => (boost.size = Math.max(70, boost.size - 10))} aria-label={tr("Мельче", "Smaller")}><Icon name="minus" /></button>
        <b class="pct">{boost.size}%</b>
        <button class="sq" onclick={() => (boost.size = Math.min(160, boost.size + 10))} aria-label={tr("Крупнее", "Larger")}><Icon name="plus" /></button>
      </div>
      <div class="row zap">
        <button class="zapb" class:on={zapping} onclick={onzap}><Icon name="lightning" />{zapping ? tr("Готово", "Done zapping") : tr("Zap: убрать элементы", "Zap elements")}</button>
        {#if zaps}<button class="chip" onclick={() => (boost.zaps = {})}>{tr(`Вернуть все (${zaps})`, `Restore all (${zaps})`)}</button>{/if}
      </div>
      {#if zapping}<p class="hint">{tr("Наведите на элемент страницы и щёлкните: он исчезнет. ", "Hover an element on the page and click it to remove it. ")}{here ? tr(`На этой странице убрано: ${here}.`, `Zapped on this page: ${here}.`) : ""}</p>{/if}
    </section>
  {:else}
    <section>
      <p class="hint">{tr("CSS для этого сайта. Селекторы считаются от страницы: например, h1 { color: tomato }", "CSS for this site. Selectors start at the page: for example h1 { color: tomato }")}</p>
      <textarea bind:value={boost.css} spellcheck="false" placeholder={"h1 {\n  color: tomato;\n}\n.small { display: none; }"} aria-label="CSS"></textarea>
    </section>
  {/if}
  <footer><button class="del" onclick={ondelete}><Icon name="trash" />{tr("Удалить буст", "Delete Boost")}</button></footer>
</div>

<style>
  .bz { position: absolute; right: 14px; top: 14px; z-index: 66; width: 288px; max-height: calc(100% - 28px); overflow: auto; border-radius: 14px; background: var(--bz-bg, rgba(255, 255, 255, .96)); color: var(--bz-ink, #1d1d1f);
    box-shadow: 0 0 0 .5px rgba(0, 0, 0, .15), 0 24px 60px -18px rgba(0, 0, 0, .45); font: 13px/1.3 -apple-system, "SF Pro Text", "Helvetica Neue", system-ui, sans-serif; backdrop-filter: blur(20px); }
  header { display: flex; align-items: center; gap: 10px; padding: 12px 12px 8px; }
  .bz-ic { width: 30px; height: 30px; border-radius: 9px; display: grid; place-items: center; color: #fff; background: linear-gradient(135deg, #ff5f6d, #ffc371); font-size: 16px; }
  .bz-tt { flex: 1; display: grid; }
  .bz-tt small { color: var(--bz-muted, #86868b); }
  .x { border: 0; background: none; color: inherit; width: 28px; height: 28px; border-radius: 7px; display: grid; place-items: center; cursor: pointer; opacity: .7; }
  .x:hover { background: rgba(127, 127, 127, .15); opacity: 1; }
  .sw { position: relative; width: 34px; height: 20px; flex: none; cursor: pointer; }
  .sw input { position: absolute; opacity: 0; inset: 0; margin: 0; cursor: pointer; }
  .sw span { position: absolute; inset: 0; border-radius: 999px; background: rgba(127, 127, 127, .35); transition: background .15s; pointer-events: none; }
  .sw span::after { content: ""; position: absolute; left: 2px; top: 2px; width: 16px; height: 16px; border-radius: 50%; background: #fff; box-shadow: 0 1px 2px rgba(0, 0, 0, .3); transition: transform .15s; }
  .sw input:checked + span { background: #34c759; }
  .sw input:checked + span::after { transform: translateX(14px); }
  .bz-tabs { display: flex; gap: 4px; margin: 0 12px; padding: 3px; border-radius: 9px; background: rgba(127, 127, 127, .12); }
  .bz-tabs button { flex: 1; display: inline-flex; justify-content: center; align-items: center; gap: 5px; border: 0; border-radius: 7px; padding: 5px; background: none; color: inherit; font: inherit; font-weight: 550; cursor: pointer; }
  .bz-tabs button.on { background: var(--bz-bg, #fff); box-shadow: 0 1px 3px rgba(0, 0, 0, .15); }
  section { padding: 10px 12px 4px; display: grid; gap: 10px; }
  .row { display: flex; align-items: center; gap: 8px; }
  .lbl { color: var(--bz-muted, #6e6e73); font-weight: 550; margin-right: auto; }
  .lbl.top { margin: 2px 0 -4px; }
  .chip { border: 1px solid rgba(127, 127, 127, .3); background: none; color: inherit; border-radius: 999px; padding: 3px 9px; font: inherit; font-size: 12px; cursor: pointer; }
  .chip.on { background: #1d1d1f; color: #fff; border-color: #1d1d1f; }
  .seg { display: flex; padding: 2px; border-radius: 8px; background: rgba(127, 127, 127, .14); }
  .seg button { border: 0; background: none; color: inherit; width: 28px; height: 24px; border-radius: 6px; display: grid; place-items: center; cursor: pointer; }
  .seg button.on { background: var(--bz-bg, #fff); box-shadow: 0 1px 2px rgba(0, 0, 0, .2); }
  .hue { width: 100%; height: 22px; margin: 0; -webkit-appearance: none; appearance: none; border-radius: 999px; background: linear-gradient(90deg, hsl(0 85% 60%), hsl(60 85% 55%), hsl(120 70% 50%), hsl(180 75% 50%), hsl(240 80% 62%), hsl(300 75% 60%), hsl(359 85% 60%)); cursor: pointer; }
  .hue::-webkit-slider-thumb { -webkit-appearance: none; width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 0; box-shadow: 0 0 0 1px rgba(0, 0, 0, .2), 0 2px 5px rgba(0, 0, 0, .35); }
  .hue::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; background: #fff; border: 0; box-shadow: 0 0 0 1px rgba(0, 0, 0, .2), 0 2px 5px rgba(0, 0, 0, .35); }
  .rng { width: 140px; accent-color: #0a64d8; }
  .fonts { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
  .fonts button { display: grid; gap: 2px; padding: 7px 4px; border: 1px solid rgba(127, 127, 127, .25); border-radius: 9px; background: none; color: inherit; cursor: pointer; }
  .fonts button span { font-size: 18px; line-height: 1; }
  .fonts button small { font: 10.5px/1.1 -apple-system, system-ui, sans-serif; color: var(--bz-muted, #86868b); }
  .fonts button.on { border-color: #0a64d8; box-shadow: 0 0 0 1px #0a64d8 inset; }
  .sq { border: 1px solid rgba(127, 127, 127, .3); background: none; color: inherit; width: 28px; height: 26px; border-radius: 7px; display: grid; place-items: center; cursor: pointer; }
  .pct { min-width: 42px; text-align: center; font-variant-numeric: tabular-nums; }
  .zap { flex-wrap: wrap; }
  .zapb { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border: 0; border-radius: 9px; background: rgba(127, 127, 127, .14); color: inherit; font: inherit; font-weight: 600; cursor: pointer; }
  .zapb.on { background: #ff3b30; color: #fff; }
  .hint { margin: 0; color: var(--bz-muted, #6e6e73); font-size: 12px; line-height: 1.4; }
  textarea { width: 100%; min-height: 150px; resize: vertical; border: 1px solid rgba(127, 127, 127, .3); border-radius: 9px; padding: 8px; background: rgba(127, 127, 127, .06); color: inherit; font: 12px/1.45 "JetBrains Mono", "SF Mono", Menlo, monospace; }
  footer { padding: 8px 12px 12px; }
  .del { display: inline-flex; align-items: center; gap: 6px; border: 0; background: none; color: #d70015; font: inherit; cursor: pointer; padding: 4px 0; }
  @media (max-width: 700px) { .bz { left: 8px; right: 8px; width: auto; top: auto; bottom: 8px; max-height: 70%; } }
</style>
