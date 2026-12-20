<!-- Tor Browser's own pages: the connection screen (bridges, progress, log) and about:tor. -->
<script lang="ts">
  import type { Gk } from "../gecko.svelte";
  import { isWeb } from "../gecko.svelte";
  import { mark } from "$lib/icons.js";
  import GkIcon from "./GkIcon.svelte";
  let { gk, route }: { gk: Gk; route: string } = $props();
  const T = (ru: string, en: string) => gk.t(ru, en);
  // svelte-ignore state_referenced_locally
  const sim = gk.sim;
  let conf = $state(false);
  let log = $state(false);
  let lines = $state<string[]>([]);
  let q = $state("");
  let onion = $state(false);
  const c = $derived(gk.connecting);
  $effect(() => {
    if (!c) return;
    const s = `${new Date().toLocaleTimeString("en-GB")} [NOTICE] Bootstrapped ${Math.round(c.p * 100)}%: ${c.step}`;
    if (lines[lines.length - 1] !== s) queueMicrotask(() => (lines = [...lines, s].slice(-12)));
  });
  const BR = $derived([
    [null, T("Без моста", "No bridge"), T("Прямое подключение", "Direct connection")], ["obfs4", "obfs4", T("Похоже на случайные данные", "Looks like random data")],
    ["Snowflake", "Snowflake", T("Через прокси добровольцев", "Through volunteer proxies")], ["meek", "meek", T("Похоже на большой сайт", "Looks like a major website")],
  ] as const);
  // Tor's quickstart: connect as soon as the browser opens.
  $effect(() => { if (route === "torconnect" && !gk.connected && !gk.connecting && gk.pref("torbrowser.settings.quickstart.enabled")) gk.connect(); });
</script>

{#if route === "torconnect" && !gk.connected}
  <div class="tc">
    <div class="tc-in">
      <div class="prog" role="progressbar" aria-valuenow={Math.round((c?.p ?? 0) * 100)}><i style:width="{(c?.p ?? 0) * 100}%"></i></div>
      <div class="hero" class:run={!!c}>
        <svg viewBox="0 0 120 120" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="5"><circle cx="60" cy="60" r="52" opacity=".35" /><circle cx="60" cy="60" r="38" opacity=".6" /><circle cx="60" cy="60" r="24" opacity=".85" /></g><circle cx="60" cy="60" r="11" fill="currentColor" /></svg>
      </div>
      <h1>{c ? T("Подключение...", "Establishing a Connection") : T("Подключиться к Tor", "Connect to Tor")}</h1>
      <p>{c ? c.step : T("Tor Browser направляет ваш трафик через сеть Tor, которой управляют тысячи добровольцев по всему миру.", "Tor Browser routes your traffic over the Tor Network, run by thousands of volunteers around the world.")}</p>
      {#if !c}<label class="qs"><button class="gk-toggle" class:on={!!gk.pref("torbrowser.settings.quickstart.enabled")} role="switch" aria-checked={!!gk.pref("torbrowser.settings.quickstart.enabled")} aria-label={T("Всегда подключаться автоматически", "Always connect automatically")} onclick={() => gk.setPref("torbrowser.settings.quickstart.enabled", !gk.pref("torbrowser.settings.quickstart.enabled"))}></button> {T("Всегда подключаться автоматически", "Always connect automatically")}</label>{/if}
      <div class="bt">
        <button class="b" onclick={() => (log = !log)}>{log ? T("Скрыть журнал", "Hide logs") : T("Журнал Tor", "View logs")}</button>
        <span class="sp"></span>
        {#if c}
          <button class="b" onclick={() => gk.cancelConnect()}>{T("Отмена", "Cancel")}</button>
        {:else}
          <button class="b" class:on={conf} onclick={() => (conf = !conf)}>{T("Настроить соединение...", "Configure Connection...")}</button>
          <button class="b p" onclick={() => { lines = []; gk.connect(isWeb(sim.url) ? sim.url : undefined); }}>{T("Подключиться", "Connect")}</button>
        {/if}
      </div>
      {#if conf && !c}
        <div class="conf">
          <b>{T("Мосты помогают там, где Tor заблокирован", "Bridges help where Tor is blocked")}</b>
          <div class="brs">{#each BR as [v, n, d] (String(v))}<button class:on={gk.bridge === v} onclick={() => gk.setBridge(v)}><b>{n}</b><small>{d}</small></button>{/each}</div>
        </div>
      {/if}
      {#if log}<pre class="log">{lines.length ? lines.join("\n") : T("Журнал пуст: подключение ещё не начиналось.", "The log is empty: no connection attempt yet.")}</pre>{/if}
    </div>
  </div>
{:else}
  <div class="at">
    <svg class="rings" viewBox="0 0 1200 600" preserveAspectRatio="xMidYMid slice" aria-hidden="true"><g fill="none" stroke="#fff">{#each [90, 160, 240, 330, 430, 540] as r, i (r)}<ellipse cx="600" cy="640" rx={r * 1.9} ry={r} opacity={0.22 - i * 0.03} stroke-width="2" />{/each}</g></svg>
    <div class="at-in">
      <div class="lg">{@html mark(gk.b)}<h1>{T("Просматривайте. Приватно.", "Explore. Privately.")}</h1></div>
      <p>{T("Всё готово к самому приватному просмотру сети в мире.", "You’re ready for the world’s most private browsing experience.")}</p>
      <form onsubmit={(e) => { e.preventDefault(); if (!q.trim()) return; if (onion) gk.setOnion("search.ice", true); sim.go("search.ice/?q=" + encodeURIComponent(q.trim())); }}>
        <GkIcon n="magnifying-glass" size="20px" /><input bind:value={q} placeholder={T("Искать в Ледорубе", "Search with Icepick")} aria-label={T("Поиск", "Search")} />
        <button type="button" class="on" class:act={onion} onclick={() => { onion = !onion; }} aria-pressed={onion} title={T("Искать через onion-сервис", "Onionize")}><GkIcon n="onion" size="18px" /> {onion ? T("через .onion", "Onionized") : T("Onion", "Onionize")}</button>
      </form>
      <p class="st"><span class="dot" class:on={gk.connected}></span>{gk.connected ? T("Подключено к сети Tor", "Connected to the Tor network") : T("Не подключено", "Not connected")}{gk.bridge ? ` (${T("мост", "bridge")}: ${gk.bridge})` : ""}</p>
      <div class="lk">
        <button onclick={() => sim.go("wiki.ice/tor")}><GkIcon n="book-open" /> {T("О Tor Browser", "About Tor Browser")}</button>
        <button onclick={() => gk.openAbout("about:preferences#privacy")}><GkIcon n={"lv-" + gk.level} /> {T("Уровень безопасности", "Security level")}</button>
        <button onclick={() => gk.openAbout("about:preferences#connection")}><GkIcon n="gear-six" /> {T("Настройки соединения", "Connection settings")}</button>
      </div>
    </div>
  </div>
{/if}

<style>
  .tc { height: 100%; overflow: auto; display: grid; place-items: center; background: var(--f-content); color: var(--f-ink); font: 15px/1.5 var(--gk-font); }
  .tc-in { position: relative; width: min(660px, 100%); padding: 32px 28px; }
  .prog { height: 5px; border-radius: 3px; background: var(--f-hover); overflow: hidden; margin-bottom: 34px; } .prog i { display: block; height: 100%; background: linear-gradient(90deg, #7542e5, #c36bf0); transition: width .4s; }
  .hero { color: #7542e5; width: 84px; height: 84px; margin-bottom: 14px; } .hero svg { width: 100%; height: 100%; }
  .hero.run svg circle { transform-origin: 60px 60px; animation: pul 1.6s ease-in-out infinite; } .hero.run svg circle:nth-child(2) { animation-delay: .15s; } .hero.run svg circle:nth-child(3) { animation-delay: .3s; }
  @keyframes pul { 50% { transform: scale(.9); opacity: 1; } }
  @media (prefers-reduced-motion: reduce) { .hero.run svg circle { animation: none; } }
  h1 { margin: 0 0 8px; font: 600 27px/1.2 var(--gk-font); } .tc p { margin: 0 0 18px; color: var(--f-ink2); min-height: 3em; }
  .qs { display: flex; align-items: center; gap: 10px; margin-bottom: 22px; font-size: 14px; }
  .bt { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; } .sp { flex: 1; }
  .b { min-height: 36px; padding: 0 16px; border: 0; border-radius: 5px; background: var(--f-hover); color: inherit; font: 600 14px/1 var(--gk-font); cursor: pointer; } .b:hover { filter: brightness(.94); } .b.p { background: #7542e5; color: #fff; } .b.on { box-shadow: inset 0 0 0 2px #7542e5; }
  .conf { margin-top: 18px; padding: 14px; border-radius: 8px; background: var(--f-tool); box-shadow: inset 0 0 0 1px var(--f-sep); font-size: 14px; }
  .brs { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; margin-top: 10px; } .brs button { display: grid; gap: 2px; padding: 10px; border: 1px solid var(--f-sep); border-radius: 6px; background: transparent; color: inherit; font: inherit; text-align: left; cursor: pointer; } .brs button.on { border-color: #7542e5; box-shadow: inset 0 0 0 1px #7542e5; } .brs small { color: var(--f-ink2); line-height: 1.3; }
  .log { margin: 16px 0 0; padding: 12px; max-height: 180px; overflow: auto; border-radius: 6px; background: #16121f; color: #d8c8ff; font: 12px/1.5 ui-monospace, Menlo, Consolas, monospace; white-space: pre-wrap; user-select: text; }
  .at { position: relative; height: 100%; overflow: auto; background: linear-gradient(180deg, #2a115c 0%, #420c5d 45%, #59157a 100%); color: #fff; font: 16px/1.5 var(--gk-font); }
  .rings { position: absolute; inset: 0; width: 100%; height: 100%; pointer-events: none; }
  .at-in { position: relative; min-height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 18px; padding: 40px 20px; text-align: center; }
  .lg { display: flex; align-items: center; gap: 18px; flex-wrap: wrap; justify-content: center; } .lg :global(.mk) { --s: 62px; } .at h1 { margin: 0; font: 600 34px/1.15 var(--gk-font); } .at p { margin: 0; }
  form { width: min(620px, 100%); display: flex; align-items: center; gap: 10px; height: 50px; padding: 0 8px 0 16px; border-radius: 8px; background: #fff; color: #15141a; } form input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; color: inherit; user-select: text; } form:focus-within { box-shadow: 0 0 0 3px #b48cf2; }
  form .on { display: inline-flex; align-items: center; gap: 6px; height: 34px; padding: 0 12px; border: 0; border-radius: 17px; background: #eee8fb; color: #59157a; font: 600 13px/1 var(--gk-font); cursor: pointer; } form .on.act { background: #7542e5; color: #fff; }
  .st { display: flex; align-items: center; gap: 8px; font-size: 14px; opacity: .9; } .dot { width: 9px; height: 9px; border-radius: 50%; background: #ff6a6a; } .dot.on { background: #3fe1b0; }
  .lk { display: flex; gap: 10px; flex-wrap: wrap; justify-content: center; } .lk button { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 0 16px; border-radius: 20px; border: 1px solid rgba(255, 255, 255, .35); background: rgba(255, 255, 255, .06); color: #fff; font: inherit; font-size: 14px; cursor: pointer; } .lk button:hover { background: rgba(255, 255, 255, .18); }
</style>
