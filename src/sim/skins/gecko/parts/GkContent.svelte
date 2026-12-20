<!--
  The page area of a Gecko window: the live viewport, or the browser's own pages (new tab,
  settings, about:config, add-ons, Firefox View, downloads...), Reader View, the HTTPS-Only error,
  Tor's connect screen. Adds letterboxing, ads that nothing blocks, the page context menu,
  Ctrl+click background tabs, the uBlock zapper, the find bar and Screenshots.
-->
<script lang="ts">
  import type { Snippet } from "svelte";
  import { tick, untrack } from "svelte";
  import type { Gk, Item } from "../gecko.svelte";
  import { adFor, hostOf, isWeb, isHttp } from "../gecko.svelte";
  import { pageMenu, bgTab } from "../gkmenus";
  import Viewport from "$sim/Viewport.svelte";
  import GkReader from "./GkReader.svelte";
  import GkFind from "./GkFind.svelte";
  import GkShot from "./GkShot.svelte";
  import GkNewTab from "./GkNewTab.svelte";
  import GkPrefs from "./GkPrefs.svelte";
  import GkConfig from "./GkConfig.svelte";
  import GkAddons from "./GkAddons.svelte";
  import GkView from "./GkView.svelte";
  import GkDownloads from "./GkDownloads.svelte";
  import GkAboutMisc from "./GkAboutMisc.svelte";
  import GkCustomize from "./GkCustomize.svelte";
  import GkTorPages from "./GkTorPages.svelte";

  interface Props {
    gk: Gk;
    ua?: string;
    /** A brand's own page for a route (newtab, about:hub...); return true from has() to take it. */
    own?: Snippet<[string]>;
    has?: (route: string) => boolean;
    menuExtra?: (link: string | null) => Item[];
    /** Alt+click and the like (Zen Glance); return true when handled. */
    onlink?: (e: MouseEvent, href: string) => boolean;
    findClassic?: boolean;
    /** A background pane of a split view: the browser page to draw instead of the active tab's. */
    at?: string;
  }
  let { gk, ua = "modern", own, has, menuExtra, onlink, findClassic = false, at }: Props = $props();
  const sim = gk.sim;
  const T = (ru: string, en: string) => gk.t(ru, en);

  const ABOUTS = new Set(["preferences", "settings", "config", "addons", "firefoxview", "downloads", "privatebrowsing", "robots", "support", "processes", "logins", "tor", "torconnect", "customizing", "logopage", "home"]);
  const url = $derived(at ?? sim.url);
  const about = $derived(url.startsWith("about:") ? url.slice(6).split(/[#?]/)[0] : null);
  const route = $derived.by(() => {
    if (gk.brand.kind === "tor" && !gk.connected && (isWeb(url) || url === "newtab" || about === "tor" || about === "torconnect" || about === "home")) return "torconnect";
    if (url === "newtab" || about === "newtab") return "newtab";
    if (about === "home") return gk.brand.kind === "basilisk" ? "home" : "newtab";
    if (about === "blank") return "blank";
    if (about === "settings") return "preferences";
    if (about && (ABOUTS.has(about) || has?.(about))) return about;
    if (gk.reader && gk.reader.id === sim.tab?.id && gk.reader.url === url && sim.page) return "reader";
    if (isHttp(url) && !gk.site[hostOf(url)]?.http && (gk.pref("dom.security.https_only_mode") || (gk.priv && gk.pref("dom.security.https_only_mode_pbm")))) return "httpsonly";
    return "web";
  });
  const webby = $derived(route === "web" || route === "reader" || route === "httpsonly");

  let cw = $state(0);
  let ch = $state(0);
  const box = $derived.by(() => {
    if (!gk.letterbox || !webby || !cw || !ch) return null;
    const w = Math.min(1400, Math.max(200, Math.floor((cw - 8) / 200) * 200));
    const h = Math.min(900, Math.max(100, Math.floor((ch - 8) / 100) * 100));
    return { w, h };
  });
  let host = $state<HTMLDivElement>();

  // Ads that nothing blocks show up at the top of the page.
  const ad = $derived(route === "web" && gk.blocking().showAd ? adFor(url, (sim.pageLang ?? sim.lang) as "ru" | "en") : null);
  $effect(() => {
    const p = sim.page, a = ad, q = hostOf(url);
    if (!host || !p) return;
    tick().then(() => {
      host?.querySelectorAll("[data-gk-ad]").forEach((n) => n.remove());
      if (!a) return;
      const site = host?.querySelector(".pr .site") ?? host?.querySelector(".pr");
      if (!site) return;
      const el = document.createElement("a");
      el.className = "gk-ad";
      el.dataset.gkAd = "";
      el.href = "search.ice/?q=" + encodeURIComponent(q === "penguin.ice" ? "prize" : q === "search.ice" ? "mittens" : q === "news.ice" ? "skates" : "speed");
      el.innerHTML = a;
      site.prepend(el);
    });
  });
  // uBlock Origin's lifetime counter.
  let lastCounted: unknown = null;
  $effect(() => {
    const p = sim.page;
    if (at || !p || p === lastCounted || !gk.ext.ublock) return;
    lastCounted = p;
    untrack(() => {
      const b = gk.blocking();
      if (b.ubo && b.blocked.length) { gk.uboTotal += b.blocked.length; sim.setState("gk.ubo", gk.uboTotal); }
    });
  });
  // A background tab whose load was cut short gets loaded when it comes to the front.
  let lastTab = -1;
  $effect(() => {
    const t = sim.tab;
    if (at || !t || t.id === lastTab) return;
    const first = lastTab === -1;
    lastTab = t.id;
    if (!first && !t.page && t.h.length) untrack(() => sim.reload());
  });

  function linkOf(e: Event) {
    const a = (e.target as Element).closest?.("a[href]") as HTMLAnchorElement | null;
    return a && host?.contains(a) && a.closest(".pr") ? a.getAttribute("href") : null;
  }
  function onclickcapture(e: MouseEvent) {
    if (gk.zapper) {
      const t = e.target as HTMLElement;
      const pr = t.closest(".pr");
      e.preventDefault(); e.stopPropagation();
      gk.zapper = false;
      if (pr && t !== pr && !t.classList.contains("site")) { t.remove(); gk.say(T("Элемент удалён до перезагрузки страницы.", "Element removed until the page reloads.")); }
      return;
    }
    const href = linkOf(e);
    if (!href || /^https?:/.test(href)) return;
    if (onlink?.(e, href)) { e.preventDefault(); e.stopPropagation(); return; }
    if (e.ctrlKey || e.metaKey) { e.preventDefault(); e.stopPropagation(); bgTab(gk, href); }
  }
  function onauxclick(e: MouseEvent) {
    const href = linkOf(e);
    if (e.button === 1 && href && !/^https?:/.test(href)) { e.preventDefault(); bgTab(gk, href); }
  }
  function oncontextmenu(e: MouseEvent) {
    if ((e.target as Element).closest("input, textarea, select")) return;
    const href = linkOf(e);
    const sel = getSelection()?.toString().trim() ?? "";
    gk.openMenu(e, pageMenu(gk, href, sel, menuExtra?.(href) ?? []));
  }
</script>

<div class="gk-content">
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="gk-page" class:letterbox={!!box} bind:clientWidth={cw} bind:clientHeight={ch} onclickcapture={onclickcapture} {onauxclick} {oncontextmenu} class:zap={gk.zapper}>
    {#if sim.tab?.busy && webby}<div class="gk-busybar" style:width="{Math.round((sim.tab.progress || 0.05) * 100)}%"></div>{/if}
    <div class="gk-lb" class:gk-forcedark={gk.forceDark && webby} bind:this={host} style:width={box ? box.w + "px" : null} style:height={box ? box.h + "px" : null}>
      {#if own && has?.(route)}
        {@render own(route)}
      {:else if route === "reader"}
        <GkReader {gk} />
      {:else if route === "newtab"}
        <GkNewTab {gk} />
      {:else if route === "preferences"}
        <GkPrefs {gk} />
      {:else if route === "config"}
        <GkConfig {gk} />
      {:else if route === "addons"}
        <GkAddons {gk} />
      {:else if route === "firefoxview"}
        <GkView {gk} />
      {:else if route === "downloads"}
        <GkDownloads {gk} />
      {:else if route === "customizing"}
        <GkCustomize {gk} />
      {:else if route === "torconnect" || route === "tor"}
        <GkTorPages {gk} {route} />
      {:else if route === "blank"}
        <div class="gk-blank"></div>
      {:else if route === "httpsonly" || route === "privatebrowsing" || route === "robots" || route === "support" || route === "processes" || route === "logins" || route === "logopage" || route === "home"}
        <GkAboutMisc {gk} {route} />
      {:else}
        <Viewport {sim} {ua} />
      {/if}
    </div>
    {#if gk.shot && route === "web"}<GkShot {gk} {host} />{/if}
  </div>
  {#if gk.findOpen && !at}<GkFind {gk} classic={findClassic} />{/if}
</div>

<style>
  .gk-blank { height: 100%; background: var(--f-content); }
  .zap :global(.pr *:hover) { outline: 2px solid #e22850; outline-offset: -1px; cursor: crosshair; background: rgba(226, 40, 80, .08); }
</style>
