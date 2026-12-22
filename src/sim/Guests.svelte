<!--
  Desktop app only: the real pages of a simulated browser, one <webview> guest for each tab that shows
  one, laid over the page area of the Viewport. A guest lives while its tab shows a real page and the
  Viewport is mounted; the main process keeps its history, so a tab that comes back goes on from there.
  Why <webview> and not an iframe or a WebContentsView: docs/LIVE-WEB.md.
-->
<script lang="ts">
  import type { Sim, Tab } from "$lib/sim.svelte";
  import { bridge, isReal, profileOf, schemeAt, toReal, type GuestEvent } from "$lib/web/real";
  import { prefs } from "$lib/prefs.svelte";
  import { display } from "$lib/web/web.js";
  import { copied, failed, moved } from "$lib/live";
  import { listen } from "./guests";

  let { sim }: { sim: Sim } = $props();
  // By id, not by place: a guest that moves in the document would start over.
  const tabs = $derived(sim.tabs.filter((t) => t.page?.live).sort((a, b) => a.id - b.id));
  const scripts = $derived(!!sim.caps.js);

  $effect(() => { void bridge!.theme(prefs.theme === "auto" ? "system" : prefs.theme); });

  function guest(t: Tab, scripts: boolean) {
    return (box: HTMLElement) => {
      const w = document.createElement("webview") as any;
      let there = $state(false), ready = $state(false), sent = -1;
      w.setAttribute("partition", profileOf(sim.b));
      // Lets a request for a new window reach the main process, which never opens one: it becomes a tab here.
      w.setAttribute("allowpopups", "");
      // NetSurf and the proxy browsers ran no scripts.
      if (!scripts) w.setAttribute("webpreferences", "javascript=no");
      // The main process learns the tab from this address and never loads it.
      w.setAttribute("src", `about:blank#${t.id}`);
      // On the way back to a page of the .ice web the guest stays in view until that page is there,
      // but the tab is no longer the guest's: nothing it says counts.
      const on = (type: string, fn: (e: any) => void) => w.addEventListener(type, (e: any) => { if (isReal(t.h[t.i])) fn(e); });
      const mine = () => t === sim.tab;
      const arrive = () => { t.busy = false; t.progress = 1; };

      on("dom-ready", () => { ready = true; });
      on("did-start-loading", () => { t.busy = true; t.progress = Math.max(0.1, t.progress === 1 ? 0 : t.progress); });
      on("did-stop-loading", async () => {
        // After Stop nothing is awaited, and the guest's "started" may have come late: the tab is at rest all the same.
        if (t.wait) { if (t.ask === null) arrive(); return; }
        arrive();
        t.title = w.getTitle() || t.title; // a restored history brings its titles without an event
        void copied(sim, t, scripts ? w.executeJavaScript("document.documentElement.outerHTML") : null);
      });
      on("page-title-updated", (e) => { t.title = e.title; if (t.page) t.page.title = e.title; });
      on("did-fail-load", (e) => { if (e.isMainFrame && e.errorCode !== -3) failed(sim, t, e.errorDescription || "ERR_FAILED"); });
      on("render-process-gone", () => failed(sim, t, "ERR_PAGE_CRASHED"));
      on("update-target-url", (e) => { if (mine()) sim.status = e.url ? display(fromHover(e.url), sim.modern) : ""; });
      on("found-in-page", (e) => { if (sim.find && mine()) { sim.find.count = e.result.matches; if (e.result.activeMatchOrdinal) sim.find.index = e.result.activeMatchOrdinal - 1; } });
      // Menus of the skins close on a press outside them; a press inside a guest never reaches this document.
      on("focus", () => box.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })));

      const off = listen((e: GuestEvent) => {
        if (e.tab !== t.id) return;
        if (e.type === "attached") there = true;
        else if (!isReal(t.h[t.i])) return;
        else if (e.type === "moved") { if (e.n === sent) moved(sim, t, e.url, e.index); }
        else if (e.type === "open") sim.newTab(e.url);
        else document.body.dispatchEvent(new KeyboardEvent("keydown", { ...e, bubbles: true, cancelable: true }));
      });

      // Every load of this tab: a typed address, back, forward, reload. A copy of a tab was never asked to load: 0.
      // After Stop there is nothing to load, but a new guest of a page that was there before brings it back.
      $effect(() => {
        const back = t.ask === null && sent < 0 && t.hi?.[t.i] !== undefined;
        const n = t.ask === undefined || back ? 0 : t.ask, url = isReal(t.h[t.i]) && toReal(t.h[t.i], schemeAt(t));
        if (!there || !url || n === null || n === sent) return;
        sent = n;
        t.wait = true;
        void bridge!.go({ tab: t.id, url, index: t.hi?.[t.i] ?? null, n });
      });
      $effect(() => { if (ready) w.setZoomFactor(sim.zoom); });
      $effect(() => { if (ready) w.setAudioMuted(t.muted); });
      $effect(() => { if (mine()) { sim.guest = { stop: () => { void bridge!.stop(t.id); arrive(); }, selectAll: () => { if (ready) w.selectAll(); } }; return () => { sim.guest = null; }; } });

      let q = "", at = 0;
      $effect(() => {
        const f = mine() ? sim.find : null;
        if (!ready) return;
        if (!f?.q) { if (q) w.stopFindInPage("clearSelection"); q = ""; return; }
        if (f.q !== q) { q = f.q; at = 0; w.findInPage(q); }
        else if (f.index !== at) { const d = f.index - at; at = f.index; w.findInPage(q, { forward: d === 1 || d < -1, findNext: false }); }
      });

      box.append(w);
      return () => { off(); w.remove(); };
    };
  }
  /** Hovering must not teach the scheme of a host: only the shape is wanted here. */
  const fromHover = (u: string) => u.replace(/^https?:\/\//i, "");
</script>

{#each tabs as t (t.id)}
  <div class="guest" class:on={t === sim.tab} {@attach guest(t, scripts)}></div>
{/each}

<style>
  .guest { position: absolute; inset: 0; visibility: hidden; background: #fff; }
  /* Not "visible": skins hide whole panes with their Viewport in them. */
  .guest.on { visibility: inherit; }
  .guest :global(webview) { position: absolute; inset: 0; }
</style>
