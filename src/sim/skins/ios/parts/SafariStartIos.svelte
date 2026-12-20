<!-- Safari's Start Page on iPhone: the sections of iOS 26, each switchable under Edit, and backgrounds. -->
<script lang="ts" module>
  export interface StartCfg { fav: boolean; sugg: boolean; freq: boolean; privacy: boolean; reading: boolean; closed: boolean; bg: string }
  export const START: StartCfg = { fav: true, sugg: true, freq: true, privacy: true, reading: true, closed: true, bg: "none" };
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { BACKGROUNDS } from "$sim/skins/webkit/SafariStart.svelte";
  import { TILES, hostOf, privacyStats } from "$sim/skins/webkit/wk.svelte";
  import IosFav from "./IosFav.svelte";
  import { suggestions, hold } from "./phone.svelte";
  import type { ReadItem } from "./IosMarks.svelte";
  interface Props { sim: Sim; cfg: StartCfg; priv: boolean; reading: ReadItem[]; tracking: boolean; onopen: (u: string) => void; onedit: () => void; onprivacy: () => void; onreading: () => void; onfav: (url: string) => void; bottom: string }
  let { sim, cfg, priv, reading, tracking, onopen, onedit, onprivacy, onreading, onfav, bottom }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let all = $state(false);
  const favs = $derived([...sim.bookmarks, ...TILES.filter(([u]) => !sim.bookmarks.some((b) => b.url === u)).map(([url, ru, en]) => ({ url, title: T(ru, en) }))].slice(0, 12));
  const stats = $derived(privacyStats(sim));
  const sugg = $derived(suggestions(sim, 3));
  const freq = $derived([...sim.visits].reverse().filter((v, i, a) => a.findIndex((x) => hostOf(x.url) === hostOf(v.url)) === i).slice(0, 4));
  const closed = $derived([...sim.closed].reverse().slice(0, 3));
  const unread = $derived(reading.filter((r) => !r.read));
  const bg = $derived(BACKGROUNDS.find((x) => x[0] === cfg.bg)?.[1] ?? "");
</script>

<div class="st" class:priv class:bg={!!bg && !priv} style:background={priv ? null : bg || null} style:--pb={bottom}>
  {#if priv}
    <div class="pv"><Icon name="lock-simple" size="30px" /><h2>{T("Частный доступ", "Private Browsing")}</h2><p>{T("После закрытия этой вкладки Safari не запомнит открытые страницы, историю поиска и данные автозаполнения.", "Safari won't remember the pages you visited, your search history or your AutoFill information after you close this tab.")}</p></div>
  {/if}
  {#if cfg.fav}
    <h2 class="first">{T("Избранное", "Favorites")}{#if favs.length > 8}<button onclick={() => (all = !all)}>{all ? T("Свернуть", "Show Less") : T("Показать все", "Show More")}</button>{/if}</h2>
    <div class="fav">{#each all ? favs : favs.slice(0, 8) as f (f.url)}<button use:hold={() => onfav(f.url)} onclick={() => onopen(f.url)}><IosFav url={f.url} size={64} r={0.26} /><span>{f.title}</span></button>{/each}</div>
  {/if}
  {#if cfg.sugg && sugg.length && !priv}
    <h2>{T("Предложения", "Suggestions")}</h2>
    <div class="sg">{#each sugg as s (s.url)}<button onclick={() => onopen(s.url)}><IosFav url={s.url} size={44} /><span><b>{s.title}</b><small>{s.sub}</small><em>{s.host}</em></span></button>{/each}</div>
  {/if}
  {#if cfg.freq && freq.length && !priv}
    <h2>{T("Часто посещаемые", "Frequently Visited")}</h2>
    <div class="fav">{#each freq as f (f.url)}<button onclick={() => onopen(f.url)}><IosFav url={f.url} size={64} r={0.26} /><span>{f.title}</span></button>{/each}</div>
  {/if}
  {#if cfg.privacy}
    <h2>{T("Отчёт о конфиденциальности", "Privacy Report")}</h2>
    <button class="card rep" onclick={onprivacy}><span class="sh"><Icon name="shield-check" size="24px" /><b>{tracking ? stats.blocked : 0}</b></span><span>{tracking ? T("За последние семь дней Safari помешал этому числу трекеров составить ваш профиль.", "In the last seven days, Safari has prevented this many trackers from profiling you.") : T("Предотвращение слежки выключено в настройках Safari.", "Tracking prevention is turned off in Safari settings.")}</span></button>
  {/if}
  {#if cfg.reading && unread.length && !priv}
    <h2>{T("Список для чтения", "Reading List")}<button onclick={onreading}>{T("Показать все", "Show All")}</button></h2>
    <div class="sg">{#each unread.slice(0, 3) as r (r.url)}<button onclick={() => onopen(r.url)}><IosFav url={r.url} size={44} /><span><b>{r.title}</b><em>{hostOf(r.url)}</em></span></button>{/each}</div>
  {/if}
  {#if cfg.closed && closed.length && !priv}
    <h2>{T("Недавно закрытые вкладки", "Recently Closed Tabs")}</h2>
    <div class="sg">{#each closed as c (c)}<button onclick={() => { sim.closed = sim.closed.filter((x) => x !== c); onopen(c.h[c.i]); }}><IosFav url={c.h[c.i]} size={44} /><span><b>{c.h[c.i] === "newtab" ? T("Начальная страница", "Start Page") : hostOf(c.h[c.i])}</b><em>{c.h[c.i]}</em></span></button>{/each}</div>
  {/if}
  <button class="edit i26-glass" onclick={onedit}>{T("Изменить", "Edit")}</button>
</div>

<style>
  .st { position: absolute; inset: 0; overflow: auto; overscroll-behavior: contain; scrollbar-width: none; padding: calc(var(--ios-top) + 12px) 20px calc(var(--pb) + 20px); background: var(--c-group); background-size: cover !important; color: var(--c-ink); }
  .st.priv { background: #1c1c1e; } .st.bg { --c-cell: var(--g-solid); }
  h2 { display: flex; align-items: baseline; justify-content: space-between; margin: 30px 0 14px; font: 700 22px/1.15 var(--ios-font); letter-spacing: -.02em; } h2.first { margin-top: 10px; }
  h2 button { border: 0; background: none; padding: 8px 0; margin: -8px 0; color: var(--c-ink2) !important; font-size: 15px !important; font-weight: 400; }
  .fav { display: grid; grid-template-columns: repeat(4, 1fr); gap: 18px 8px; }
  .fav button { display: grid; justify-items: center; gap: 7px; min-width: 0; padding: 0; border: 0; background: none; } .fav button:active, .sg button:active, .card:active { opacity: .6; }
  .fav span { max-width: 100%; font-size: 12px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .sg { border-radius: 26px; overflow: hidden; background: var(--c-cell); }
  .sg button { display: flex; align-items: center; gap: 12px; width: 100%; min-height: 66px; padding: 10px 14px; border: 0; background: none; text-align: left; } .sg button + button { border-top: .5px solid var(--c-sep); }
  .sg span { min-width: 0; } .sg b, .sg small, .sg em { display: block; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; } .sg b { font-weight: 600; font-size: 15px; } .sg small { font-size: 13px; color: var(--c-ink2); } .sg em { font: 400 12px/1.3 var(--ios-font); color: var(--c-ink2); }
  .card { width: 100%; padding: 16px; border: 0; border-radius: 26px; background: var(--c-cell); text-align: left; }
  .rep { display: flex; align-items: center; gap: 16px; font-size: 14px !important; line-height: 1.3; } .sh { display: flex; align-items: center; gap: 6px; color: var(--c-ink2); } .sh b { font-size: 26px; color: var(--c-ink); }
  .edit { display: block; margin: 34px auto 0; min-height: 44px; padding: 0 24px; border: 0; border-radius: 99px; font-weight: 500 !important; }
  .pv { margin: 16px 0 8px; padding: 20px; border-radius: 26px; background: #2c2c2e; text-align: center; color: #fff; } .pv h2 { justify-content: center; margin: 8px 0; } .pv p { margin: 0; font-size: 14px; color: rgba(235, 235, 245, .7); }
</style>
