<!--
  The iceberg: the home of both versions. The best known browsers are above the water, the deeper
  the rarer and older, the first browser lies on the seabed. Contract with App.svelte:
  props: selected (id | null), paused (a simulation covers the page), onselect(id | null), onlaunch(id), onmode(mode)
  exported: stationEl(id) -> the browser's chip (the View Transition morph source),
            focus(id) -> Promise (scroll to it), travel(fromId, toId) -> Promise (swim along the link)
-->
<script lang="ts">
  import { onMount, tick } from "svelte";
  import { browsersOf, byId, childrenOf, nameOf, parentsOf, years } from "$lib/catalog";
  import { prefs, tr, type Mode } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import { music, type SceneId } from "$lib/music";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { carve, type Ice } from "./ice";
  import { tiersOf } from "./tiers";
  import { browsersCount, REPO } from "./text";
  import Header from "./Header.svelte";
  import Search from "./Search.svelte";
  import Video from "./Video.svelte";
  import Light from "./Light.svelte";
  import CURSED from "./cursed.json";
  import "./cursed.css";

  interface Props { selected: string | null; paused?: boolean; onselect: (id: string | null) => void; onlaunch: (id: string) => void; onmode: (m: Mode) => void }
  let { selected, paused = false, onselect, onlaunch, onmode }: Props = $props();

  const L = $derived(prefs.lang);
  const tiers = $derived(tiersOf(prefs.mode).map((t) => ({ ...t, list: t.ids.map((id) => byId[id]) })));
  /** Water from the surface to the seabed, one step per tier; an extra tier gets a shade in between. */
  const water = $derived(tiers.length > 6
    ? ["var(--w0)", "var(--w1)", "var(--w2)", "color-mix(in srgb, var(--w2) 45%, var(--w3))", "var(--w3)", "var(--w4)", "var(--w5)"]
    : ["var(--w0)", "var(--w1)", "var(--w2)", "var(--w3)", "var(--w4)", "var(--w5)"]);
  const total = $derived(browsersOf(prefs.mode).length);
  const title = $derived(prefs.mode === "mobile" ? tr("Айсберг мобильных браузеров", "The Mobile Browser Iceberg") : tr("Айсберг браузеров", "The Browser Iceberg"));
  const lead = $derived(prefs.mode === "mobile"
    ? tr(`${browsersCount(total)} для телефонов от 1996 года до наших дней. Ныряйте глубже, читайте истории и запускайте любой прямо здесь.`, `${total} phone browsers from 1996 to today. Dive deeper, read their stories and launch any of them right here.`)
    : tr(`${browsersCount(total)} от 1990 года до наших дней. Ныряйте глубже, читайте истории и запускайте любой прямо здесь.`, `${total} browsers from 1990 to today. Dive deeper, read their stories and launch any of them right here.`));
  // The other iceberg, named on the first screen: on phones its switch sits at the bottom and
  // looks like an app's tab bar, so people who came for Netscape did not find it.
  const FAMOUS: Record<Mode, string[]> = { desktop: ["netscape", "ie", "arc"], mobile: ["safari-ios", "blackberry", "operamini"] };
  const other = $derived<Mode>(prefs.mode === "mobile" ? "desktop" : "mobile");
  const otherCount = $derived(browsersOf(other).length);
  const famous = $derived(FAMOUS[other].filter((id) => byId[id]?.form === other).map((id) => nameOf(byId[id], L)).join(", "));
  // ---------- the cursed look: the same tiers as a meme chart ----------
  const look = $derived(prefs.cursed ? CURSED[prefs.mode] : null);
  const rnd = (n: number) => { const x = Math.sin(n * 127.1 + 11.7) * 43758.5453; return x - Math.floor(x); };
  /** Browsers and lore lines of one tier in one scattered order, always the same one. */
  const labels = $derived(tiers.map((t, i) => {
    const bs = t.list.map((b) => ({ b, lore: "" })), ls = (look?.[i].lore ?? []).map(([id, ru, en]) => ({ b: byId[id], lore: tr(ru, en) }));
    // Spread the lore evenly between the browsers.
    const n = ls.length, all = bs.map((x, k) => [(k + 0.5) / bs.length, x] as const).concat(ls.map((x, k) => [(k + 0.72) / n, x] as const));
    return all.sort((p, q) => p[0] - q[0]).map((p) => p[1]);
  }));
  const scatter = (i: number, k: number, lore: boolean) => {
    const a = rnd(i * 31 + k * 7 + 1), b = rnd(i * 17 + k * 13 + 5), c = rnd(i * 5 + k * 29 + 3);
    return `--dx:${((a - 0.5) * (wide ? 26 : 6)).toFixed(0)}px;--dy:${((b - 0.5) * (wide ? 26 : 6)).toFixed(0)}px;--fs:${(lore ? 15 + c * 4 : i === tiers.length - 1 ? 30 : 20 + c * 11).toFixed(0)}px`;
  };
  const UP = "\u030d\u0351\u0343\u0311\u0357", DOWN = "\u0316\u0332\u0347\u0359\u0323";
  const zalgo = (s: string) => [...s].map((ch, k) => ch + (k % 2 ? UP[(k * 3) % 5] + DOWN[(k * 2 + 1) % 5] : UP[(k * 7 + 1) % 5] + (k % 4 ? "" : DOWN[k % 5]))).join("");
  const LINE = ["#a04fa2", "#a04fa2", "#8a408d", "#6c3070", "#4f2253", "#331537", "#1c0b1f"];
  /** The photo's parts in page coordinates: the water's edge, the width of the ice, where the last tier starts. */
  let photo = $state({ water: 700, h: 3000, deep: 2400 });
  let eye = $state([0, 0]);
  function watch(e: PointerEvent) { if (look) { const x = e.clientX / innerWidth * 2 - 1, y = e.clientY / innerHeight * 2 - 1; eye = [x, y]; } }

  // ---------- music and light ----------
  /** The seven depths by number; the phones' iceberg has no tier for Arc's heirs. */
  const kind = (i: number) => i + (i > 2 ? 7 - tiers.length : 0);
  const kinds = $derived(tiers.map((_, i) => kind(i)));
  let light = $state<{ tops: number[]; peak: [number, number, number] }>({ tops: [], peak: [0, 0, 1] });
  let sceneTimer = 0;
  $effect(() => {
    const id = prefs.music && !paused ? (`${prefs.cursed ? "c" : "n"}${kind(tierNow)}` as SceneId) : null;
    clearTimeout(sceneTimer);
    // A fast scroll passes several depths: only the one where it stops gets its music.
    if (id) sceneTimer = window.setTimeout(() => music(id), 220); else music(null);
  });

  const metres = (d: number) => `${d < 0 ? "\u2212" : ""}${Math.abs(d).toLocaleString(L === "ru" ? "ru-RU" : "en-US")} ${tr("м", "m")}`;

  $effect(() => { document.title = title; });

  let root: HTMLElement;
  let ice = $state<Ice | null>(null);
  let wide = $state(true);
  let searchOpen = $state(false);
  let video: ReturnType<typeof Video>;

  // ---------- the ice ----------
  const chipEl = (id: string) => root?.querySelector<HTMLElement>(`.chip[data-id="${id}"]`) ?? null;
  /** Section tops and middles in page coordinates, for the depth gauge. */
  let marks: { top: number; mid: number; depth: number }[] = [];

  function draw() {
    if (!root) return;
    const r0 = root.getBoundingClientRect();
    const boxes = [...root.querySelectorAll<HTMLElement>(".chips")].map((c) => {
      const r = c.getBoundingClientRect();
      const rows = [...c.children].map((x) => x.getBoundingClientRect());
      const x0 = Math.min(...rows.map((x) => x.left)), x1 = Math.max(...rows.map((x) => x.right));
      return { x: (x0 + x1) / 2 - r0.left, w: x1 - x0, top: r.top - r0.top, bot: r.bottom - r0.top };
    });
    const secs = [...root.querySelectorAll<HTMLElement>(".tier")];
    const water = secs[0].getBoundingClientRect().bottom - r0.top;
    const page = r0.top + scrollY;
    marks = secs.map((s, i) => { const r = s.getBoundingClientRect(); return { top: r.top - r0.top + page, mid: (r.top + r.bottom) / 2 - r0.top + page, depth: tiers[i].depth }; });
    marks.push({ top: page + r0.height - 1, mid: page + r0.height, depth: tiers[tiers.length - 1].depth });
    wide = r0.width > 820;
    { const b = boxes[0], half = prefs.cursed ? Math.max(r0.width * 0.36, 300) : b.w / 2 + 20, high = prefs.cursed ? half * 1.2 : b.bot - b.top + (wide ? 210 : 72); light = { tops: [...secs.map((s) => s.getBoundingClientRect().top - r0.top + page), page + r0.height], peak: [prefs.cursed ? r0.width * 0.54 : b.x, water - high, half] }; }
    ice = carve(boxes, water, r0.width, r0.height);
    photo = { water, h: r0.height, deep: secs[secs.length - 1].getBoundingClientRect().top - r0.top - water };
    gauge();
  }
  let queued = 0;
  const redraw = () => { cancelAnimationFrame(queued); queued = requestAnimationFrame(draw); };
  // The other version or language: new chips, so a new iceberg, and the same tier stays in view.
  let shown = "";
  $effect(() => {
    const key = `${prefs.mode} ${prefs.lang} ${prefs.cursed}`;
    tiers;
    if (key === shown) return;
    const at = shown ? tierNow : 0, m = marks[at], within = m ? scrollY - m.top : 0;
    const moved = shown !== "" && scrollY > 80;
    shown = key;
    draw();
    if (moved && marks[at]) scrollTo({ top: marks[at].top + Math.min(within, marks[at + 1].top - marks[at].top - 200), behavior: "instant" });
  });

  // ---------- depth ----------
  let tierNow = $state(0);
  let depthNow = $state(0);
  function gauge() {
    if (marks.length < 2) return;
    const y = scrollY + innerHeight * 0.5;
    let i = 0;
    while (i < tiers.length - 1 && marks[i + 1].top <= y) i++;
    tierNow = i;
    if (i === 0) { depthNow = 0; return; }
    const a = y < marks[i].mid ? (i === 1 ? { mid: marks[1].top, depth: 0 } : marks[i - 1]) : marks[i];
    const b = y < marks[i].mid ? marks[i] : marks[i + 1];
    const f = Math.max(0, Math.min(1, (y - a.mid) / Math.max(1, b.mid - a.mid)));
    const d = a.depth + (b.depth - a.depth) * f;
    const step = d > -100 ? 1 : d > -1000 ? 10 : 50;
    depthNow = Math.round(d / step) * step || 0;
  }

  // ---------- scrolling ----------
  const HDR = () => (innerWidth <= 700 ? 58 : 64);
  const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const maxY = () => document.documentElement.scrollHeight - innerHeight;
  let ticket = 0;
  const stop = () => { ticket++; };
  function glide(to: number, dur = 0, each?: (f: number) => void): Promise<void> {
    const from = scrollY, goal = Math.max(0, Math.min(maxY(), to)), mine = ++ticket;
    if (prefs.reducedMotion || paused) { scrollTo({ top: goal, behavior: "instant" }); each?.(1); return Promise.resolve(); }
    const ms = dur || Math.min(1100, 320 + Math.abs(goal - from) * 0.28);
    if (!each && Math.abs(goal - from) < 2) return Promise.resolve();
    return new Promise((done) => {
      const t0 = performance.now();
      const step = (t: number) => {
        if (mine !== ticket) { each?.(1); return done(); }
        const f = Math.min(1, (t - t0) / ms);
        scrollTo({ top: from + (goal - from) * ease(f), behavior: "instant" });
        each?.(ease(f));
        if (f < 1) requestAnimationFrame(step); else done();
      };
      requestAnimationFrame(step);
    });
  }
  /** Where the page should stand so that the chip is in the free part of the screen. */
  function place(el: HTMLElement, id: string): { y: number; ok: boolean } {
    const r = el.getBoundingClientRect(), c = r.top + r.height / 2;
    const top = HDR(), bottom = !wide && selected === id ? innerHeight * 0.4 : innerHeight;
    const ok = c > top + 44 && c < bottom - (bottom === innerHeight ? 90 : 34);
    return { y: scrollY + c - (top + bottom) / 2, ok };
  }
  export async function focus(id: string): Promise<void> {
    await tick();
    const el = chipEl(id);
    if (!el) return;
    const p = place(el, id);
    if (!p.ok) await glide(p.y);
  }
  export function stationEl(id: string): HTMLElement | null {
    const el = chipEl(id);
    if (!el) return null;
    const p = place(el, id);
    if (!p.ok) { stop(); scrollTo({ top: Math.max(0, p.y), behavior: "instant" }); }
    return el;
  }
  function top() { void glide(0); }
  function home() { play("click"); if (selected) onselect(null); top(); }
  function curse() { play("chime"); if (selected) onselect(null); prefs.setTheme(prefs.cursed ? "auto" : "cursed"); void tick().then(() => scrollTo({ top: 0, behavior: "instant" })); }
  function dive() { play("click"); void glide(marks[1].top - HDR() + 1, 900); }

  // ---------- relatives ----------
  let hoverId = $state<string | null>(null);
  let timer = 0;
  function over(id: string, e: PointerEvent) {
    if (e.pointerType !== "mouse" || paused) return;
    clearTimeout(timer);
    timer = window.setTimeout(() => (hoverId = id), hoverId ? 40 : 120);
  }
  function out() { clearTimeout(timer); timer = window.setTimeout(() => (hoverId = null), 60); }
  function focusin(id: string, e: FocusEvent) { if ((e.currentTarget as HTMLElement).matches(":focus-visible")) { clearTimeout(timer); hoverId = id; } }

  let swim = $state<{ from: string; to: string; d: string; x: number; y: number; done: number } | null>(null);
  const hot = $derived(swim || paused ? null : (hoverId ?? selected));
  const rel = $derived.by(() => {
    const m = new Map<string, "p" | "c">();
    if (!hot || byId[hot]?.form !== prefs.mode) return m;
    for (const p of parentsOf(hot)) if (p.b.form === prefs.mode) m.set(p.b.id, "p");
    for (const c of childrenOf(hot)) if (c.b.form === prefs.mode && !m.has(c.b.id)) m.set(c.b.id, "c");
    return m;
  });
  const centre = (id: string): [number, number] | null => {
    const el = chipEl(id);
    if (!el) return null;
    const r = el.getBoundingClientRect(), r0 = root.getBoundingClientRect();
    return [r.left - r0.left + r.width / 2, r.top - r0.top + r.height / 2];
  };
  function curve(a: [number, number], b: [number, number]): string {
    const dy = b[1] - a[1], dx = b[0] - a[0];
    if (Math.abs(dy) < 30) { const k = Math.min(46, 18 + Math.abs(dx) * 0.12); return `M${a[0]} ${a[1]}C${a[0] + dx * 0.25} ${a[1] + k} ${b[0] - dx * 0.25} ${b[1] + k} ${b[0]} ${b[1]}`; }
    return `M${a[0]} ${a[1]}C${a[0]} ${a[1] + dy * 0.5} ${b[0]} ${b[1] - dy * 0.5} ${b[0]} ${b[1]}`;
  }
  const links = $derived.by(() => {
    ice; // redrawn means moved
    if (!hot || !rel.size) return [];
    const a = centre(hot);
    if (!a) return [];
    return [...rel.keys()].map((id) => centre(id)).filter((b) => !!b).map((b) => curve(a, b!));
  });

  /** From a running browser to its relative: the page swims along the link, a light goes ahead. */
  export async function travel(fromId: string, toId: string): Promise<void> {
    await tick();
    const a = centre(fromId), b = centre(toId);
    const el = chipEl(toId);
    if (!a || !b || !el) return;
    const goal = place(el, toId).y;
    if (prefs.reducedMotion) { await glide(goal); return; }
    const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    path.setAttribute("d", curve(a, b));
    const len = path.getTotalLength();
    swim = { from: fromId, to: toId, d: curve(a, b), x: a[0], y: a[1], done: 0 };
    await glide(goal, 900 + Math.min(900, len * 0.3), (f) => {
      if (!swim) return;
      const p = path.getPointAtLength(len * f);
      swim.x = p.x; swim.y = p.y; swim.done = f;
    });
    swim = null;
  }

  // ---------- picking ----------
  function pick(id: string) { play("click"); if (selected !== id) onselect(id); else void focus(id); }
  function random() {
    const pool = browsersOf(prefs.mode).filter((b) => b.id !== selected);
    play("click");
    onselect(pool[Math.floor(Math.random() * pool.length)].id);
  }
  function onbg(e: MouseEvent) {
    if (selected && !(e.target as HTMLElement).closest("button, a")) onselect(null);
  }
  function onkeydown(e: KeyboardEvent) {
    if (paused) return;
    if ((e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey)) { e.preventDefault(); searchOpen = !searchOpen; return; }
    if (e.key === "/" && !searchOpen && !e.metaKey && !e.ctrlKey && !e.altKey && !(e.target as HTMLElement).closest?.("input, textarea, select")) { e.preventDefault(); searchOpen = true; }
  }

  $effect(() => { document.documentElement.classList.toggle("locked", paused); });
  onMount(() => {
    const ro = new ResizeObserver(redraw);
    ro.observe(root);
    // Opened by a link to a card: start at that browser. Fonts change the layout, so look again then.
    const mine = ticket;
    if (selected) stationEl(selected);
    document.fonts?.ready.then(() => { redraw(); if (selected && ticket <= mine + 1) stationEl(selected); });
    return () => { ro.disconnect(); cancelAnimationFrame(queued); clearTimeout(timer); };
  });

  const bubbles = (i: number) => Array.from({ length: 5 }, (_, k) => `--x:${(k * 23 + i * 11) % 97}%;--s:${4 + ((k + i) % 4) * 3}px;--d:${11 + ((k * 5 + i) % 8)}s;--w:${-((k * 3 + i) % 11)}s`);
</script>

<svelte:window onscroll={gauge} onwheel={stop} ontouchstart={stop} onpointermove={watch} {onkeydown} />

<div class="page" class:paused inert={paused}>
  <Header depth={metres(depthNow)} tier={tiers[tierNow][L].n} onsearch={() => (searchOpen = true)} onrandom={random} onhome={home} {onmode} />

  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <main class="ocean" bind:this={root} class:hl={!!hoverId && rel.size > 0 && !swim} class:open={!!selected} class:cursed={!!look} onclick={onbg}>
    {#each tiers as t, i (t.depth)}
      <section class="tier t{i}" class:last={i === tiers.length - 1} class:sel={!!selected && t.ids.includes(selected)} aria-label={t[L].n} style:--a={water[i - 1]} style:--b={water[i]} style:--ln={LINE[Math.max(0, i + 7 - tiers.length)]}>
        {#if i === 0}
          <div class="sky" aria-hidden="true"></div>
          <div class="wave back" aria-hidden="true"></div>
        {:else}
          <div class="bubbles" aria-hidden="true">{#each bubbles(i) as s}<i style={s}></i>{/each}</div>
        {/if}
        <div class="in">
          {#if i === 0}
            <div class="l copy">
              <h1 class:long={prefs.mode === "mobile"}>{title}</h1>
              <p class="lead">{lead}</p>
              <div class="ctas">
                <button class="cta" onclick={dive}><Icon name="arrow-down" size="20px" /><span>{tr("Нырнуть", "Dive in")}</span></button>
                <button class="cta two" onclick={random}><Icon name="shuffle" size="20px" /><span>{tr("Случайный", "Random")}</span></button>
                <button class="cta two" onclick={() => { play("click"); video.open(); }}><Icon name="play" size="20px" /><span>{tr("Видео", "Video")}</span></button>
                {#if look}<a class="cta two" href="/cursed/{prefs.mode}-{L}.jpg" download="browser-iceberg.jpg"><Icon name="arrow-down" size="20px" /><span>{tr("Картинка", "Image")}</span></a>{/if}
                <a class="cta two gh" href={REPO} target="_blank" rel="noopener" title={tr("Исходный код на GitHub", "Source code on GitHub")} aria-label={tr("Исходный код на GitHub", "Source code on GitHub")}><Icon name="github-logo" size="22px" /></a>
              </div>
              <button class="other" onclick={() => onmode(other)}>
                <Icon name={other === "desktop" ? "desktop" : "device-mobile"} size="26px" />
                <span><b>{other === "desktop" ? tr(`Ещё ${browsersCount(otherCount)} для компьютеров`, `${otherCount} more for computers`) : tr(`Ещё ${browsersCount(otherCount)} для телефонов`, `${otherCount} more for phones`)}</b><small>{famous} {tr("и другие", "and more")}</small></span>
                <Icon name="arrow-right" size="20px" />
              </button>
              <p class="hint">{tr("Наведите на браузер, чтобы увидеть родню", "Hover a browser to see its relatives")}</p>
            </div>
          {:else}
            <div class="l"><div class="th">
              <span class="dep">{metres(t.depth)}</span>
              <h2>{t[L].n}</h2>
              <p>{t[L].d}</p>
              <small>{browsersCount(t.list.length)}</small>
            </div></div>
          {/if}
          <div class="r">
            {#if i === 0}<div class="tag"><b>{metres(0)}</b><span>{t[L].n}</span></div>{/if}
            <div class="chips">
              {#each labels[i] as { b, lore }, k (lore + b.id)}
                {@const r = rel.get(b.id)}
                {#if lore}<button class="lore" style={scatter(i, k, true)} title={nameOf(b, L)} onclick={() => pick(b.id)}>{lore}</button>{:else}
                <button class="chip" data-id={b.id} style={look ? scatter(i, k, false) : null} class:on={hot === b.id || swim?.to === b.id} class:rel={!!r} data-rel={r === "p" ? tr("родитель", "parent") : r === "c" ? tr("потомок", "child") : null}
                  onclick={() => pick(b.id)} ondblclick={() => onlaunch(b.id)} onpointerenter={(e) => over(b.id, e)} onpointerleave={out} onfocusin={(e) => focusin(b.id, e)} onfocusout={out}>
                  {@html mark(b)}<span><b>{nameOf(b, L)}</b><small>{years(b)}</small>{#if look && i === tiers.length - 1 && k === 0}<span class="zal" aria-hidden="true">{zalgo(nameOf(b, L))}</span><span class="no">({look[i][L]})</span>{/if}</span>
                  {#if b.status === "sunset"}<i class="sun" title={tr("закрывается", "shutting down")}></i>{/if}
                </button>{/if}
              {/each}
            </div>
          </div>
          {#if look}
            <div class="rx"><img src="/cursed/r{kind(i)}.webp" alt="" width="236" height="236" />
              <div>{#if i}<h2>{look[i][L]}</h2>{:else}<b>{look[i][L]}</b>{/if}<small>{metres(t.depth)}, {browsersCount(t.list.length)}</small></div></div>
          {/if}
        </div>
      </section>
    {/each}

    <section class="seabed">
      <svg class="floor" viewBox="0 0 1440 220" preserveAspectRatio="none" aria-hidden="true">
        <path class="f1" d="M0 96C160 40 300 120 470 88S760 20 930 70s330 60 510 4V220H0Z" />
        <path class="f2" d="M0 150c200-46 380 22 560-6s320-70 520-30 240 40 360 14V220H0Z" />
      </svg>
      {#if look}<div class="eyes" aria-hidden="true" style:--ex={eye[0]} style:--ey={eye[1]}><i></i><i></i></div>{/if}
      <div class="sb">
        <h2>{look ? tr("Дно. Здесь только ты.", "The seabed. Nothing here but you.") : tr("Дно. Глубже браузеров нет.", "The seabed. No browsers go deeper.")}</h2>
        <button class="cta" onclick={home}><Icon name="arrow-up" size="20px" /><span>{tr("Всплыть", "Surface")}</span></button>
        <button class="cta two" onclick={curse}><Icon name={look ? "sun" : "skull"} size="20px" /><span>{look ? tr("Вернуть как было", "Make it normal") : tr("Ещё глубже", "Go deeper")}</span></button>
        <p>{tr("Интерфейсы воссозданы упрощённо по скриншотам и описаниям, логотипы заменены монограммами. Сайты внутри вымышленные, факты по открытым источникам на декабрь 2026 года.", "Interfaces are simplified recreations based on screenshots and descriptions; logos are replaced with monograms. The sites inside are fictional; facts come from public sources as of December 2026.")}</p>
        <p>{tr("Шрифт терминалов: PxPlus IBM VGA 8x16, автор VileR,", "Terminal font: PxPlus IBM VGA 8x16 by VileR,")} <a href="https://int10h.org/oldschool-pc-fonts/">int10h.org</a>, <a href="https://creativecommons.org/licenses/by-sa/4.0/">CC BY-SA 4.0</a></p>
        <p><a href={REPO} target="_blank" rel="noopener">{tr("Исходный код на GitHub", "Source code on GitHub")}</a> · <a href="https://gamrevinu.com/">gamrevinu.com</a></p>
      </div>
    </section>

    {#if look}
      <img class="photo p-sky" src="/cursed/sky.webp" alt="" style:height="{photo.water}px" />
      <div class="photo p-water" style:top="{photo.water}px"></div>
      <img class="photo p-tip" src="/cursed/tip.webp" alt="" style:bottom="{photo.h - photo.water}px" />
      <img class="photo p-ice" src="/cursed/{wide ? "ice" : "long"}.webp" alt="" style:top="{photo.water}px" style:--deep="{photo.deep}px" />
      <div class="photo p-dark" style:top="{photo.water}px"></div>
    {/if}
    <Light tops={light.tops} {kinds} peak={light.peak} {paused} />
    {#if ice}
      <div class="rays" style:top="{ice.water}px" aria-hidden="true"></div>
      {#if !look}<svg class="ice" viewBox="0 0 {ice.W} {ice.H}" width={ice.W} height={ice.H} aria-hidden="true">
        <defs>
          <linearGradient id="ice-fill" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2={ice.H}>
            <stop offset="0" stop-color="var(--ice-hi)" />
            <stop offset={ice.water / ice.H} stop-color="var(--ice-lo)" />
            <stop offset={ice.water / ice.H} stop-color="var(--ice-wet)" stop-opacity=".74" />
            <stop offset="1" stop-color="var(--ice-deep)" stop-opacity=".2" />
          </linearGradient>
        </defs>
        <path d={ice.outline} fill="url(#ice-fill)" stroke="var(--ice-edge)" stroke-width="1.5" stroke-linejoin="round" />
        {#each ice.lit as [s, d]}<path {d} fill="var(--ice-hi)" fill-opacity={s * 0.5} />{/each}
        {#each ice.shade as [s, d]}<path {d} fill="var(--ice-shade)" fill-opacity={s * 0.42} />{/each}
        <path d={ice.cracks} fill="none" stroke="var(--ice-crack)" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>{/if}
      <div class="wave front" style:top="{ice.water - 14}px" aria-hidden="true"></div>
      <svg class="links" viewBox="0 0 {ice.W} {ice.H}" width={ice.W} height={ice.H} aria-hidden="true">
        {#each links as d}<path class="lk" {d} />{/each}
        {#if swim}<path class="lk" d={swim.d} /><circle class="dot" cx={swim.x} cy={swim.y} r="8" />{/if}
      </svg>
    {/if}
  </main>
  {#if look}<div class="gloom" aria-hidden="true" style:opacity={(tierNow / (tiers.length - 1)) * 0.55}></div>{/if}
</div>

<Video bind:this={video} />

{#if searchOpen && !paused}
  <Search onclose={() => (searchOpen = false)} onpick={(id) => { searchOpen = false; onselect(id); }} onlaunch={(id) => { searchOpen = false; onlaunch(id); }} />
{/if}

<style>
  .ocean { position: relative; isolation: isolate; overflow: clip; --deep-ink: #eef8fc; --deep-muted: #bcd7e5; --chip-bg: #fbfeff; --chip-sub: #4a6272; --chip-line: rgba(12, 31, 43, .1); --chip-sh: 0 10px 24px -14px rgba(6, 40, 64, .6); }
  :global([data-theme="dark"]) .ocean { --deep-ink: #e4eff5; --deep-muted: #9db5c3; --chip-bg: #102132; --chip-sub: #9ab2c1; --chip-line: rgba(160, 210, 235, .2); --chip-sh: 0 10px 26px -12px rgba(0, 0, 0, .85); }

  /* ---------- water ---------- */
  .tier { position: relative; color: var(--deep-ink); --sub: var(--deep-muted); }
  .in { position: relative; z-index: 4; max-width: 1320px; margin: 0 auto; padding: 88px 32px; display: grid; grid-template-columns: minmax(250px, 5fr) 7fr; gap: 40px; align-items: start; pointer-events: none; }
  .in button, .in a, .in p, .in h1, .in h2 { pointer-events: auto; }
  .tier:not(.t0) { background: linear-gradient(var(--a), var(--b)); }
  .t1 { color: #072131; --sub: #123a51; }
  :global([data-theme="dark"]) .t1 { color: var(--deep-ink); --sub: var(--deep-muted); }
  .t2, .t3, .t4 { color: #fff; --sub: #eaf6fc; }
  :global([data-theme="dark"]) :is(.t2, .t3, .t4) { color: var(--deep-ink); --sub: var(--deep-muted); }

  .l { position: sticky; top: 96px; }
  .dep { display: block; font: 600 clamp(2.4rem, 4.6vw, 4rem)/1 var(--font-d); letter-spacing: -.03em; font-variant-numeric: tabular-nums; white-space: nowrap; }
  .th h2 { margin: 14px 0 0; font: 500 clamp(1.25rem, 2vw, 1.6rem)/1.2 var(--font-d); }
  .th p { margin: 10px 0 0; max-width: 38ch; line-height: 1.55; color: var(--sub); }
  .th small { display: inline-block; margin-top: 14px; font: 500 13px/1 var(--font-m); color: var(--sub); }

  /* Mid-blue water in the light theme is too bright for white text: the side where texts stand is in the shade. */
  @media (min-width: 821px) {
    :global([data-theme="light"]) :is(.t2, .t3, .t4)::before { content: ""; position: absolute; inset: 0; pointer-events: none; background: linear-gradient(90deg, color-mix(in srgb, var(--w4) 62%, transparent) 24%, transparent 50%); }
    :global([data-theme="light"]) .t2::before { top: -150px; -webkit-mask: linear-gradient(transparent, #000 250px); mask: linear-gradient(transparent, #000 250px); }
    :global([data-theme="light"]) .t4::before { -webkit-mask: linear-gradient(#000 40%, transparent); mask: linear-gradient(#000 40%, transparent); }
  }

  /* The card opens over this column, so the texts step aside. */
  .l { transition: opacity .25s; }
  @media (min-width: 821px) { .open .l { opacity: 0; visibility: hidden; transition: opacity .2s, visibility 0s .2s; } }

  /* ---------- above the water ---------- */
  .t0 { color: var(--ink); background: linear-gradient(var(--sky-1), var(--sky-2)); }
  .t0 .in { min-height: max(640px, min(92dvh, 940px)); padding: 110px 32px 84px; align-items: center; }
  .t0 .l { position: static; }
  .t0 .r { align-self: end; }
  .sky { --sun: 88% 18%; position: absolute; inset: 0; pointer-events: none; background:
    radial-gradient(ellipse 260px 26px at 14% 21%, rgba(255, 255, 255, .55), transparent 70%), radial-gradient(ellipse 180px 18px at 20% 24%, rgba(255, 255, 255, .5), transparent 70%),
    radial-gradient(ellipse 300px 24px at 52% 13%, rgba(255, 255, 255, .5), transparent 70%),
    radial-gradient(circle at var(--sun), #fff 0 38px, rgba(255, 255, 255, .45) 40px, rgba(255, 255, 255, .12) 90px, transparent 160px); }
  :global([data-theme="dark"]) .sky { background:
    radial-gradient(1.5px 1.5px at 12% 22%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 28% 12%, #cfe 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 44% 30%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 63% 18%, #fff 50%, transparent 51%),
    radial-gradient(1.5px 1.5px at 78% 11%, #def 50%, transparent 51%), radial-gradient(1px 1px at 94% 34%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 6% 48%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 36% 52%, #cde 50%, transparent 51%),
    radial-gradient(1px 1px at 96% 58%, #fff 50%, transparent 51%), radial-gradient(1.5px 1.5px at 54% 14%, #fff 50%, transparent 51%),
    radial-gradient(1px 1px at 4% 70%, #fff 50%, transparent 51%), radial-gradient(1px 1px at 48% 64%, #cde 50%, transparent 51%),
    radial-gradient(circle at var(--sun), rgba(255, 246, 220, .95) 0 26px, rgba(255, 240, 200, .16) 28px, rgba(255, 240, 200, .04) 58px, transparent 96px); }
  h1 { margin: 0; font: 700 clamp(2.3rem, 5.4vw, 4.7rem)/1.04 var(--font-d); letter-spacing: -.035em; max-width: 11ch; }
  h1.long { font-size: clamp(2.3rem, 5vw, 4.3rem); }
  .lead { margin: 22px 0 0; max-width: 36ch; font-size: clamp(1.05rem, 1.6vw, 1.25rem); line-height: 1.5; color: var(--muted); }
  .ctas { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 30px; }
  .cta { display: inline-flex; align-items: center; justify-content: center; gap: 10px; min-height: 50px; padding: 0 22px; border: 0; border-radius: 999px; cursor: pointer; white-space: nowrap; background: var(--accent); color: var(--accent-ink); font: 600 15px/1 var(--font-b);
    box-shadow: 0 10px 24px -12px color-mix(in srgb, var(--accent) 80%, black); transition: transform .2s cubic-bezier(.16, 1, .3, 1); }
  .cta:hover { transform: translateY(-2px); }
  .cta:active { transform: scale(.98); }
  .two { background: var(--panel); color: var(--ink); box-shadow: inset 0 0 0 1px var(--line-soft), var(--shadow-s); }
  /* On wide screens this link is in the header. */
  .gh { display: none; width: 50px; padding: 0; text-decoration: none; }
  @media (max-width: 820px) { .gh { display: inline-flex; } }
  .hint { margin: 18px 0 0; font-size: 13px; color: var(--muted); }
  /* Where the iceberg switch is small or far away: under 1041px, and on touch screens. */
  .other { display: none; align-items: center; gap: 14px; width: 100%; max-width: 440px; min-height: 64px; margin-top: 16px; padding: 10px 16px; border: 1px solid var(--line-soft); border-radius: 18px;
    background: color-mix(in srgb, var(--panel) 72%, transparent); color: var(--ink); text-align: left; font: inherit; cursor: pointer; backdrop-filter: blur(8px); }
  .other span { flex: 1; display: grid; gap: 3px; min-width: 0; }
  .other b { font: 650 15px/1.25 var(--font-b); }
  .other small { font-size: 13px; line-height: 1.3; color: var(--muted); }
  .other:active { transform: scale(.98); }
  .other:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }
  @media (max-width: 1040px), (hover: none) { .other { display: flex; } }
  @media (hover: none) { .hint { display: none; } }
  .tag { display: flex; gap: 10px; align-items: baseline; width: fit-content; margin: 0 auto 8px; padding: 6px 14px; border-radius: 999px; font-size: 14px; background: var(--chip-bg); color: var(--chip-sub); box-shadow: inset 0 0 0 1px var(--chip-line); }
  .tag b { font: 600 14px/1.4 var(--font-m); color: var(--ink); }

  /* Two layers of waves: one behind the iceberg, one in front of it. */
  .wave { position: absolute; left: 0; width: calc(100% + 240px); height: 28px; z-index: 0; pointer-events: none; background: var(--w0);
    -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='28'%3E%3Cpath d='M0 12C40 12 40 3 80 3s40 11 80 11 40-2 80-2V28H0Z'/%3E%3C/svg%3E") repeat-x;
    mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='28'%3E%3Cpath d='M0 12C40 12 40 3 80 3s40 11 80 11 40-2 80-2V28H0Z'/%3E%3C/svg%3E") repeat-x; }
  .back { bottom: -2px; opacity: .55; left: -130px; width: calc(100% + 400px); }
  .front { z-index: 2; height: 90px; opacity: .72; background: linear-gradient(var(--w0) 16px, transparent); -webkit-mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='90'%3E%3Cpath d='M0 12C40 12 40 3 80 3s40 11 80 11 40-2 80-2V90H0Z'/%3E%3C/svg%3E"); mask-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='240' height='90'%3E%3Cpath d='M0 12C40 12 40 3 80 3s40 11 80 11 40-2 80-2V90H0Z'/%3E%3C/svg%3E"); }
  .rays { position: absolute; left: 0; right: 0; height: 1300px; z-index: 0; pointer-events: none; opacity: .3;
    background: repeating-linear-gradient(104deg, transparent 0 60px, rgba(255, 255, 255, .5) 110px, transparent 170px 230px, rgba(255, 255, 255, .35) 290px, transparent 330px 420px);
    -webkit-mask: linear-gradient(#000, transparent); mask: linear-gradient(#000, transparent); }
  :global([data-theme="dark"]) .rays { opacity: .07; }
  .bubbles { position: absolute; inset: 0; overflow: hidden; pointer-events: none; }
  .bubbles i { position: absolute; left: var(--x); bottom: -20px; width: var(--s); height: var(--s); border-radius: 50%; border: 1px solid rgba(255, 255, 255, .5); background: rgba(255, 255, 255, .08); opacity: 0; }
  @media (prefers-reduced-motion: no-preference) {
    .wave { animation: drift 11s linear infinite; }
    .back { animation-duration: 17s; animation-direction: reverse; }
    .bubbles i { animation: rise var(--d) linear var(--w) infinite; }
    .lk { animation: dash 1.2s linear infinite; }
  }
  .paused .wave, .paused .bubbles i, .paused .lk { animation-play-state: paused; }
  @keyframes drift { to { transform: translateX(-240px); } }
  @keyframes rise { 0% { transform: translate(0, 0); opacity: 0; } 10% { opacity: .8; } 100% { transform: translate(14px, -720px); opacity: 0; } }
  @keyframes dash { to { stroke-dashoffset: -22; } }

  /* ---------- the ice and the browsers on it ---------- */
  .ice, .links { position: absolute; top: 0; left: 0; pointer-events: none; }
  .ice { z-index: 1; }
  .links { z-index: 3; }
  .lk { fill: none; stroke: var(--accent); stroke-width: 2.5; stroke-dasharray: 6 5; }
  .dot { fill: var(--accent); stroke: #fff; stroke-width: 3; }
  .r { min-width: 0; }
  .chips { display: flex; flex-wrap: wrap; justify-content: center; gap: 14px 10px; margin: 0 auto; padding: 18px 0; max-width: 620px; }
  .t0 .chips { max-width: 460px; }
  .t1 .chips { max-width: 600px; }
  .t2 .chips { max-width: 640px; }
  .t3 .chips, .t4 .chips { max-width: 600px; }
  .tier:nth-last-of-type(3) .chips { max-width: 440px; }
  .tier:nth-last-of-type(2) .chips { max-width: 380px; }
  .chip { position: relative; display: inline-flex; align-items: center; gap: 10px; min-height: 50px; padding: 6px 17px 6px 8px; border: 0; border-radius: 999px; cursor: pointer; text-align: left; background: var(--chip-bg); color: var(--ink);
    box-shadow: inset 0 0 0 1px var(--chip-line), var(--chip-sh); transition: transform .25s cubic-bezier(.16, 1, .3, 1), opacity .25s; touch-action: manipulation; }
  .chip:hover { transform: translateY(-3px); }
  .chip:active { transform: scale(.98); }
  .chip > span { display: flex; flex-direction: column; line-height: 1.15; }
  .chip b { font-weight: 600; font-size: 15px; white-space: nowrap; }
  .chip small { font: 500 12px/1.35 var(--font-m); color: var(--chip-sub); white-space: nowrap; }
  .chip > :global(.mk) { --s: 34px; }
  .chip .sun { position: absolute; top: 6px; right: 8px; width: 7px; height: 7px; border-radius: 50%; background: var(--accent); }
  .hl .chip:not(.on):not(.rel) { opacity: .45; }
  .chip.on { outline: 3px solid var(--accent); outline-offset: 2px; }
  .chip.rel { outline: 2px dashed var(--accent); outline-offset: 2px; }
  .chip.rel::before { content: attr(data-rel); position: absolute; left: 50%; bottom: calc(100% - 3px); transform: translateX(-50%); padding: 1px 8px; border-radius: 999px; font: 600 11px/1.5 var(--font-m); background: var(--accent); color: var(--accent-ink); white-space: nowrap; pointer-events: none; }
  .chip:focus-visible, .cta:focus-visible, .seabed a:focus-visible { outline: 3px solid var(--accent); outline-offset: 3px; }

  /* ---------- the seabed ---------- */
  .seabed { position: relative; padding: 240px 16px 72px; text-align: center; color: var(--deep-ink); background: linear-gradient(var(--w5), var(--w6)); }
  .floor { position: absolute; left: 0; right: 0; bottom: 0; width: 100%; height: calc(100% - 130px); }
  .f1 { fill: #1b3140; }
  .f2 { fill: #14252f; }
  :global([data-theme="dark"]) .f1 { fill: #0a151d; }
  :global([data-theme="dark"]) .f2 { fill: #070f15; }
  .sb { position: relative; z-index: 4; max-width: 640px; margin: 0 auto; }
  .sb h2 { margin: 0 0 24px; font: 600 clamp(1.4rem, 3vw, 2rem)/1.2 var(--font-d); }
  .sb .cta { margin-bottom: 30px; }
  .sb p { max-width: 60ch; margin: 0 auto 12px; font-size: 14px; line-height: 1.5; color: var(--deep-muted); }
  .sb a { color: inherit; padding: 12px 2px; }

  @media (max-width: 820px) {
    .in { grid-template-columns: 1fr; gap: 14px; padding: 56px 16px 44px; }
    .l { position: static; }
    .th { padding: 16px 18px 18px; border-radius: 20px; background: color-mix(in srgb, var(--p) 88%, transparent); }
    .th { --p: var(--b); } .t1 .th { --p: var(--a); }
    .dep { font-size: 2.2rem; }
    .t0 .in { min-height: 0; padding: 92px 16px 44px; gap: 112px; }
    /* The title takes the top: the sun and the moon stand beside the peak. */
    .sky { --sun: 87% calc(100% - 455px); }
    .t0 .r { align-self: auto; }
    .chips { gap: 11px 8px; }
    .chip { min-height: 48px; padding-right: 14px; }
    .chip b { font-size: 14px; }
    .chip > :global(.mk) { --s: 32px; }
    .tier .chips, .tier:nth-last-of-type(n) .chips { max-width: 100%; }
    .tier.t0 .chips { max-width: 460px; padding-inline: 4%; }
    .seabed { padding: 230px 20px calc(110px + env(safe-area-inset-bottom)); }
    /* Room to bring a deep browser above the open card. */
    .open { padding-bottom: 40vh; background: var(--w6); }
  }
  @media (prefers-reduced-motion: reduce) { .chip, .cta { transition: none; } }
</style>
