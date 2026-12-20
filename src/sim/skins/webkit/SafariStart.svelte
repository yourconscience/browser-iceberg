<!--
  Safari's Start Page: Favourites, Frequently Visited, Privacy Report, Reading List and Recently
  Closed Tabs, each switchable in the customise popover, plus a background image.
-->
<script lang="ts" module>
  export interface StartCfg { fav: boolean; freq: boolean; privacy: boolean; reading: boolean; closed: boolean; bg: string }
  export interface ReadItem { url: string; title: string; at: number; read: boolean }
  export const BACKGROUNDS: [string, string][] = [
    ["none", ""],
    ["floe", "radial-gradient(120% 80% at 20% 0%, #d8f1ff, transparent 60%), radial-gradient(90% 70% at 100% 100%, #9fd3f2, transparent 70%), linear-gradient(160deg, #eaf6fd, #b9dcf2)"],
    ["dusk", "radial-gradient(100% 70% at 80% 0%, #ffb37a, transparent 60%), radial-gradient(100% 80% at 0% 100%, #7c5cff, transparent 65%), linear-gradient(170deg, #ffd9b8, #5a3fa8)"],
    ["aurora", "radial-gradient(80% 60% at 30% 20%, #3fe0b0aa, transparent 60%), radial-gradient(70% 60% at 80% 30%, #4b7dffaa, transparent 60%), linear-gradient(180deg, #071a2b, #0e2f3a)"],
    ["sand", "linear-gradient(160deg, #f6ecd9, #e5cfa7 60%, #c99d6b)"],
    ["night", "radial-gradient(1px 1px at 20% 30%, #fff, transparent), radial-gradient(1px 1px at 70% 60%, #fff, transparent), radial-gradient(1.5px 1.5px at 40% 80%, #fff, transparent), radial-gradient(1px 1px at 85% 20%, #fff, transparent), linear-gradient(180deg, #0b1026, #1f2a55)"],
  ];
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import { TILES, tileOf, hostOf, privacyStats } from "./wk.svelte";

  interface Props {
    sim: Sim;
    cfg: StartCfg;
    reading: ReadItem[];
    freq: Record<string, { n: number; title: string }>;
    tracking: boolean;
    compact: boolean;
    onprivacy: () => void;
    onopen: (url: string) => void;
  }
  let { sim, cfg = $bindable(), reading = $bindable(), freq, tracking, compact, onprivacy, onopen }: Props = $props();
  let custom = $state(false);
  let favMore = $state(false);

  const favs = $derived(sim.bookmarks.length ? sim.bookmarks : TILES.slice(0, 6).map(([url, ru, en]) => ({ url, title: sim.t(ru, en) })));
  const top = $derived(Object.entries(freq).sort((a, b) => b[1].n - a[1].n).slice(0, compact ? 4 : 6));
  const stats = $derived(privacyStats(sim));
  const closed = $derived([...sim.closed].reverse().slice(0, 4).map((c) => ({ url: c.h[c.i], c })));
  const bg = $derived(BACKGROUNDS.find((x) => x[0] === cfg.bg)?.[1] ?? "");
  const darkBg = $derived(cfg.bg === "aurora" || cfg.bg === "night" || cfg.bg === "dusk");
  const SECTIONS = $derived<[keyof StartCfg, string][]>([
    ["fav", sim.t("Избранное", "Favorites")],
    ["freq", sim.t("Часто посещаемые", "Frequently Visited")],
    ["privacy", sim.t("Отчёт о конфиденциальности", "Privacy Report")],
    ["reading", sim.t("Список для чтения", "Reading List")],
    ["closed", sim.t("Недавно закрытые вкладки", "Recently Closed Tabs")],
  ]);
  const any = $derived(cfg.fav || cfg.freq || cfg.privacy || cfg.reading || cfg.closed);
</script>

<div class="st" class:compact class:has-bg={!!bg} class:on-dark={darkBg} style:background-image={bg || null}>
  <div class="st-col">
    {#if cfg.fav}
      <section>
        <header><h2>{sim.t("Избранное", "Favorites")}</h2>{#if favs.length > (compact ? 8 : 12)}<button class="more" onclick={() => (favMore = !favMore)}>{favMore ? sim.t("Свернуть", "Show Less") : sim.t("Показать все", "Show More")}</button>{/if}</header>
        <div class="tiles">
          {#each favMore ? favs : favs.slice(0, compact ? 8 : 12) as f (f.url)}
            {@const t = tileOf(f.url, f.title)}
            <button class="tile" onclick={() => onopen(f.url)} title={f.title}>
              <span class="ti" style:--c={t.color}>{t.letter}</span><span class="tl">{f.title}</span>
            </button>
          {/each}
        </div>
      </section>
    {/if}
    {#if cfg.freq && top.length}
      <section>
        <header><h2>{sim.t("Часто посещаемые", "Frequently Visited")}</h2></header>
        <div class="tiles freq">
          {#each top as [url, v] (url)}
            {@const t = tileOf(url, v.title)}
            <button class="fq" onclick={() => onopen(url)} title={v.title}>
              <span class="fq-pv" style:--c={t.color}><span>{t.letter}</span></span>
              <span class="tl">{v.title}</span>
            </button>
          {/each}
        </div>
      </section>
    {/if}
    {#if cfg.privacy}
      <section>
        <header><h2>{sim.t("Отчёт о конфиденциальности", "Privacy Report")}</h2></header>
        <button class="card pr" onclick={onprivacy}>
          <span class="shield"><Icon name="shield-check" size="26px" /></span>
          {#if tracking}
            <b>{stats.blocked}</b>
            <span>{sim.t("За последние 30 дней Safari не дал трекерам составить ваш профиль на сайтах, которые вы посещали.", "In the last 30 days, Safari has prevented trackers from profiling you on the websites you visited.")}{#if stats.siteCount} {sim.t(`Трекеры были на ${stats.pct}% сайтов.`, `${stats.pct}% of websites contacted trackers.`)}{/if}</span>
          {:else}
            <span>{sim.t("Функция «Предотвращать перекрёстное отслеживание» выключена.", "Prevent cross-site tracking is turned off.")}</span>
          {/if}
          <Icon name="caret-right" size="14px" />
        </button>
      </section>
    {/if}
    {#if cfg.reading && reading.length}
      <section>
        <header><h2>{sim.t("Список для чтения", "Reading List")}</h2></header>
        <div class="rl">
          {#each reading.slice(0, compact ? 3 : 6) as r (r.url)}
            {@const t = tileOf(r.url, r.title)}
            <div class="card rli" class:read={r.read}>
              <button class="rl-open" onclick={() => { r.read = true; onopen(r.url); }}>
                <span class="ti sm" style:--c={t.color}>{t.letter}</span>
                <span class="rl-t"><b>{r.title}</b><small>{hostOf(r.url)}{r.read ? "" : " · " + sim.t("не прочитано", "unread")}</small></span>
              </button>
              <button class="rl-x" onclick={() => (reading = reading.filter((x) => x.url !== r.url))} aria-label={sim.t("Удалить", "Remove")}><Icon name="x" size="12px" /></button>
            </div>
          {/each}
        </div>
      </section>
    {/if}
    {#if cfg.closed && closed.length}
      <section>
        <header><h2>{sim.t("Недавно закрытые вкладки", "Recently Closed Tabs")}</h2></header>
        <div class="rl">
          {#each closed as c, i (i)}
            {@const t = tileOf(c.url)}
            <button class="card rli rl-open" onclick={() => { sim.closed = sim.closed.filter((x) => x !== c.c); onopen(c.url); }}>
              <span class="ti sm" style:--c={t.color}>{t.letter}</span>
              <span class="rl-t"><b>{hostOf(c.url)}</b><small>{c.url}</small></span>
            </button>
          {/each}
        </div>
      </section>
    {/if}
    {#if !any}
      <p class="empty">{sim.t("Начальная страница пуста. Нажмите кнопку настройки внизу, чтобы выбрать, что на ней показывать.", "The Start Page is empty. Use the button at the bottom to choose what it shows.")}</p>
    {/if}
  </div>

  <button class="cust" data-wkm-anchor onclick={() => (custom = !custom)} aria-expanded={custom} aria-label={sim.t("Настроить начальную страницу", "Customize Start Page")} title={sim.t("Настроить начальную страницу", "Customize Start Page")}><Icon name="sliders-horizontal" size="16px" /></button>
  {#if custom}
    <div class="cust-pop" role="dialog" aria-label={sim.t("Настроить начальную страницу", "Customize Start Page")}>
      {#each SECTIONS as [k, label] (k)}
        <label><input type="checkbox" checked={!!cfg[k]} onchange={(e) => ((cfg as any)[k] = (e.currentTarget as HTMLInputElement).checked)} /> {label}</label>
      {/each}
      <label><input type="checkbox" checked={cfg.bg !== "none"} onchange={(e) => (cfg.bg = (e.currentTarget as HTMLInputElement).checked ? "floe" : "none")} /> {sim.t("Фоновое изображение", "Background Image")}</label>
      <div class="bgs">
        {#each BACKGROUNDS.slice(1) as [id, css] (id)}
          <button class:on={cfg.bg === id} style:background-image={css} onclick={() => (cfg.bg = id)} aria-label={id}></button>
        {/each}
      </div>
    </div>
  {/if}
</div>

<style>
  .st { position: relative; height: 100%; overflow: auto; background: var(--sf-start, #f7f7f8) center / cover no-repeat; color: var(--sf-ink, #1d1d1f); font: 13px/1.3 -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif; }
  .st-col { max-width: 900px; margin: 0 auto; padding: 56px 32px 80px; display: grid; gap: 34px; }
  .compact .st-col { padding: 22px 16px 120px; gap: 26px; }
  section header { display: flex; align-items: baseline; justify-content: space-between; margin-bottom: 12px; }
  h2 { margin: 0; font: 700 19px/1.2 -apple-system, BlinkMacSystemFont, Inter, system-ui, sans-serif; letter-spacing: -.01em; }
  .more { border: 0; background: none; color: var(--sf-dim, #6e6e73); font: inherit; cursor: pointer; }
  .tiles { display: grid; grid-template-columns: repeat(auto-fill, minmax(88px, 1fr)); gap: 18px 10px; }
  .compact .tiles { grid-template-columns: repeat(4, 1fr); }
  .tile, .fq { display: grid; justify-items: center; gap: 7px; border: 0; background: none; color: inherit; font: inherit; cursor: pointer; padding: 4px; border-radius: 12px; min-width: 0; }
  .tile:hover .ti, .fq:hover .fq-pv { transform: translateY(-2px); box-shadow: 0 8px 20px -10px rgba(0, 0, 0, .45); }
  .ti { width: 66px; height: 66px; border-radius: 16px; display: grid; place-items: center; background: var(--sf-tile, #fff); color: var(--c); font: 700 28px/1 -apple-system, Inter, system-ui, sans-serif; box-shadow: 0 1px 3px rgba(0, 0, 0, .12), 0 0 0 .5px rgba(0, 0, 0, .06); transition: transform .15s, box-shadow .15s; }
  .ti.sm { width: 40px; height: 40px; border-radius: 10px; font-size: 18px; flex: none; }
  .tl { max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 12px; }
  .freq { grid-template-columns: repeat(auto-fill, minmax(130px, 1fr)); }
  .compact .freq { grid-template-columns: repeat(2, 1fr); }
  .fq { justify-items: stretch; }
  .fq-pv { height: 84px; border-radius: 12px; display: grid; place-items: center; background: linear-gradient(160deg, color-mix(in srgb, var(--c) 22%, var(--sf-tile, #fff)), var(--sf-tile, #fff)); box-shadow: 0 1px 3px rgba(0, 0, 0, .12), 0 0 0 .5px rgba(0, 0, 0, .06); transition: transform .15s, box-shadow .15s; }
  .fq-pv span { font: 700 30px/1 -apple-system, Inter, sans-serif; color: var(--c); }
  .card { display: flex; align-items: center; gap: 12px; width: 100%; padding: 14px 16px; border: 0; border-radius: 14px; background: var(--sf-card, rgba(255, 255, 255, .85)); color: inherit; font: inherit; text-align: left; box-shadow: 0 1px 3px rgba(0, 0, 0, .08), 0 0 0 .5px rgba(0, 0, 0, .05); cursor: pointer; backdrop-filter: blur(20px); }
  .pr b { font: 700 32px/1 -apple-system, Inter, sans-serif; }
  .pr span:not(.shield) { flex: 1; color: var(--sf-dim, #6e6e73); font-size: 13px; }
  .shield { width: 44px; height: 44px; border-radius: 12px; display: grid; place-items: center; background: #34c75922; color: #2e9e4f; flex: none; }
  .rl { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 10px; }
  .rli { padding: 10px 12px; position: relative; }
  .rl-open { display: flex; align-items: center; gap: 12px; border: 0; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; flex: 1; min-width: 0; padding: 0; }
  .rli.read { opacity: .65; }
  .rl-t { display: grid; min-width: 0; }
  .rl-t b, .rl-t small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .rl-t small { color: var(--sf-dim, #6e6e73); }
  .rl-x { width: 24px; height: 24px; border-radius: 50%; border: 0; background: rgba(127, 127, 127, .15); color: inherit; display: grid; place-items: center; cursor: pointer; }
  .empty { text-align: center; color: var(--sf-dim, #6e6e73); margin-top: 18vh; }
  .cust { position: absolute; right: 18px; bottom: 18px; width: 34px; height: 34px; border-radius: 50%; border: 0; display: grid; place-items: center; background: var(--sf-card, rgba(255, 255, 255, .85)); color: inherit; box-shadow: 0 1px 4px rgba(0, 0, 0, .18); cursor: pointer; }
  .compact .cust { bottom: 96px; }
  .cust-pop { position: absolute; right: 18px; bottom: 60px; width: 270px; padding: 12px 14px; border-radius: 14px; background: var(--sf-pop, rgba(246, 246, 246, .92)); color: var(--sf-ink, #1d1d1f); backdrop-filter: blur(30px); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .18), 0 14px 34px -8px rgba(0, 0, 0, .35); display: grid; gap: 8px; z-index: 5; }
  .compact .cust-pop { bottom: 138px; }
  .cust-pop label { display: flex; gap: 8px; align-items: center; }
  .cust-pop input { accent-color: #0a84ff; width: 15px; height: 15px; }
  .bgs { display: grid; grid-template-columns: repeat(5, 1fr); gap: 6px; margin-top: 2px; }
  .bgs button { aspect-ratio: 1.3; border-radius: 7px; border: 0; background-size: cover; cursor: pointer; box-shadow: inset 0 0 0 .5px rgba(0, 0, 0, .2); }
  .bgs button.on { box-shadow: 0 0 0 2px #0a84ff; }
  .has-bg h2, .has-bg .tl { text-shadow: 0 1px 2px rgba(255, 255, 255, .5); }
  .on-dark { color: #fff; }
  .on-dark h2, .on-dark .tl { text-shadow: 0 1px 3px rgba(0, 0, 0, .6); }
  :global([data-dark="true"]) .st { --sf-start: #1e1e20; --sf-ink: #f2f2f7; --sf-dim: #98989d; --sf-tile: #2c2c2e; --sf-card: rgba(44, 44, 46, .85); --sf-pop: rgba(44, 44, 46, .92); }
  :global([data-dark="true"]) .has-bg h2, :global([data-dark="true"]) .has-bg .tl { text-shadow: 0 1px 3px rgba(0, 0, 0, .6); }
</style>
