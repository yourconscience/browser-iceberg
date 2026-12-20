<!--
  Firefox Focus for Android (2026): a purple gradient with one search field, the Erase button that
  really wipes the tab, the history and the closed tabs (with its sweep), a shield that counts blocked
  trackers by kind, up to four shortcuts, and settings whose switches change the pages.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { byId, field, nameOf, type Browser } from "$lib/catalog";
  import { prefs } from "$lib/prefs.svelte";
  import Icon from "$lib/Icon.svelte";
  import { hash, type SSection } from "$sim/skins/distinct/kit";
  import { Mob, phone, type AItem } from "./parts/mob.svelte";
  import { hold } from "./parts/hold";
  import Page from "./parts/Page.svelte";
  import Omni from "./parts/Omni.svelte";
  import Find from "./parts/Find.svelte";
  import Menu from "./parts/Menu.svelte";
  import Sheet from "./parts/Sheet.svelte";
  import Settings from "./parts/Settings.svelte";
  import TabGrid from "./parts/TabGrid.svelte";
  import Common from "./parts/Common.svelte";
  import Fav from "./parts/Fav.svelte";

  let { sim, b }: { sim: Sim; b: Browser; compact: boolean } = $props();
  type Kinds = { ads: boolean; stats: boolean; social: boolean; content: boolean; fonts: boolean; js: boolean; cookies: boolean };
  // svelte-ignore state_referenced_locally
  const m = new Mob(sim, { scheme: "focus", set: { theme: "dark" as "system" | "light" | "dark", block: { ads: true, stats: true, social: true, content: false, fonts: false, js: false, cookies: true } as Kinds, short: [] as { url: string; title: string }[], total: 0, off: [] as string[], tips: true, erased: 0, sug: true } });
  // svelte-ignore state_referenced_locally
  sim.visits = [];
  const p = m.set, t = (ru: string, en: string) => m.t(ru, en);
  let wiping = $state(false);
  const dark = $derived(p.v.theme === "system" ? sim.dark : p.v.theme === "dark");
  const B = $derived(p.v.block);
  const guard = $derived(m.web && !p.v.off.includes(m.host));
  const n = $derived.by(() => { const h = hash(m.url); return guard ? { ads: B.ads ? 1 + (h % 3) : 0, stats: B.stats ? 1 + ((h >> 3) % 4) : 0, social: B.social ? (h >> 5) % 3 : 0, content: B.content ? (h >> 7) % 3 : 0 } : { ads: 0, stats: 0, social: 0, content: 0 }; });
  const sum = $derived(n.ads + n.stats + n.social + n.content);
  $effect(() => phone.bars(dark || m.ntp, dark || m.ntp));
  $effect(() => { m.setCap("js", !(guard && B.js)); m.setCap("webfont", !(guard && B.fonts)); });
  let seen: unknown = null;
  $effect(() => { const pg = sim.page; if (!pg || pg === seen || sim.tab?.busy) return; seen = pg; if (sum) p.patch({ total: p.v.total + sum }); });

  function erase() {
    m.clear();
    const tabs = sim.tabs.length, pages = sim.visits.length;
    wiping = true;
    sim.sound("whoosh");
    sim.later(() => {
      for (let i = sim.tabs.length - 1; i > 0; i--) sim.closeTab(i);
      sim.closeTab(0);
      sim.visits = []; sim.closed = []; m.dls.v = []; sim.find = null; m.findOpen = false; m.reader = null;
      p.patch({ erased: p.v.erased + 1 });
    }, prefs.reducedMotion ? 0 : 420);
    sim.later(() => { wiping = false; m.say(t(`История стёрта. Вкладок: ${tabs}, страниц: ${pages}`, `Your browsing history has been erased. Tabs: ${tabs}, pages: ${pages}`)); }, prefs.reducedMotion ? 10 : 950);
  }
  const set = (x: Partial<Kinds>) => p.patch({ block: { ...B, ...x } });
  const pinned = $derived(p.v.short.some((s) => s.url === m.url));
  const menu = $derived<AItem[]>([
    { icon: "share-network", label: t("Поделиться...", "Share..."), disabled: !m.page, act: () => m.show("share") },
    { icon: pinned ? "minus-circle" : "plus-circle", label: pinned ? t("Убрать из ярлыков", "Remove from Shortcuts") : t("Добавить в ярлыки", "Add to Shortcuts"), disabled: !m.web || (!pinned && p.v.short.length >= 4), sub: !pinned && p.v.short.length >= 4 ? t("Не больше четырёх", "Four at most") : undefined, act: () => { p.patch({ short: pinned ? p.v.short.filter((s) => s.url !== m.url) : [...p.v.short, { url: m.url, title: m.title() }] }); m.say(pinned ? t("Ярлык добавлен", "Added to Shortcuts") : t("Ярлык убран", "Removed from Shortcuts")); } },
    { icon: "device-mobile", label: t("Добавить на домашний экран", "Add to Home screen"), disabled: !m.web, act: () => m.pin() },
    { icon: "magnifying-glass", label: t("Найти на странице", "Find in page"), disabled: !m.page, act: () => m.find() },
    { icon: "desktop", label: t("Версия для компьютера", "Desktop site"), check: true, on: m.desktop, disabled: !m.page, act: () => m.toggleDesktop() },
    { sep: true },
    { icon: "arrow-square-out", label: t("Открыть в Firefox", "Open in Firefox"), disabled: !m.web || !byId["firefox-android"], act: () => { phone.leave(m.url); location.hash = "#/run/firefox-android"; } },
    { icon: "gear-six", label: t("Настройки", "Settings"), act: () => m.open("settings") },
  ]);
  const KIND: [keyof Kinds, string, string, string, string][] = [["ads", "Рекламные трекеры", "Block ad trackers", "Реклама исчезает со страниц", "Ads disappear from pages"], ["stats", "Аналитические трекеры", "Block analytic trackers", "", ""], ["social", "Трекеры соцсетей", "Block social trackers", "", ""], ["content", "Другие трекеры содержимого", "Block other content trackers", "Может сломать некоторые страницы", "May break some pages"], ["fonts", "Веб-шрифты", "Block web fonts", "Страницы покажутся системным шрифтом", "Pages use the system font"], ["js", "JavaScript", "Block JavaScript", "Часы на test.ice остановятся", "The clock on test.ice stops"], ["cookies", "Окна про cookie", "Reduce cookie banners", "Focus закрывает их сам", "Focus dismisses them for you"]];
  const sections = $derived<SSection[]>([
    { id: "general", label: t("Общие", "General"), icon: "gear-six", rows: [
      { kind: "choice", style: "radio", label: t("Тема", "Theme"), get: () => p.v.theme, set: (v) => p.patch({ theme: v as "dark" }), options: [{ v: "light", label: t("Светлая", "Light") }, { v: "dark", label: t("Тёмная", "Dark") }, { v: "system", label: t("Как на устройстве", "Follow device theme") }] },
      { kind: "toggle", label: t("Советы на главном экране", "Show home screen tips"), get: () => p.v.tips, set: (v) => p.patch({ tips: v }) },
      { kind: "choice", style: "radio", label: t("Язык", "Language"), get: () => m.lang.v ?? "auto", set: (v) => (m.lang.v = v === "auto" ? null : (v as "ru")), options: [{ v: "auto", label: t("Системный", "System default") }, { v: "ru", label: "Русский" }, { v: "en", label: "English" }] },
    ] },
    { id: "search", label: t("Поиск", "Search"), icon: "magnifying-glass", rows: [{ kind: "info", label: t("Поисковая система", "Search engine"), desc: t("Ледоруб", "Icepick") }, { kind: "toggle", label: t("Поисковые подсказки", "Get search suggestions"), get: () => p.v.sug, set: (v) => p.patch({ sug: v }) }] },
    { id: "privacy", label: t("Приватность и защита", "Privacy & Security"), icon: "shield-check", rows: [
      ...KIND.map(([k, ru, en, dr, de]) => ({ kind: "toggle" as const, label: t(ru, en), desc: dr ? t(dr, de) : undefined, get: () => B[k], set: (v: boolean) => set({ [k]: v }) })),
      { kind: "info", label: t("Заблокировано за всё время", "Trackers blocked so far"), desc: String(p.v.total) },
    ] },
    { id: "about", label: "Mozilla", icon: "info", rows: [
      { kind: "info", label: t("О Firefox Focus", "About Firefox Focus"), desc: `${t("Движок", "Engine")}: ${field(b, "eng", m.ru ? "ru" : "en")}. ${t("Нажатий «Стереть»", "Times erased")}: ${p.v.erased}` },
      { kind: "button", label: t("Статья в энциклопедии", "Encyclopedia article"), button: t("Открыть", "Open"), act: () => m.go("wiki.ice/" + b.id) },
      { kind: "button", label: t("Карточка на айсберге", "Card on the iceberg"), button: t("Показать", "Show"), act: () => sim.info() },
    ] },
  ]);
  const TIPS = $derived([t("Сломался сайт? Откройте его в Firefox из меню.", "Site broken? Open it in Firefox from the menu."), t("Удерживайте ссылку, чтобы открыть её в новой вкладке.", "Press and hold a link to open it in a new tab."), t("Щит слева от адреса показывает, кого мы заблокировали.", "The shield next to the address shows what was blocked.")]);
  let tip = $state(0);
</script>

<div class="an fo" class:dark class:home={m.ntp}>
  {#if m.ntp}
    <div class="hm"><div class="hb"><span></span><button class="ib" onclick={() => (m.menu = true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" /></button></div>
      <div class="c"><div class="wm"><i></i><b>Firefox</b><span>Focus</span></div>
        <button class="sb" onclick={() => m.focus()}><Icon name="magnifying-glass" />{t("Поиск или адрес", "Search or enter address")}</button>
        {#if p.v.short.length}<div class="sg">{#each p.v.short as s (s.url)}<button onclick={() => sim.go(s.url)} use:hold={() => p.patch({ short: p.v.short.filter((x) => x.url !== s.url) })}><span><Fav {m} url={s.url} size={32} /></span><small>{s.title}</small></button>{/each}</div>
        {:else}<div class="sg gh">{#each ["wiki.ice/", "news.ice/"] as u (u)}<button onclick={() => p.patch({ short: [...p.v.short, { url: u, title: m.pageName(u) }] })}><span><Icon name="plus" /></span><small>{m.pageName(u)}</small></button>{/each}</div>{/if}</div>
      <div class="fo0">{#if p.v.tips}<button class="tip" onclick={() => (tip = (tip + 1) % TIPS.length)}><Icon name="lightbulb" />{TIPS[tip]}</button>{/if}<p>{t(`Заблокировано трекеров: ${p.v.total}`, `Trackers blocked so far: ${p.v.total}`)}</p></div></div>
  {:else}
    <div class="top" class:off={!m.bar}>{#if m.findOpen}<Find {m} />{:else}<div class="ab"><button class="ib er" onclick={erase} aria-label={t("Стереть историю", "Erase browsing history")}><Icon name="trash" /></button><div class="om"><button class="oi" class:no={!guard} onclick={() => m.show("shield")} aria-label={t("Защита от отслеживания", "Tracking protection")}><Icon name={guard ? "shield-check" : "shield-slash"} />{#if sum}<em>{sum}</em>{/if}</button><button class="ou" onclick={() => m.focus()}><Icon name="lock-simple" /><span>{m.addr()}</span></button><button class="oi" onclick={() => (sim.tab?.busy ? sim.stop() : sim.reload())} aria-label={sim.tab?.busy ? t("Остановить", "Stop") : t("Обновить", "Reload")}><Icon name={sim.tab?.busy ? "x" : "arrow-clockwise"} /></button></div>{#if sim.tabs.length > 1}<button class="ib" onclick={() => (m.tabs = true)} aria-label={t(`Вкладки: ${sim.tabs.length}`, `${sim.tabs.length} tabs`)}><span class="cnt">{sim.tabs.length}</span></button>{/if}<button class="ib" onclick={() => (m.menu = true)} aria-label={t("Меню", "Menu")}><Icon name="dots-three-vertical" /></button></div>{/if}{#if sim.tab?.busy}<i class="pr-bar" style:width="{sim.tab.progress * 100}%"></i>{/if}</div>
    <Page {m} {dark} ads={!(guard && B.ads)} cookies={!B.cookies} />
    <button class="big" class:lo={!m.bar} onclick={erase} aria-label={t("Стереть", "Erase")}><Icon name="trash" /></button>
  {/if}
  {#if m.tabs}<button class="scrim" aria-label={t("Закрыть", "Close")} onclick={() => (m.tabs = false)}></button><div class="sheet tl"><span class="grab"></span><div class="sh-t"><b>{t("Вкладки", "Tabs")}</b></div><div class="sh-b np"><TabGrid {m} {dark} layout="list" groups={false} /></div><button class="btn pri wide" onclick={erase}><Icon name="trash" />{t("Стереть историю", "Erase browsing history")}</button></div>{/if}
  {#if m.menu}<Menu {m} items={menu} quick={m.ntp ? [] : [{ icon: "arrow-left", label: t("Назад", "Back"), disabled: !sim.canBack, act: () => sim.back() }, { icon: "arrow-right", label: t("Вперёд", "Forward"), disabled: !sim.canFwd, act: () => sim.fwd() }, { icon: "arrow-clockwise", label: t("Обновить", "Reload"), act: () => sim.reload() }]} />{/if}
  {#if m.edit !== null}<Omni {m} placeholder={t("Поиск или адрес", "Search or enter address")} keep>{#snippet blank()}<p class="np1">{t("Focus ничего не запоминает, поэтому подсказок из истории нет.", "Focus remembers nothing, so there are no suggestions from history.")}</p>{/snippet}</Omni>{/if}
  {#if m.view?.startsWith("settings")}<Settings {m} {sections} />{/if}
  {#if m.sheet === "shield"}<Sheet {m} title={m.host || m.addr()}><div class="cn"><b>{sum}</b><span>{t("трекеров заблокировано на этой странице", "trackers blocked on this page")}</span></div>
      <button class="row" class:on={guard} role="switch" aria-checked={guard} disabled={!m.web} onclick={() => { p.patch({ off: guard ? [...p.v.off, m.host] : p.v.off.filter((h) => h !== m.host) }); sim.reload(); }}><span class="rt"><span>{t("Защита от отслеживания", "Enhanced Tracking Protection")}</span><small>{guard ? t("Включена для этого сайта", "On for this site") : t("Выключена для этого сайта", "Off for this site")}</small></span><i class="sw"></i></button>
      {#each [["ads", t("Реклама", "Advertising")], ["stats", t("Аналитика", "Analytics")], ["social", t("Соцсети", "Social")], ["content", t("Содержимое", "Content")]] as [k, l] (k)}<button class="row" class:on={B[k as "ads"]} role="switch" aria-checked={B[k as "ads"]} onclick={() => set({ [k]: !B[k as "ads"] })}><span class="rt"><span>{l}</span><small>{n[k as "ads"]}</small></span><i class="sw"></i></button>{/each}</Sheet>{/if}
  {#if wiping}<div class="wipe" aria-hidden="true"><i></i><b><Icon name="trash" /></b></div>{/if}
  <Common {m} lift={14} groups={false} priv=" " />
</div>

<style>
  .fo { --a-bg: #fff; --a-surf: #f0f0f4; --a-surf2: #e0e0e6; --a-pop: #fff; --a-ink: #15141a; --a-mut: #5b5b66; --a-line: #e0e0e6; --a-acc: #ab4bd0; --a-field: #f0f0f4; --a-page: #fff; --bar: #fff; --a-sn: #20123a; --a-sn-acc: #ff9aa2; --a-dlg-r: 18px; --mn-r: 12px; --st-line: 1px solid var(--a-line); }
  .fo.dark, .fo.home { --a-bg: #20123a; --a-surf: #342457; --a-surf2: #4a3674; --a-pop: #2b1a4d; --a-ink: #fbfbfe; --a-mut: #c0b4da; --a-line: #463470; --a-acc: #ff7ab8; --a-onacc: #2a0f33; --a-field: #342457; --a-page: #1c1b22; --bar: #2b1a4d; --a-hi: rgba(255, 255, 255, .12); --a-sn: #fbfbfe; --a-sn-ink: #20123a; --a-sn-acc: #9b1f72; }
  .hm { flex: 1; display: flex; flex-direction: column; padding: var(--sb) 0 var(--nb); background: radial-gradient(90% 50% at 100% 100%, rgba(255, 113, 57, .85), transparent 70%), radial-gradient(90% 60% at 0 90%, rgba(214, 30, 130, .75), transparent 72%), linear-gradient(170deg, #20123a 8%, #3d1a78 55%, #7a1e8c); color: #fff; } .hb { display: flex; padding: 4px 6px; } .hb span { flex: 1; } .c { flex: 1; display: grid; align-content: center; gap: 26px; padding: 0 20px 40px; } .wm { display: flex; align-items: center; justify-content: center; gap: 10px; font: 700 30px/1 "AN Inter", system-ui; letter-spacing: -.04em; } .wm span { font-weight: 300; } .wm i { width: 42px; height: 42px; border-radius: 50%; background: radial-gradient(circle at 55% 58%, #20123a 0 32%, transparent 34%), conic-gradient(from 300deg, #ffde55, #ff7139 30%, #ff298a 60%, #b833e1 80%, #ffde55); } .sb { height: 58px; padding: 0 20px; border: 0; border-radius: 12px; background: rgba(255, 255, 255, .14); display: flex; align-items: center; gap: 14px; font-size: 17px !important; color: #e9dcff !important; backdrop-filter: blur(14px); box-shadow: inset 0 0 0 1px rgba(255, 255, 255, .18); } .sb :global(svg) { font-size: 22px; }
  .sg { display: flex; justify-content: center; gap: 14px; } .sg button { width: 78px; border: 0; padding: 0; background: transparent; display: grid; justify-items: center; gap: 8px; } .sg span { width: 64px; height: 64px; border-radius: 16px; background: rgba(255, 255, 255, .92); display: grid; place-items: center; } .gh span { background: rgba(255, 255, 255, .12); box-shadow: inset 0 0 0 1.500px rgba(255, 255, 255, .3); font-size: 24px; } .sg small { max-width: 100%; font-size: 12.500px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .fo0 { padding: 0 24px 16px; text-align: center; } .fo0 p { margin: 6px 0 0; font-size: 13px; opacity: .8; } .tip { min-height: 46px; border: 0; background: transparent; font-size: 14.500px !important; line-height: 1.4; } .tip :global(svg) { margin-right: 8px; font-size: 18px; }
  .top { flex: none; position: relative; z-index: 8; padding-top: var(--sb); background: var(--bar); transition: margin-top .2s; } .top.off { margin-top: -56px; z-index: 3; } .top.off .ab { visibility: hidden; } .ab { display: flex; align-items: center; height: 56px; padding: 0 4px; } .om { flex: 1; min-width: 0; display: flex; align-items: center; height: 42px; border-radius: 10px; background: var(--a-field); } .oi { position: relative; flex: none; width: 44px; height: 42px; border: 0; background: transparent; display: grid; place-items: center; font-size: 20px !important; } .oi em { position: absolute; right: 2px; top: 1px; min-width: 16px; padding: 0 3px; border-radius: 8px; background: #ff298a; color: #fff; font: 700 10px/16px var(--a-font); } .oi.no { opacity: .6; } .ou { flex: 1; min-width: 0; height: 42px; border: 0; padding: 0; background: transparent; display: flex; align-items: center; gap: 6px; font-size: 16px !important; } .ou span { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; } .ou :global(svg) { font-size: 14px; } .pr-bar { position: absolute; left: 0; bottom: 0; height: 3px; background: linear-gradient(90deg, #b833e1, #ff298a, #ff7139); transition: width .12s; }
  .big { position: absolute; z-index: 20; right: 18px; bottom: calc(var(--nb) + 18px); width: 66px; height: 66px; border: 0; border-radius: 50%; background: linear-gradient(135deg, #b833e1, #ff298a 55%, #ff7139); color: #fff !important; display: grid; place-items: center; font-size: 29px !important; box-shadow: 0 10px 28px -8px rgba(200, 20, 120, .8); transition: transform .2s; } .big:active { transform: scale(.9); } .big.lo { transform: scale(.82); }
  .wipe { position: absolute; inset: 0; z-index: 95; overflow: hidden; } .wipe i { position: absolute; inset: -30% -60%; background: linear-gradient(115deg, transparent 18%, #7a1e8c 30%, #ff298a 46%, #ff7139 56%, #20123a 66%, #20123a 100%); animation: wp .95s cubic-bezier(.5, 0, .3, 1) both; } .wipe b { position: absolute; left: 50%; top: 50%; color: #fff; font-size: 84px; transform: translate(-50%, -50%); animation: wi .95s both; } @keyframes wp { 0% { transform: translateX(78%); } 45%, 62% { transform: translateX(0); opacity: 1; } 100% { transform: translateX(-30%); opacity: 0; } } @keyframes wi { 0%, 20% { opacity: 0; transform: translate(-50%, -50%) scale(.5) rotate(-14deg); } 45% { opacity: 1; transform: translate(-50%, -50%) scale(1.1) rotate(6deg); } 100% { opacity: 0; transform: translate(-50%, -50%) scale(1); } }
  .np { padding: 0; } .wide { margin: 10px 18px 14px; min-height: 50px; } .np1 { margin: 20px 28px; color: var(--a-mut); line-height: 1.5; } .cn { display: flex; align-items: center; gap: 14px; padding: 2px 10px 10px; } .cn b { font-size: 46px; font-weight: 600; } .cn span { color: var(--a-mut); }
</style>
