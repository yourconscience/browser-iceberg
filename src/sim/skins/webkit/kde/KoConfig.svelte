<!-- Settings > Configure Konqueror: the pages that change something you can see. -->
<script lang="ts" module>
  export interface KoCfg { home: string; underline: boolean; fsize: number; adblock: boolean; filters: string[]; ua: string; isize: number; single: boolean; scrollbig: boolean }
  export const KO_DEFAULTS: KoCfg = { home: "about:konqueror", underline: true, fsize: 100, adblock: false, filters: ["*/counter*", "*banner*"], ua: "Konqueror", isize: 48, single: true, scrollbig: false };
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import KIcon from "./KIcon.svelte";
  import { SHORTCUTS } from "./addr";
  interface Props { sim: Sim; cfg: KoCfg; onchange: (c: KoCfg) => void; onclose: () => void; go: (u: string) => void }
  let { sim, cfg, onchange, onclose, go }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let page = $state("behaviour");
  // svelte-ignore state_referenced_locally
  let d = $state<KoCfg>(JSON.parse(JSON.stringify(cfg)));
  let nf = $state("");
  let changed = $state(false);
  const touch = () => (changed = true);
  const PAGES = $derived<[string, string, string][]>([["behaviour", "folder", T("Поведение", "Behavior")], ["look", "desktop", T("Внешний вид", "Appearance")], ["web", "globe", T("Веб-страницы", "Web Behavior")], ["js", "services", "JavaScript"], ["ads", "stop", T("Фильтры AdBlocK", "AdBlocK Filters")], ["short", "bookmark", T("Веб-сокращения", "Web Shortcuts")], ["ua", "info", T("Идентификация браузера", "Browser Identification")], ["hist", "history", T("Журнал", "History")]]);
  const UAS: [string, string][] = [
    ["Konqueror", "Mozilla/5.0 (compatible; Konqueror/3.5; Linux) KHTML/3.5 (like Gecko)"],
    ["Firefox", "Mozilla/5.0 (X11; U; Linux i686; en-US; rv:1.8) Gecko/2005 Firefox/1.5"],
    ["Internet Explorer", "Mozilla/4.0 (compatible; MSIE 6.0; Windows NT 5.1)"],
    ["Netscape", "Mozilla/4.0 [en] (X11; U; Linux i686)"],
  ];
  const apply = () => { onchange(JSON.parse(JSON.stringify(d))); changed = false; };
</script>

<div class="cf">
  <nav>{#each PAGES as [k, ic, l] (k)}<button class:on={page === k} onclick={() => (page = k)}><KIcon name={ic} size={32} /><span>{l}</span></button>{/each}</nav>
  <div class="pg">
    <h3>{PAGES.find((p) => p[0] === page)![2]}</h3>
    {#if page === "behaviour"}
      <div class="kgrp"><b>{T("Домашняя страница", "Home URL")}</b><input class="kin" bind:value={d.home} oninput={touch} spellcheck="false" />
        <div class="rw"><button class="kbtn" onclick={() => { d.home = "about:konqueror"; touch(); }}>{T("Начальная страница", "Start page")}</button><button class="kbtn" onclick={() => { d.home = "http://home.ice/"; touch(); }}>{T("Льдина", "The Floe")}</button></div></div>
    {:else if page === "look"}
      <div class="kgrp"><b>{T("Размер шрифта страниц", "Page font size")}: {d.fsize}%</b><input type="range" min="70" max="160" step="10" bind:value={d.fsize} oninput={touch} /></div>
      <div class="kgrp"><b>{T("Размер значков", "Icon size")}</b><div class="rw">{#each [32, 48, 64] as s (s)}<label class="kchk"><input type="radio" name="kis" checked={d.isize === s} onchange={() => { d.isize = s; touch(); }} />{s}</label>{/each}</div></div>
    {:else if page === "web"}
      <div class="kgrp"><label class="kchk"><input type="checkbox" checked={sim.caps.img === 1} onchange={() => sim.setCap("img", sim.caps.img !== 1)} />{T("Автоматически загружать изображения", "Automatically load images")}</label><label class="kchk"><input type="checkbox" bind:checked={d.underline} onchange={touch} />{T("Подчёркивать ссылки", "Underline links")}</label></div>
    {:else if page === "js"}
      <div class="kgrp"><label class="kchk"><input type="checkbox" checked={sim.caps.js === 1} onchange={() => sim.setCap("js", sim.caps.js !== 1)} />{T("Включить JavaScript (движок KJS)", "Enable JavaScript (the KJS engine)")}</label><p>{T("Проверьте на странице теста: часы в строке JavaScript остановятся.", "Check it on the rendering test: the clock in the JavaScript row stops.")} <button class="al" onclick={() => { go("test.ice/"); onclose(); }}>test.ice</button></p></div>
    {:else if page === "ads"}
      <label class="kchk"><input type="checkbox" bind:checked={d.adblock} onchange={touch} />{T("Включить фильтры", "Enable filters")}</label>
      <div class="kgrp"><b>{T("Выражения для адресов", "URL expressions to filter")}</b>
        <ul>{#each d.filters as f, i (f + i)}<li><code>{f}</code><button class="kbtn sm" onclick={() => { d.filters.splice(i, 1); touch(); }}>{T("Удалить", "Remove")}</button></li>{/each}</ul>
        <form class="rw" onsubmit={(e) => { e.preventDefault(); if (nf.trim()) { d.filters.push(nf.trim()); nf = ""; touch(); } }}><input class="kin" bind:value={nf} placeholder="*ads*" spellcheck="false" /><button class="kbtn" type="submit">{T("Добавить", "Insert")}</button></form></div>
    {:else if page === "short"}
      <p>{T("Наберите в адресной строке сокращение, двоеточие и запрос.", "Type a shortcut, a colon and your query in the location bar.")}</p>
      <table><thead><tr><th>{T("Сокращение", "Shortcut")}</th><th>{T("Куда ищет", "Name")}</th></tr></thead><tbody>{#each SHORTCUTS as [k, n] (k)}<tr><td><code>{k}:</code></td><td>{T(...n)}</td></tr>{/each}</tbody></table>
      <button class="kbtn" onclick={() => { go("gg:konqueror"); onclose(); }}>{T("Попробовать gg:konqueror", "Try gg:konqueror")}</button>
    {:else if page === "ua"}
      <div class="kgrp"><b>{T("Представляться сайтам как", "Identify to web sites as")}</b>{#each UAS as [k, s] (k)}<label class="kchk"><input type="radio" name="kua" checked={d.ua === k} onchange={() => { d.ua = k; touch(); }} />{k}</label>{#if d.ua === k}<code class="ua">{s}</code>{/if}{/each}</div>
    {:else}
      <div class="kgrp"><b>{T("Адресов в журнале", "URLs in the history")}: {sim.visits.length}</b><button class="kbtn" disabled={!sim.visits.length} onclick={() => (sim.visits = [])}><KIcon name="trash" size={18} />{T("Очистить журнал", "Clear History")}</button></div>
    {/if}
  </div>
</div>
<div class="ft"><button class="kbtn" onclick={() => { d = { ...KO_DEFAULTS }; changed = true; }}>{T("По умолчанию", "Defaults")}</button><span></span><button class="kbtn" onclick={() => { apply(); onclose(); }}>OK</button><button class="kbtn" disabled={!changed} onclick={apply}>{T("Применить", "Apply")}</button><button class="kbtn" onclick={onclose}>{T("Отмена", "Cancel")}</button></div>

<style>
  .cf { flex: 1; min-height: 0; display: grid; grid-template-columns: 132px 1fr; }
  nav { overflow: auto; background: #fff; border-right: 1px solid #9aa3b0; }
  nav button { width: 100%; display: grid; justify-items: center; gap: 3px; padding: 8px 4px; border: 0; background: none; text-align: center; } nav button.on { background: #678db2; color: #fff; }
  .pg { overflow: auto; padding: 10px 14px; display: grid; gap: 10px; align-content: start; } h3 { margin: 0; padding-bottom: 5px; font-size: 14px; border-bottom: 1px solid #b9c1ca; } p { margin: 0; }
  .rw { display: flex; gap: 8px; flex-wrap: wrap; } .rw .kin { flex: 1; } ul { margin: 0; padding: 4px; list-style: none; background: #fff; border: 1px solid #9aa3b0; } li { display: flex; justify-content: space-between; align-items: center; padding: 2px 4px; } .sm { min-height: 20px; padding: 0 8px; }
  code { font: 12px/1.4 "DejaVu Sans Mono", Menlo, "JetBrains Mono", monospace; } .ua { padding: 5px 7px; background: #fff; border: 1px solid #c2c2c2; overflow-wrap: anywhere; } .al { border: 0; padding: 0; background: none; color: #0000c0; text-decoration: underline; }
  table { border-collapse: collapse; background: #fff; border: 1px solid #9aa3b0; } th, td { padding: 4px 10px; text-align: left; } th { background: #e3e6eb; }
  .ft { display: flex; gap: 6px; padding: 7px 10px; border-top: 1px solid #c4c4c4; } .ft span { flex: 1; }
  @media (max-width: 560px) { .cf { grid-template-columns: 84px 1fr; } .ft { flex-wrap: wrap; } }
</style>
