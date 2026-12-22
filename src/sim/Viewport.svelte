<!--
  The page area of every graphical skin: renders the current tab's page of the .ice web with the
  browser's capabilities (no images before 1993, no CSS before 1996, ...), follows links and forms,
  highlights find-in-page matches, applies zoom, and reveals dial-up pages top to bottom.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { normalize, display } from "$lib/sim.svelte";
  import { prefs } from "$lib/prefs.svelte";

  interface Props {
    sim: Sim;
    /** Default stylesheet family of the page: modern, ns, ie, x, next, mono, classic, mini, tv, ds, dos. */
    ua?: string;
    /** Extra class on the scrolling element (scrollbar styles etc.). */
    class?: string;
    /** WorldWideWeb and Amaya: the page is editable and links open on double click. */
    editable?: boolean;
    /** Erwise: the skin itself decides what a click and a double click on a link do. */
    onlink?: (a: HTMLAnchorElement, double: boolean) => void;
  }
  let { sim, ua = "modern", class: cls = "", editable = false, onlink }: Props = $props();

  let scroller: HTMLDivElement;
  let root: HTMLDivElement;
  let clock: ReturnType<typeof setInterval> | undefined;
  let lastPage: unknown = null;

  const caps = $derived(sim.caps);
  const page = $derived(sim.page);
  const classes = $derived(
    ["pr", "ua-" + ua, ...Object.keys(caps).filter((k) => caps[k]).map((k) => "f-" + k), caps.dark && sim.dark ? "dk" : ""].join(" "),
  );

  // After each new page: period fix-ups, the test page clock, the dial-up reveal.
  $effect(() => {
    const p = page;
    if (!root || !p) return;
    clearInterval(clock);
    if (!caps.img) root.querySelectorAll("img").forEach((i) => i.replaceWith(Object.assign(document.createElement("span"), { className: "img-alt", textContent: i.alt || "[IMAGE]" })));
    if (!caps.marquee || prefs.reducedMotion) root.querySelectorAll("marquee").forEach((m) => { const s = document.createElement("span"); s.className = "mq-static"; s.innerHTML = m.innerHTML; m.replaceWith(s); });
    if (p.js === "clock" && caps.js) {
      const tick = () => root.querySelectorAll<HTMLElement>("[data-clock]").forEach((e) => (e.textContent = new Date().toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB")));
      tick();
      clock = setInterval(tick, 1000);
    }
    if (p !== lastPage) {
      const fresh = lastPage !== null;
      lastPage = p;
      scroller.scrollTop = 0;
      if (fresh && sim.year < 2000 && sim.b.sim.lat > 200 && !prefs.reducedMotion) {
        root.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], { duration: Math.min(900, sim.b.sim.lat), easing: "steps(6)" });
      }
    }
    return () => clearInterval(clock);
  });

  // Find in page through the CSS Custom Highlight API, so the page DOM stays untouched.
  $effect(() => {
    const f = sim.find;
    const H = (globalThis as any).Highlight;
    const reg = (CSS as any).highlights as Map<string, unknown> | undefined;
    reg?.delete("sim-find"); reg?.delete("sim-find-cur");
    if (!f || !f.q || !root || !reg || !H) return;
    page; // re-run on navigation
    const q = f.q.toLowerCase();
    const ranges: Range[] = [];
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    for (let n = walker.nextNode(); n; n = walker.nextNode()) {
      const text = n.textContent!.toLowerCase();
      for (let i = text.indexOf(q); i >= 0; i = text.indexOf(q, i + q.length)) {
        const r = document.createRange();
        r.setStart(n, i); r.setEnd(n, i + q.length);
        ranges.push(r);
      }
    }
    if (f.count !== ranges.length) f.count = ranges.length;
    if (!ranges.length) return;
    const cur = ranges[Math.min(f.index, ranges.length - 1)];
    reg.set("sim-find", new H(...ranges));
    reg.set("sim-find-cur", new H(cur));
    cur.startContainer.parentElement?.scrollIntoView({ block: "center", behavior: prefs.reducedMotion ? "auto" : "smooth" });
  });

  // svelte-ignore state_referenced_locally
  sim.selectAll = () => {
    const s = getSelection();
    if (!s || !root) return;
    s.removeAllRanges();
    const r = document.createRange();
    r.selectNodeContents(root);
    s.addRange(r);
  };

  function follow(href: string) {
    if (/^https?:/.test(href)) return false;
    sim.go(href);
    return true;
  }
  function onclick(e: MouseEvent) {
    const a = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
    if (!a || !root.contains(a)) return;
    if (onlink) { e.preventDefault(); return onlink(a, false); }
    const href = a.getAttribute("href")!;
    if (/^https?:/.test(href)) { a.target = "_blank"; a.rel = "noopener"; return; }
    e.preventDefault();
    if (editable) return;
    sim.sound(sim.year < 2008 ? "click-retro" : "click");
    follow(href);
  }
  function ondblclick(e: MouseEvent) {
    const a = (e.target as Element).closest("a[href]") as HTMLAnchorElement | null;
    if (a && onlink && root.contains(a)) { e.preventDefault(); return onlink(a, true); }
    if (a && editable && root.contains(a)) { e.preventDefault(); follow(a.getAttribute("href")!); }
  }
  function onsubmit(e: SubmitEvent) {
    const f = e.target as HTMLFormElement;
    if (!root.contains(f)) return;
    e.preventDefault();
    // An empty search box: put the cursor in it instead of loading nothing.
    const box = f.querySelector<HTMLInputElement>('input[name="q"]');
    if (box && !box.value.trim()) { box.focus(); return; }
    const q = new URLSearchParams(new FormData(f) as any).toString();
    sim.go((f.getAttribute("action") || sim.url) + (q ? "?" + q : ""));
  }
  function onpointerover(e: PointerEvent) {
    const a = (e.target as Element).closest?.("a[href]");
    if (!a || !root.contains(a)) return;
    const href = a.getAttribute("href")!;
    sim.status = /^https?:/.test(href) ? href : display(normalize(href) || href, sim.modern);
  }
  function onpointerout(e: PointerEvent) {
    if ((e.target as Element).closest?.("a[href]")) sim.status = "";
  }
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
<div class="vp {cls}" bind:this={scroller} {onclick} {ondblclick} {onsubmit} {onpointerover} {onpointerout}>
  <div class={classes} lang={sim.lang} bind:this={root} contenteditable={editable ? "true" : undefined} spellcheck="false" style:zoom={sim.zoom === 1 ? null : sim.zoom}>
    {@html page?.html ?? ""}
  </div>
</div>

<style>
  .vp { position: relative; height: 100%; overflow: auto; overscroll-behavior: contain; background: #fff; }
  .vp :global(.pr[contenteditable="true"]) { outline: 0; }
  :global(::highlight(sim-find)) { background: #ffe94d; color: #000; }
  :global(::highlight(sim-find-cur)) { background: #ff9632; color: #000; }
</style>
