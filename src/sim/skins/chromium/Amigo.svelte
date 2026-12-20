<!--
  Amigo on Windows 7 in 2014: Chromium with the trapezoid tabs of its day, Aero glass, visual
  bookmarks, and the reason it existed: a column with social feeds, messages and a music player at
  the right edge of the window. It asks to be the default browser, politely but every time.
-->
<script lang="ts">
  import "./cr.css";
  import type { Sim } from "$lib/sim.svelte";
  import type { Browser } from "$lib/catalog";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { Cr, FONT_WIN, SITES, type CrItem, type Fork } from "./kit.svelte";
  import { BASE_PAGES } from "./forks";
  import CrWindow from "./CrWindow.svelte";
  import CrPhone from "./CrPhone.svelte";
  import CrSocial, { NETS } from "./CrSocial.svelte";
  import AmigoStart from "./AmigoStart.svelte";

  let { sim, b, compact }: { sim: Sim; b: Browser; compact: boolean } = $props();
  // svelte-ignore state_referenced_locally
  sim.start = "newtab";
  const cfg: Fork = { scheme: "amigo", product: "Амиго", short: "Амиго", ruUi: true, translate: false, pages: [...BASE_PAGES], mode: "light", noDark: true, init: { homeBtn: true, bar: true }, shortcuts: [...SITES, { title: "", url: "wiki.ice/tree" }].map((s) => ({ title: "", url: s.url })) };
  // svelte-ignore state_referenced_locally
  const cr = new Cr(sim, cfg);
  const t = (ru: string, en: string) => cr.t(ru, en);
  const pageOk = $derived(!!sim.page && sim.url !== "newtab" && !cr.page);
  let net = $state("vk");
  let mode = $state<"feed" | "chat" | "music">("feed");
  let share = $state(0);
  let phoneSoc = $state(false);
  const open = $derived(cr.set.x.soc !== false);
  const asks = $derived(!cr.set.isDefault && cr.set.x.noAsk !== true);
  let shut = $state(false);
  const NAMES: Record<string, string> = { vk: "VKontakte", ok: "Odnoklassniki", my: "My World", fb: "Facebook" };
  const nm = (n: (typeof NETS)[number]) => (cr.ru ? n.name : NAMES[n.id]);
  function show(id: string, m: typeof mode = "feed") { net = id; mode = m; if (compact) phoneSoc = true; else cr.saveX("soc", true); }
  function sharePage() { show(net); share++; }

  const menu = (): CrItem[] => cr.appMenu({
    extra: [
      { sep: true },
      { label: t("Панель соцсетей", "Social panel"), icon: "users", checked: open, act: () => cr.saveX("soc", !open) },
      { label: t("Рассказать друзьям о странице", "Share this page with friends"), icon: "share-network", disabled: !pageOk, act: sharePage },
      { label: t("Музыка", "Music"), icon: "music-notes", act: () => show(net, "music") },
    ],
    help: [{ label: t("О браузере Амиго", "About Amigo"), act: () => cr.open("help") }, { label: t("Откуда он взялся?", "Where did it come from?"), act: () => sim.go("wiki.ice/amigo") }, { label: t("Карточка на айсберге", "Card on the iceberg"), act: () => sim.info() }],
  });
</script>

{#snippet ntp()}<AmigoStart {cr} phone={compact} />{/snippet}
{#snippet soc(close: () => void)}<CrSocial {cr} bind:net bind:mode {share} onclose={close} />{/snippet}
{#snippet info()}{#if asks && !shut}<div class="ib" role="status"><span class="lg">{@html mark(b)}</span><p>{t("Амиго сейчас не браузер по умолчанию.", "Amigo is not your default browser.")}</p><button onclick={() => { cr.save("isDefault", true); cr.flash(t("Теперь ссылки открывает Амиго", "Amigo opens your links now")); }}>{t("Сделать по умолчанию", "Set as default")}</button><button onclick={() => cr.saveX("noAsk", true)}>{t("Больше не спрашивать", "Don't ask again")}</button><button class="x" onclick={() => (shut = true)} aria-label={t("Закрыть", "Close")}><Icon name="x" size="14px" /></button></div>{/if}{/snippet}

<div class="ag" style:--cr-font={FONT_WIN}>
  {#if compact}
    <CrPhone {cr} bottom {ntp} home placeholder={t("Запрос или адрес", "Search or address")}>
      {#snippet barExtra()}<button class="mb" onclick={() => (phoneSoc = !phoneSoc)} aria-label={t("Соцсети", "Social networks")}><Icon name="users" size="22px" /></button>{/snippet}
      {#snippet over()}{#if phoneSoc}<div class="full">{@render soc(() => (phoneSoc = false))}</div>{/if}{/snippet}
    </CrPhone>
  {:else}
    <CrWindow {cr} frame="win7" shape="trap" {menu} menuIcon="list" menuLabel={t("Меню Амиго", "Amigo menu")} {ntp} sideCustomize={false} below={info} os="Windows 7" aboutNote={t("Сборка 2014 года", "A 2014 build")} placeholder={t("Введите запрос или адрес", "Type a query or an address")}
      ctxExtra={() => [{ label: t("Рассказать друзьям", "Share with friends"), icon: "share-network", disabled: !pageOk, act: sharePage }]}>
      {#snippet omniTail()}{#if pageOk}<button class="sh" onclick={sharePage} aria-label={t("Рассказать друзьям", "Share with friends")} title={t("Рассказать друзьям", "Share with friends")}><Icon name="share-network" size="16px" /></button>{/if}{/snippet}
      {#snippet right()}
        {#if open}{@render soc(() => cr.saveX("soc", false))}{:else}
          <nav class="strip7" aria-label={t("Социальные сети", "Social networks")}><button class="ex" onclick={() => cr.saveX("soc", true)} aria-label={t("Развернуть панель", "Expand the panel")} title={t("Развернуть панель", "Expand the panel")}><Icon name="caret-double-left" size="16px" /></button>{#each NETS as n (n.id)}<button style:--c={n.color} onclick={() => show(n.id)} aria-label={nm(n)} title={nm(n)}>{n.ch}</button>{/each}<button style:--c="#6d5cff" onclick={() => show(net, "music")} aria-label={t("Музыка", "Music")} title={t("Музыка", "Music")}><Icon name="music-notes" size="18px" /></button></nav>
        {/if}
      {/snippet}
    </CrWindow>
  {/if}
</div>

<style>
  .ag { position: relative; width: 100%; height: 100%;
    --cr-frame: linear-gradient(180deg, #b9d1ee 0%, #a3c0e6 45%, #b7cfec 100%); --cr-frame-ink: #1b1b1b; --cr-tool: linear-gradient(#f8f8f9, #e9ebee); --cr-ink: #2b2b2b; --cr-icon: #5c6066; --cr-muted: #777; --cr-omni: #fff; --cr-omni-hover: #fff; --cr-omni-focus: #fff; --cr-accent: #4b50c8; --cr-on-accent: #fff; --cr-sep: #a9b1bb; --cr-sep-soft: #c9ced5; --cr-hover: rgba(0, 0, 0, .09); --cr-hover-strong: rgba(0, 0, 0, .16); --cr-tab-hover: rgba(246, 250, 255, .95); --cr-tab-off: rgba(60, 85, 120, .55); --cr-tab-off-in: rgba(222, 232, 246, .88); --cr-tab-line: #8896a8; --cr-frame-hover: rgba(255, 255, 255, .35); --cr-tab-on: #f8f8f9;
    --cr-menu-bg: #fff; --cr-menu-ink: #222; --cr-menu-hi: #dbe6fa; --cr-menu-sep: #e4e4e4; --cr-menu-muted: #777; --cr-menu-radius: 2px; --cr-menu-row: 26px; --cr-menu-shadow: 0 2px 8px rgba(0, 0, 0, .35), 0 0 0 1px #b7b7b7; --cr-chip: rgba(0, 0, 0, .06);
    --ip-bg: #fff; --ip-card: #fff; --ip-ink: #333; --ip-muted: #777; --ip-line: #e4e4e4; --ip-field: #f1f2f4; --ip-accent: #3b6fd8; --ip-nav-hi: #e6ecf8; --ip-nav-ink: #1f3f8a; --strip-h: 36px; --tab-h: 27px; --tool-h: 37px; --bar-h: 28px; --omni-h: 27px; --omni-r: 3px; --omni-r-open: 3px 3px 0 0; --omni-font: 14px/1 var(--cr-font); --tab-w: 205px; --omni-ring: 0 0 0 1px #4d90fe, 0 0 4px rgba(77, 144, 254, .6);
    --soc-bg: #e8ecf2; --soc-head: linear-gradient(#fafbfc, #e6eaf0); --soc-hc: #f2f4f7; --soc-line: #c5ccd6; --soc-r: 3px; --soc-ir: 5px; --soc-w: 286px; }
  .ag :global(.crw) { background: var(--cr-frame); box-shadow: inset 0 1px 0 rgba(255, 255, 255, .6); } .ag :global(.top) { position: relative; align-items: flex-end; } .ag :global(.top)::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(105deg, transparent 0 18%, rgba(255, 255, 255, .24) 19% 21%, transparent 22% 48%, rgba(255, 255, 255, .17) 49% 52%, transparent 53%); }
  .ag :global(.omni:not(.focus)) { box-shadow: inset 0 0 0 1px #b1b7bf; } .ag :global(.tool .tb) { border-radius: 3px; width: 30px; height: 28px; } .ag :global(.bar .bm) { border-radius: 2px; height: 22px; gap: 6px; } .ag :global(.mid) { background: #fff; }
  .sh { width: 26px; height: 24px; padding: 0; border: 0; border-radius: 3px; display: grid; place-items: center; background: transparent; color: #4b50c8; cursor: default; } .sh:hover { background: var(--cr-hover); }
  .ib { flex: none; display: flex; align-items: center; gap: 10px; min-height: 36px; padding: 3px 8px 3px 12px; background: linear-gradient(#fff3c4, #ffe79a); border-bottom: 1px solid #d3ba66; color: #3a3000; font: 13px/1.3 var(--cr-font); } .ib p { margin: 0 6px 0 0; } .lg :global(.mk) { --s: 22px; box-shadow: none; } .ib button { min-height: 25px; padding: 0 12px; border: 1px solid #b9a052; border-radius: 3px; background: linear-gradient(#fff, #f2ead0); color: #333; font: inherit; cursor: default; } .ib button:hover { background: #fff; } .ib .x { margin-left: auto; width: 25px; padding: 0; border: 0; background: transparent; display: grid; place-items: center; }
  .strip7 { width: 42px; flex: none; display: flex; flex-direction: column; align-items: center; gap: 8px; padding: 8px 0; background: var(--soc-bg); border-left: 1px solid var(--soc-line); } .strip7 button { width: 30px; height: 30px; padding: 0; border: 0; border-radius: 5px; display: grid; place-items: center; background: var(--c, transparent); color: #fff; font: 700 13px/1 var(--cr-font); cursor: default; box-shadow: inset 0 1px 0 rgba(255, 255, 255, .4), 0 1px 2px rgba(0, 0, 0, .3); } .strip7 button:hover { filter: brightness(1.12); } .strip7 .ex { color: #5c6b7d; box-shadow: none; }
  .mb { width: 42px; height: 44px; padding: 0; border: 0; border-radius: 8px; display: grid; place-items: center; background: transparent; color: #4b50c8; flex: none; } .full { position: absolute; inset: 0; z-index: 26; display: flex; --soc-w: 100%; }
</style>
