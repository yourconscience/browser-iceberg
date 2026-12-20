<!--
  The page as Puffin shows it: the "server" draws it (snap.ts) and sends JPEG strips, the phone puts
  them one under another. The real page lies under the picture, invisible: it takes the taps and the
  text, and every change on it is drawn again. Only strips that changed are sent and counted.
-->
<script lang="ts" module>
  export interface Sent { bytes: number; strips: number; all: number; fresh: boolean }
</script>
<script lang="ts">
  import { untrack } from "svelte";
  import { prefs } from "$lib/prefs.svelte";
  import type { Mob } from "../parts/mob.svelte";
  import type { LinkNav } from "../../oldphones/kit/nav.svelte";
  import Page from "../parts/Page.svelte";
  import { draw, strips, type Strip } from "./snap";
  interface Props { m: Mob<any>; nav: LinkNav; /** Picture quality, 1 to 5. */ q: number; /** Show the seams between strips and their weight. */ seams: boolean; onsent: (s: Sent) => void }
  let { m, nav, q, seams, onsent }: Props = $props();
  const K = [0.4, 0.65, 1, 1.5, 2], J = [0.16, 0.3, 0.5, 0.68, 0.85];
  let box = $state<HTMLDivElement>();
  let list = $state.raw<Strip[]>([]);
  let shown = $state(0);
  let live = $state(false);
  let turn = 0, again = false, timer: ReturnType<typeof setTimeout> | undefined, feed: ReturnType<typeof setInterval> | undefined;
  let typing = $state.raw<HTMLElement | null>(null);
  let marks = $state.raw<{ x: number; y: number; w: number; h: number; on: boolean }[]>([]);
  // Compared by value: the settings object is replaced every time the counter moves.
  const level = $derived(q), page = $derived(m.sim.page);
  const pr = () => box?.querySelector<HTMLElement>(".an-vp .pr") ?? null;

  function ask(fresh: boolean, ms = fresh ? 20 : 130) { again ||= fresh; clearTimeout(timer); timer = setTimeout(() => { const f = again; again = false; void send(f); }, ms); }
  async function send(fresh: boolean) {
    const el = pr(), my = ++turn, k = K[level - 1];
    if (!el || m.sim.tab?.busy) return;
    try {
      const s = await strips(await draw(el, k), k, J[level - 1]);
      if (my !== turn) { again ||= fresh; return; }
      let bytes = 0, n = 0;
      const next = s.map((x, i) => { const o = list[i]; if (!fresh && o && o.url === x.url && o.y === x.y) return o; bytes += x.bytes; n++; return x; });
      list = next;
      live = false;
      clearInterval(feed);
      if (fresh && !prefs.reducedMotion) { shown = 0; feed = setInterval(() => { shown++; if (shown >= list.length) clearInterval(feed); }, 55); } else shown = list.length;
      if (n) onsent({ bytes, strips: n, all: list.length, fresh });
    } catch { if (my === turn) live = true; }
  }
  /** The whole page as one file, for "Save the picture". */
  export async function picture(): Promise<Blob | null> { const el = pr(); if (!el) return null; const c = await draw(el, 2); return new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.85)); }

  $effect(() => { page; level; list = []; shown = 0; marks = []; untrack(() => nav.set(null)); ask(true); });
  $effect(() => {
    const el = pr(), vp = box?.querySelector<HTMLElement>(".an-vp");
    if (!el || !vp) return;
    nav.host = box!;
    const mo = new MutationObserver(() => ask(false)), ro = new ResizeObserver(() => ask(false));
    mo.observe(el, { childList: true, characterData: true, subtree: true });
    ro.observe(el);
    const inp = () => ask(false, 90), foc = (e: FocusEvent) => (typing = (e.target as HTMLElement).matches("input:not([type=submit])") ? (e.target as HTMLElement) : null), blur = () => (typing = null);
    vp.addEventListener("input", inp); vp.addEventListener("focusin", foc); vp.addEventListener("focusout", blur);
    return () => { mo.disconnect(); ro.disconnect(); clearTimeout(timer); clearInterval(feed); turn++; vp.removeEventListener("input", inp); vp.removeEventListener("focusin", foc); vp.removeEventListener("focusout", blur); if (nav.host === box) nav.host = null; };
  });
  // Words found on the page are marked on top of the picture.
  $effect(() => {
    const f = m.sim.find, n = f?.count, i = f?.index;
    if (!f || !n) { marks = []; return; }
    const id = setTimeout(() => {
      const reg = (CSS as unknown as { highlights?: Map<string, Iterable<Range>> }).highlights, vp = nav.vp, out: typeof marks = [];
      if (!reg || !vp) return;
      const v = vp.getBoundingClientRect(), s = v.width / (vp.offsetWidth || 1);
      for (const name of ["sim-find", "sim-find-cur"]) for (const r of reg.get(name) ?? []) for (const c of r.getClientRects()) out.push({ x: (c.left - v.left) / s + vp.scrollLeft, y: (c.top - v.top) / s + vp.scrollTop, w: c.width / s, h: c.height / s, on: name !== "sim-find" });
      marks = out;
    }, i === 0 ? 90 : 30);
    return () => clearTimeout(id);
  });
  const ringOf = (e: HTMLElement | null) => { void shown; if (!e?.isConnected || !nav.vp) return null; const b = nav.box(e); return { x: b.left, y: b.top, w: b.right - b.left, h: b.bottom - b.top }; };
  const ring = $derived(ringOf(nav.cur ?? typing));
  /** The layer moves into the scrolling element, over the page. */
  const into = (el: HTMLElement) => { box?.querySelector(".an-vp")?.append(el); return () => el.remove(); };
</script>

<div class="cloud" class:live bind:this={box}>
  <Page {m} pull={false} />
  {#if box}
    <div class="layer" class:seams aria-hidden="true" {@attach into}>
      {#each list as s, i (i)}{#if i < shown}<span class="strip" style:top="{s.y}px" style:height="{s.h + 0.5}px"><img src={s.url} alt="" draggable="false" class:rough={q < 3} />{#if seams}<em>{(s.bytes / 1024).toFixed(1)} {m.t("КБ", "KB")}</em>{/if}</span>{/if}{/each}
      {#each marks as x, i (i)}<i class="mk" class:on={x.on} style:left="{x.x}px" style:top="{x.y}px" style:width="{x.w}px" style:height="{x.h}px"></i>{/each}
      {#if ring}<i class="ring" style:left="{ring.x - 3}px" style:top="{ring.y - 3}px" style:width="{ring.w + 6}px" style:height="{ring.h + 6}px"></i>{/if}
    </div>
  {/if}
  {#if !live && shown === 0 && !m.sim.tab?.busy}<p class="wait" role="status"><i></i>{m.t("Сервер рисует страницу", "The server is drawing the page")}</p>{/if}
</div>

<style>
  .cloud { position: relative; flex: 1; min-height: 0; display: flex; flex-direction: column; background: #eef1f4; } .cloud :global(.an-vp .pr) { opacity: 0; } .cloud.live :global(.an-vp .pr) { opacity: 1; } .live .layer { display: none; }
  .layer { position: absolute; left: 0; top: 0; width: 100%; height: 0; pointer-events: none; } .strip { position: absolute; left: 0; width: 100%; overflow: hidden; animation: come .16s; } @keyframes come { from { opacity: 0; } } .strip img { display: block; width: 100%; height: 100%; } .rough { image-rendering: pixelated; }
  .seams .strip { box-shadow: inset 0 0 0 1px rgba(30, 115, 190, .75); } em { position: absolute; right: 2px; top: 2px; padding: 0 5px; background: rgba(30, 115, 190, .88); color: #fff; font: 500 11px/16px var(--a-font); }
  .mk { position: absolute; background: rgba(255, 224, 0, .45); } .mk.on { background: rgba(255, 130, 0, .6); } .ring { position: absolute; border: 2px solid var(--h-acc); border-radius: 3px; background: color-mix(in srgb, var(--h-acc) 14%, transparent); }
  .wait { position: absolute; left: 0; right: 0; top: 34%; margin: 0; display: grid; justify-items: center; gap: 12px; color: #66707a; font-size: 14px; } .wait i { width: 30px; height: 30px; border: 3px solid #c4ccd4; border-top-color: var(--h-acc); border-radius: 50%; animation: r .8s linear infinite; } @keyframes r { to { transform: rotate(1turn); } }
</style>
