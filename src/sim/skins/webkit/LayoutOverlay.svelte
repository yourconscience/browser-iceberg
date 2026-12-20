<!--
  Draws what a layout engine sees over the live page: the line boxes of the text (Ladybird's "Show
  Line Box Borders") or the blocks with the worker that laid each one out (Servo, Flow). It reads
  the real boxes of the page area inside `host` and follows its scrolling.
-->
<script lang="ts" module>
  export interface Box { x: number; y: number; w: number; h: number; n: number; tag: string }
  /** Boxes of the page inside host, in page coordinates. */
  export function boxesOf(host: Element | null | undefined, kind: "lines" | "blocks"): Box[] {
    const vp = host?.querySelector(".vp"), pr = vp?.querySelector(".pr");
    if (!vp || !pr) return [];
    const o = vp.getBoundingClientRect(), k = o.width / (vp as HTMLElement).offsetWidth || 1, out: Box[] = [];
    const push = (r: DOMRect, tag: string) => { if (r.width > 1 && r.height > 1 && out.length < 700) out.push({ x: (r.left - o.left) / k + vp.scrollLeft, y: (r.top - o.top) / k + vp.scrollTop, w: r.width / k, h: r.height / k, n: out.length, tag }); };
    if (kind === "lines") {
      const w = document.createTreeWalker(pr, NodeFilter.SHOW_TEXT);
      for (let n = w.nextNode(); n; n = w.nextNode()) { if (!n.textContent!.trim()) continue; const r = document.createRange(); r.selectNodeContents(n); for (const q of r.getClientRects()) push(q, "#text"); }
    } else for (const e of pr.querySelectorAll("h1, h2, h3, p, li, tr, dt, dd, img, form, hr, pre, marquee")) if (!e.closest("li ul, li ol") || e.tagName === "LI") push(e.getBoundingClientRect(), e.tagName.toLowerCase());
    return out;
  }
</script>

<script lang="ts">
  interface Props { host: HTMLElement | undefined; kind: "lines" | "blocks"; version: unknown; color?: (b: Box) => string; tag?: (b: Box) => string; onboxes?: (b: Box[]) => void }
  let { host, kind, version, color = () => "#1fa34a", tag, onboxes }: Props = $props();
  let boxes = $state.raw<Box[]>([]);
  let sx = $state(0), sy = $state(0);
  $effect(() => {
    version; kind;
    const vp = host?.querySelector(".vp") as HTMLElement | null;
    if (!vp) return;
    let raf = 0;
    const read = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => { boxes = boxesOf(host, kind); onboxes?.(boxes); }); };
    const scroll = () => { sx = vp.scrollLeft; sy = vp.scrollTop; };
    read(); scroll();
    vp.addEventListener("scroll", scroll, { passive: true });
    const ro = new ResizeObserver(read);
    ro.observe(vp);
    const pr = vp.querySelector(".pr");
    if (pr) ro.observe(pr);
    return () => { cancelAnimationFrame(raf); vp.removeEventListener("scroll", scroll); ro.disconnect(); };
  });
</script>

<div class="lo" aria-hidden="true"><div style:transform="translate({-sx}px,{-sy}px)">
  {#each boxes as b (b.n)}<i class={kind} style:left="{b.x}px" style:top="{b.y}px" style:width="{b.w}px" style:height="{b.h}px" style:--c={color(b)}>{#if tag}<b>{tag(b)}</b>{/if}</i>{/each}
</div></div>

<style>
  .lo { position: absolute; inset: 0; overflow: hidden; pointer-events: none; z-index: 4; }
  i { position: absolute; box-sizing: border-box; border: 1px solid var(--c); font-style: normal; }
  .blocks { background: color-mix(in srgb, var(--c) 20%, transparent); transition: background .15s; }
  b { position: absolute; right: 0; top: 0; padding: 0 4px; background: var(--c); color: #fff; font: 600 10px/14px system-ui, sans-serif; }
</style>
