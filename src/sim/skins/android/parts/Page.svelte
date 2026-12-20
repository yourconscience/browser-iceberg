<!--
  The page area of a phone browser: the shared Viewport plus what phones add to it: pull to refresh,
  toolbars that hide while scrolling, a long press on a link, the desktop site at 980 px, forced dark
  pages, lower image quality (images are really re-encoded), and ads for browsers that block them.
-->
<script lang="ts" module>
  /** Bytes of the images of the current page before and after re-encoding. */
  export interface Saved { before: number; after: number; images: number }
</script>

<script lang="ts">
  import type { Snippet } from "svelte";
  import Viewport from "$sim/Viewport.svelte";
  import Icon from "$lib/Icon.svelte";
  import Ads from "./Ads.svelte";
  import type { Mob } from "./mob.svelte";

  interface Props {
    m: Mob<any>;
    ua?: string;
    /** Page follows the dark theme. */
    dark?: boolean;
    /** CSS filter over the page (night modes, Dark Reader). */
    filter?: string;
    /** The filter inverts colours: turn the pictures back. */
    inverted?: boolean;
    /** CSS of a user style, applied to the page only. */
    style?: string;
    /** Show the ads a blocker would remove, and the cookie wall. */
    ads?: boolean;
    cookies?: boolean;
    /** Scale for images: 1 = untouched, 0.5 and less = re-encoded small. */
    quality?: number;
    onsaved?: (s: Saved) => void;
    pull?: boolean;
    /** Something on top of the page that scrolls with nothing: infobars, players. */
    children?: Snippet;
    class?: string;
  }
  let { m, ua = "modern", dark = false, filter = "", inverted = false, style = "", ads = false, cookies = ads, quality = 1, onsaved, pull = true, children, class: cls = "" }: Props = $props();
  const sim = $derived(m.sim);

  let box: HTMLDivElement;
  let w = $state(400);
  let drag = $state(0);
  let spinning = $state(false);
  const scaled = $derived(m.desktop && m.page);
  const k = $derived(scaled ? w / 980 : 1);

  // Dark pages follow the skin's own theme, not only the site's.
  $effect(() => {
    const want = dark ? undefined : 0, has = sim.capsOverride.dark;
    if (want === has) return;
    const o = { ...sim.capsOverride };
    if (want === undefined) delete o.dark; else o.dark = want;
    sim.capsOverride = o;
  });
  $effect(() => { sim.url; sim.ti; m.bar = true; });

  // Hide the toolbar on the way down, bring it back on the way up.
  let last = 0;
  function onscroll(e: Event) {
    const t = e.target as HTMLElement;
    if (!t.classList?.contains("vp")) return;
    const y = t.scrollTop, d = y - last;
    if (Math.abs(d) < 6) return;
    last = y;
    const end = y + t.clientHeight > t.scrollHeight - 4;
    if (d > 0 && y > 90 && !end) m.bar = false;
    else if (d < 0 || y < 30) m.bar = true;
  }

  // Pull to refresh and long press.
  let start: { x: number; y: number; t: number } | null = null;
  let hold: ReturnType<typeof setTimeout> | undefined;
  let held = false;
  function down(e: PointerEvent) {
    held = false;
    const vp = box.querySelector<HTMLElement>(".vp");
    start = { x: e.clientX, y: e.clientY, t: vp?.scrollTop ?? 1 };
    const a = (e.target as Element).closest?.("a[href]");
    clearTimeout(hold);
    if (a && box.contains(a)) hold = setTimeout(() => link(a), 520);
  }
  function link(a: Element) {
    held = true;
    m.ctx = { href: a.getAttribute("href")!, text: (a.textContent || "").trim() };
  }
  function move(e: PointerEvent) {
    if (!start) return;
    const dy = e.clientY - start.y, dx = e.clientX - start.x;
    if (Math.abs(dy) + Math.abs(dx) > 8) clearTimeout(hold);
    if (pull && start.t <= 0 && dy > 12 && dy > Math.abs(dx) * 1.5 && e.pointerType !== "mouse") drag = Math.min(110, (dy - 12) * 0.55);
  }
  function up() {
    clearTimeout(hold);
    if (drag > 62) { spinning = true; sim.reload(); sim.later(() => (spinning = false), 700); }
    drag = 0;
    start = null;
  }
  function click(e: MouseEvent) { if (held) { e.preventDefault(); e.stopPropagation(); held = false; } }
  function menu(e: MouseEvent) {
    const a = (e.target as Element).closest?.("a[href]");
    if (a && box.contains(a)) { e.preventDefault(); if (!m.ctx) link(a); held = false; }
  }

  // Lower image quality for real: draw each picture small, save it as a JPEG, show that.
  $effect(() => {
    const p = sim.page;
    if (!p || quality >= 1 || !box) return;
    sim.ti;
    const s: Saved = { before: 0, after: 0, images: 0 };
    let alive = true;
    const jobs = [...box.querySelectorAll<HTMLImageElement>(".pr img:not([data-lq])")].map(async (img) => {
      img.dataset.lq = "1";
      const src = img.src;
      const it = new Image();
      it.src = src;
      await it.decode().catch(() => {});
      if (!alive || !it.naturalWidth) return;
      const iw = img.width || it.naturalWidth, ih = img.height || it.naturalHeight;
      const c = document.createElement("canvas");
      const full = document.createElement("canvas");
      full.width = iw * 2; full.height = ih * 2;
      full.getContext("2d")!.drawImage(it, 0, 0, full.width, full.height);
      c.width = Math.max(6, Math.round(iw * quality)); c.height = Math.max(6, Math.round(ih * quality));
      const g = c.getContext("2d")!;
      g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height);
      g.drawImage(it, 0, 0, c.width, c.height);
      const out = c.toDataURL("image/jpeg", 0.25 + quality * 0.5);
      s.before += Math.round(full.toDataURL("image/png").length * 0.75);
      s.after += Math.round(out.length * 0.75);
      s.images++;
      img.width = iw; img.height = ih;
      img.src = out;
    });
    if (jobs.length) void Promise.all(jobs).then(() => { if (alive && s.images) onsaved?.(s); });
    return () => { alive = false; };
  });
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div class="pg {cls}" bind:this={box} bind:clientWidth={w} onscrollcapture={onscroll} onpointerdown={down} onpointermove={move} onpointerup={up} onpointercancel={up} onclickcapture={click} oncontextmenu={menu}>
  {#if drag || spinning}
    <div class="ptr" class:spin={spinning} style:transform="translate(-50%, {spinning ? 46 : drag}px) rotate({drag * 3}deg)"><Icon name="arrow-clockwise" /></div>
  {/if}
  {#if ads && m.web && !sim.tab?.busy}<Ads {m} {cookies} />{/if}
  {#if style}{@html `<style>.an-vp .pr { ${style.replace(/[<>{}]/g, "")} }</style>`}{/if}
  <div class="fr" class:inverted style:filter={filter || null}>
    <div class="fit" style:width={scaled ? "980px" : null} style:height={scaled ? `${100 / k}%` : null} style:transform={scaled ? `scale(${k})` : null}>
      <Viewport {sim} {ua} class="an-vp" />
    </div>
  </div>
  {@render children?.()}
</div>

<style>
  .pg { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; background: var(--a-page, #fff); }
  .fr { position: relative; flex: 1; min-height: 0; overflow: hidden; }
  .fit { position: absolute; left: 0; top: 0; width: 100%; height: 100%; transform-origin: 0 0; container-type: inline-size; }
  .fit :global(.an-vp) { background: var(--a-page, #fff); scrollbar-width: none; }
  .inverted :global(img) { filter: invert(1) hue-rotate(180deg); }
  .ptr { position: absolute; left: 50%; top: -42px; z-index: 5; width: 40px; height: 40px; display: grid; place-items: center; border-radius: 50%; background: var(--a-pop); color: var(--a-acc); font-size: 22px; box-shadow: 0 3px 12px rgba(0, 0, 0, .25); }
  .ptr.spin :global(svg) { animation: an-spin .6s linear infinite; }
</style>
