<!-- Advertising of the .ice web: what a page looks like when nothing blocks it. Blockers remove it. -->
<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { hash } from "$sim/skins/distinct/kit";
  import type { Mob } from "./mob.svelte";
  let { m, cookies = true }: { m: Mob<any>; cookies?: boolean } = $props();
  const L = (ru: string, en: string) => m.t(ru, en);
  const ADS: [string, string, string, string, string, string][] = [
    ["Льдина Экспресс", "Ice Express", "Лёд за пять минут. Первая глыба бесплатно", "Ice in five minutes. First block is free", "shopping-cart", "#0f7bb8"],
    ["Банк Моржа", "Walrus Bank", "Ноль процентов на новое иглу", "Zero percent on a new igloo", "bank", "#6b4bd6"],
    ["Тёплые варежки", "Warm Mittens", "Скидка 70% до конца полярной ночи", "70% off until the polar night ends", "storefront", "#c4452d"],
  ];
  const ad = $derived(ADS[hash(m.url) % ADS.length]);
  let ok = $state<string[]>([]);
  let shut = $state<string[]>([]);
</script>

{#if !shut.includes(m.url)}
  <div class="ad" style:--c={ad[5]}>
    <button class="adb" onclick={() => m.sim.go("search.ice/?q=" + encodeURIComponent(L(ad[0], ad[1])))}>
      <span class="ai"><Icon name={ad[4]} /></span>
      <span class="at"><small>{L("Реклама", "Ad")}</small><b>{L(ad[0], ad[1])}</b><span>{L(ad[2], ad[3])}</span></span>
    </button>
    <button class="ax" onclick={() => (shut = [...shut, m.url])} aria-label={L("Закрыть рекламу", "Close ad")}><Icon name="x" /></button>
  </div>
{/if}
{#if cookies && !ok.includes(m.host)}
  <div class="ck" role="dialog" aria-label={L("Файлы cookie", "Cookies")}>
    <b>{L("Мы ценим вашу приватность", "We value your privacy")}</b>
    <p>{L("Этот сайт и его партнёры хотят запомнить вас с помощью файлов cookie.", "This site and its partners want to remember you with cookies.")}</p>
    <div><button onclick={() => (ok = [...ok, m.host])}>{L("Только нужные", "Essential only")}</button><button class="p" onclick={() => (ok = [...ok, m.host])}>{L("Принять все", "Accept all")}</button></div>
  </div>
{/if}

<style>
  .ad { position: relative; flex: none; display: flex; align-items: center; height: 66px; background: linear-gradient(100deg, var(--c), color-mix(in srgb, var(--c) 55%, #000)); color: #fff; }
  .ad button { border: 0; background: transparent; color: #fff; }
  .adb { flex: 1; min-width: 0; height: 100%; display: flex; align-items: center; gap: 12px; padding: 0 0 0 14px; text-align: left; }
  .ai { flex: none; width: 42px; height: 42px; display: grid; place-items: center; border-radius: 12px; background: rgba(255, 255, 255, .2); font-size: 24px; }
  .at { display: grid; min-width: 0; line-height: 1.2; }
  .at small { font-size: 10px; opacity: .8; }
  .at span { font-size: 12.5px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ax { flex: none; width: 44px; height: 44px; display: grid; place-items: center; font-size: 16px; }
  .ck { position: absolute; left: 10px; right: 10px; bottom: 10px; z-index: 4; padding: 16px; border-radius: 16px; background: #fff; color: #1c1d20; box-shadow: 0 12px 40px -8px rgba(0, 0, 0, .5); font-size: 14px; animation: an-up .3s; }
  .ck p { margin: 4px 0 12px; color: #555; }
  .ck div { display: flex; gap: 8px; }
  .ck button { flex: 1; min-height: 42px; border: 1px solid #c9ccd2; border-radius: 10px; background: #fff; color: #1c1d20; font-weight: 500; }
  .ck button.p { background: #1c6b3c; border-color: #1c6b3c; color: #fff; }
</style>
