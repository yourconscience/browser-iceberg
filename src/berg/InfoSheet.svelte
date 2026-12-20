<!--
  The browser card: over the text column on computers, so the ice stays in view; bottom sheet on phones. Contract used by App.svelte:
  props: b (Browser), overlay (shown over a running simulation), onlaunch(id), onclose(), onnav(id)
-->
<script lang="ts">
  import { onMount, tick } from "svelte";
  import { fly } from "svelte/transition";
  import type { Browser } from "$lib/catalog";
  import { browsersOf, editionsOf, EXTERNAL, NOTES, KINDS, childrenOf, descendants, engineById, field, mainLine, nameOf, parentsOf, years } from "$lib/catalog";
  import { prefs, tr } from "$lib/prefs.svelte";
  import { play } from "$lib/audio";
  import { mark } from "$lib/icons.js";
  import Icon from "$lib/Icon.svelte";
  import { orderOf, tierOf } from "./tiers";
  import { bracketText, browsersCount, host, statusText, unmeasured } from "./text";

  interface Props { b: Browser; overlay?: boolean; onlaunch: (id: string) => void; onclose: () => void; onnav: (id: string) => void }
  let { b, overlay = false, onlaunch, onclose, onnav }: Props = $props();

  let body: HTMLDivElement;
  let closeBtn: HTMLButtonElement;
  let expanded = $state(false);
  let phone = $state(typeof matchMedia !== "undefined" && matchMedia("(max-width: 820px)").matches);

  const L = $derived(prefs.lang);
  const t = $derived(b[L]);
  const name = $derived(nameOf(b, L));
  const order = $derived(orderOf(b.form));
  const pos = $derived(order.indexOf(b));
  const prev = $derived(order[pos - 1] ?? null);
  const next = $derived(order[pos + 1] ?? null);

  const chain = $derived(mainLine(b.id));
  const ps = $derived(parentsOf(b.id));
  const cs = $derived(childrenOf(b.id));
  const ext = $derived(EXTERNAL[b.id] || []);
  const eds = $derived(editionsOf(b));
  const total = $derived(descendants(b.id).size);
  const noMeasure = $derived(unmeasured(b));
  const wiki = $derived(
    L === "ru"
      ? `https://ru.wikipedia.org/w/index.php?search=${encodeURIComponent(nameOf(b, "ru") + " браузер")}`
      : `https://en.wikipedia.org/w/index.php?search=${encodeURIComponent(b.wiki || b.nameEn || b.name)}&go=Go`,
  );
  const sources = $derived([...new Set([...(b.sources || []), ...(b.evidenceSource ? [b.evidenceSource] : [])])]);
  const engName = (id: Browser["engines"][number]["id"]) => (L === "ru" ? engineById[id].nameRu : engineById[id].name);

  $effect(() => {
    b;
    if (body) body.scrollTop = 0;
    expanded = false;
  });

  onMount(() => {
    const mq = matchMedia("(max-width: 820px)");
    const on = () => (phone = mq.matches);
    mq.addEventListener("change", on);
    tick().then(() => closeBtn?.focus({ preventScroll: true }));
    return () => mq.removeEventListener("change", on);
  });

  function onkeydown(e: KeyboardEvent) {
    if (e.key !== "Escape" || e.defaultPrevented) return;
    const tg = e.target as HTMLElement;
    if (tg.closest?.("[role=dialog][aria-modal=true]") && !tg.closest(".sheet")) return;
    e.preventDefault();
    onclose();
  }
  function nav(id: string) { play("click"); onnav(id); }
  function launch() { onlaunch(b.id); }

  // Phone sheet: drag the handle up to expand, down to collapse or close.
  let grab = $state<{ y: number; t: number } | null>(null);
  let pull = $state(0);
  function gdown(e: PointerEvent) { grab = { y: e.clientY, t: performance.now() }; (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); }
  function gmove(e: PointerEvent) { if (grab) pull = e.clientY - grab.y; }
  function gup() {
    if (!grab) return;
    const d = pull;
    grab = null; pull = 0;
    if (Math.abs(d) < 6) { expanded = !expanded; return; }
    if (d < -40) expanded = true;
    else if (d > 60) { if (expanded) expanded = false; else onclose(); }
  }
</script>

<svelte:window {onkeydown} />

{#if overlay}
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_static_element_interactions -->
  <div class="scrim" onclick={onclose}></div>
{/if}

<div class="sheet" class:overlay class:expanded class:pulling={!!grab} role="dialog" aria-modal={overlay} aria-labelledby="sheet-title"
  style:--pull="{pull}px" in:fly={phone ? { y: 360, duration: 280, opacity: 1 } : { x: overlay ? 40 : -40, duration: 240 }}>
  <!-- svelte-ignore a11y_no_static_element_interactions -->
  <div class="grip" onpointerdown={gdown} onpointermove={gmove} onpointerup={gup} onpointercancel={gup}><i></i></div>
  <div class="bar">
    <button class="ib" onclick={() => prev && nav(prev.id)} disabled={!prev} title={prev ? tr("Выше: ", "Above: ") + nameOf(prev, L) : ""} aria-label={tr("Предыдущий, выше", "Previous, above")}>
      <Icon name="caret-left" size="18px" />
    </button>
    <span class="where">{tierOf(b)[L].n} · {pos + 1} / {order.length}</span>
    <button class="ib" onclick={() => next && nav(next.id)} disabled={!next} title={next ? tr("Глубже: ", "Deeper: ") + nameOf(next, L) : ""} aria-label={tr("Следующий, глубже", "Next, deeper")}>
      <Icon name="caret-right" size="18px" />
    </button>
    <button class="ib x" bind:this={closeBtn} onclick={onclose} title={tr("Закрыть (Esc)", "Close (Esc)")} aria-label={tr("Закрыть", "Close")}>
      <Icon name="x" size="18px" />
    </button>
  </div>

  <div class="body" bind:this={body}>
    <header class="hero">
      {@html mark(b, "hero-mk")}
      <div class="who">
        <h2 id="sheet-title">{name}</h2>
        <p class="meta">
          <span class="yrs">{years(b)}</span>
          <span class="st st-{b.status}">{statusText(b)}</span>
        </p>
      </div>
    </header>
    <div class="engs" aria-label={tr("Движки", "Engines")}>
      {#each b.engines as en, i}
        {#if i}<Icon name="arrow-right" size="13px" />{/if}
        <span class="eng" style:--c={engineById[en.id].color}><i></i>{engName(en.id)}<small>{en.from}</small></span>
      {/each}
    </div>

    <button class="go" onclick={launch}>
      <Icon name={overlay ? "arrow-u-up-left" : "play"} size="20px" />
      <span>{overlay ? tr("Вернуться в браузер", "Back to the browser") : tr("Запустить", "Launch")}</span>
    </button>
    {#each eds as e (e.id)}
      <button class="ed" onclick={() => nav(e.id)}>
        <Icon name={e.form === "mobile" ? "device-mobile" : "desktop"} size="18px" />
        <span>{e.form === "mobile" ? tr("На телефоне", "On phones") : tr("На компьютере", "On computers")}: <b>{nameOf(e, L)}</b></span>
        <Icon name="arrow-right" size="15px" />
      </button>
    {/each}
    <p class="sim">{tr("Симуляция", "Simulation")}: {b.sim.ver}, {b.sim.year}</p>

    <p class="lead">{t.h}</p>
    {#each t.s as p}<p class="story">{p}</p>{/each}

    {#if t.f.length}
      <h3>{tr("Интересно", "Did you know")}</h3>
      <ul class="facts">{#each t.f as f}<li>{f}</li>{/each}</ul>
    {/if}

    {#each NOTES.filter((n) => n.for.includes(b.id)) as n (n.source)}
      <h3>{tr("Как это устроено", "How it works")}</h3>
      <p class="story">{n[L]}</p>
      <a class="src" href={n.source} target="_blank" rel="noopener">{tr("Источник", "Source")}: {host(n.source)}<Icon name="arrow-square-out" size="13px" /></a>
    {/each}

    <h3>{tr("Популярность", "Popularity")}</h3>
    <div class="pop">
      <div class="meter" role="img" aria-label={noMeasure ? tr("Не измерено", "Unmeasured") : `${b.bracket} / 5: ${bracketText(b.bracket)}`}>
        {#each [1, 2, 3, 4, 5] as n}<i class:on={!noMeasure && n <= b.bracket}></i>{/each}
      </div>
      <b>{noMeasure ? tr("не измерено", "unmeasured") : bracketText(b.bracket) + tr(" пользователей", " users")}</b>
    </div>
    {#if b.evidence}<p class="ev">{b.evidence}</p>{:else}<p class="ev">{tr("Свежих данных о пользователях нет.", "No current user numbers.")}</p>{/if}
    {#if b.evidenceSource}
      <a class="src" href={b.evidenceSource} target="_blank" rel="noopener">{tr("Источник", "Source")}: {host(b.evidenceSource)}<Icon name="arrow-square-out" size="13px" /></a>
    {/if}

    <h3>{tr("Родословная", "Family")}</h3>
    {#if chain.length > 1}
      <p class="lab">{tr("Главная линия", "Main line")}</p>
      <ol class="chain">
        {#each chain as c, i (c.b.id)}
          <li class:me={c.b.id === b.id}>
            {#if c.b.id === b.id}
              <span class="node me">{@html mark(c.b, "fm")}<span><b>{nameOf(c.b, L)}</b><small>{years(c.b)}</small></span></span>
            {:else}
              <button class="node" onclick={() => nav(c.b.id)}>{@html mark(c.b, "fm")}<span><b>{nameOf(c.b, L)}</b><small>{years(c.b)}</small></span></button>
            {/if}
            {#if i < chain.length - 1 && c.kind}<span class="kind">{KINDS[c.kind][L]}</span>{/if}
          </li>
        {/each}
      </ol>
    {/if}
    {#if ps.length > 1}
      <p class="lab">{tr("Ещё родители", "Other parents")}</p>
      <div class="chips">
        {#each ps.slice(1) as p (p.b.id)}
          <button class="chip" onclick={() => nav(p.b.id)}>{@html mark(p.b, "cm")}<span>{nameOf(p.b, L)}</span><small>{KINDS[p.kind][L]}</small></button>
        {/each}
      </div>
    {/if}
    {#if cs.length}
      <p class="lab">{tr("Потомки", "Children")}</p>
      <div class="chips">
        {#each cs as c (c.b.id)}
          <button class="chip" onclick={() => nav(c.b.id)}>{@html mark(c.b, "cm")}<span>{nameOf(c.b, L)}</span><small>{KINDS[c.kind][L]}</small></button>
        {/each}
      </div>
      {#if total > cs.length}<p class="note">{tr("Всего потомков на айсберге", "Descendants on the iceberg")}: {total}</p>{/if}
    {/if}
    {#if ext.length}
      <p class="lab">{tr("За пределами айсберга", "Beyond the iceberg")}</p>
      <div class="chips">{#each ext as e}<span class="chip ext">{e}</span>{/each}</div>
    {/if}
    {#if chain.length <= 1 && !cs.length && !ext.length && ps.length <= 1}
      <p class="note">{tr("Самостоятельная ветка: ни родителей, ни потомков на айсберге.", "A branch of its own: no parents or children on the iceberg.")}</p>
    {/if}

    <dl class="kv">
      <div><dt>{tr("Движок", "Engine")}</dt><dd>{field(b, "eng", L)}</dd></div>
      <div><dt>{tr("Создатель", "Made by")}</dt><dd>{field(b, "by", L)}</dd></div>
      <div><dt>{tr("Платформы", "Platforms")}</dt><dd>{field(b, "os", L)}</dd></div>
    </dl>

    {#if sources.length}
      <h3>{tr("Источники", "Sources")}</h3>
      <ul class="sources">
        {#each sources as s}
          <li><a href={s} target="_blank" rel="noopener"><span>{host(s)}</span><small>{s.replace(/^https?:\/\/(www\.)?[^/]+/, "") || "/"}</small></a></li>
        {/each}
      </ul>
    {/if}
    <a class="wiki" href={wiki} target="_blank" rel="noopener"><Icon name="book-open" size="17px" />{tr("Википедия", "Wikipedia")}<Icon name="arrow-square-out" size="13px" /></a>
    <p class="foot">{browsersCount(browsersOf(b.form).length)} {tr("на айсберге. Интерфейсы воссозданы по скриншотам и описаниям, логотипы заменены монограммами.", "on the iceberg. Interfaces are recreated from screenshots and descriptions; logos are replaced with monograms.")}</p>
  </div>
</div>

<style>
  .scrim { position: fixed; inset: 0; z-index: 2490; background: rgba(5, 6, 10, .45); backdrop-filter: blur(2px); animation: fade .2s ease-out; }
  .sheet { position: fixed; z-index: 2500; top: calc(var(--hdr-h, 64px) + 4px); left: max(12px, calc((100vw - 1320px) / 2 + 12px)); bottom: 12px; width: min(440px, 42vw); display: flex; flex-direction: column;
    background: var(--panel); color: var(--ink); border: 1px solid var(--line-soft); border-radius: 22px; box-shadow: var(--shadow-l); overflow: hidden;
    font: 15px/1.55 var(--font-b); }
  .sheet.overlay { top: 12px; left: auto; right: 12px; }
  .grip { display: none; }
  .bar { display: flex; align-items: center; gap: 4px; padding: 8px 8px 6px 8px; border-bottom: 1px solid var(--line-soft); }
  .where { flex: 1; min-width: 0; display: flex; align-items: center; justify-content: center; gap: 7px; font: 600 12px/1.2 var(--font-m); color: var(--muted); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .ib { width: 38px; height: 38px; display: grid; place-items: center; border: 0; border-radius: 11px; background: transparent; color: var(--ink); cursor: pointer; flex: none; }
  .ib:hover:not(:disabled) { background: var(--hover); }
  .ib:disabled { opacity: .3; cursor: default; }
  .x { margin-left: 4px; background: var(--chip); }
  button:focus-visible, a:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .body { flex: 1; overflow: auto; padding: 18px 22px 26px; overscroll-behavior: contain; }

  .hero { display: flex; gap: 14px; align-items: center; }
  .sheet :global(.hero-mk) { --s: 60px; border-radius: 18px; box-shadow: 0 6px 18px -8px rgba(0, 0, 0, .45), inset 0 0 0 1px rgba(255, 255, 255, .14); }
  .sheet :global(.hero-mk.mk-c) { border-radius: 50%; }
  .who { min-width: 0; }
  h2 { margin: 0; font: 600 24px/1.15 var(--font-d); letter-spacing: -.02em; overflow-wrap: anywhere; }
  .meta { margin: 6px 0 0; display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
  .yrs { font: 600 13px/1 var(--font-m); color: var(--muted); }
  .st { font: 700 11px/1 var(--font-b); text-transform: uppercase; letter-spacing: .06em; padding: 4px 8px; border-radius: 999px; }
  .st-alive { background: color-mix(in srgb, #2ec27e 18%, transparent); color: var(--ok); }
  .st-dead { background: var(--chip); color: var(--muted); }
  .st-sunset { background: color-mix(in srgb, var(--accent) 18%, transparent); color: var(--accent); }
  .engs { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 14px 0 0; color: var(--muted); }
  .eng { display: inline-flex; align-items: center; gap: 7px; padding: 5px 10px 5px 8px; border-radius: 999px; background: var(--chip); color: var(--ink); font-size: 13px; font-weight: 600; }
  .eng i { width: 16px; height: 5px; border-radius: 3px; background: var(--c); }
  .eng small { font: 500 11px/1 var(--font-m); color: var(--muted); }

  .go { margin: 18px 0 0; width: 100%; min-height: 54px; display: flex; align-items: center; justify-content: center; gap: 10px; border: 0; border-radius: 16px; cursor: pointer;
    background: var(--accent); color: var(--accent-ink); font: 700 17px/1 var(--font-b); letter-spacing: .01em;
    box-shadow: 0 10px 24px -10px color-mix(in srgb, var(--accent) 80%, transparent), inset 0 -2px 0 rgba(0, 0, 0, .12); transition: transform .12s, filter .12s; }
  .go:hover { filter: brightness(1.06); }
  .go:active { transform: translateY(1px); }
  .ed { margin: 8px 0 0; width: 100%; min-height: 44px; display: flex; align-items: center; gap: 9px; padding: 0 14px; border: 1px solid var(--line-soft); border-radius: 14px; background: var(--chip); color: var(--ink); font: 500 14px/1.2 var(--font-b); text-align: left; cursor: pointer; }
  .ed span { flex: 1; min-width: 0; }
  .ed:hover { background: var(--hover); }
  .ed:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  .sim { margin: 8px 0 0; text-align: center; font: 500 12px/1.4 var(--font-m); color: var(--muted); }

  .lead { margin: 22px 0 10px; font-size: 17.5px; line-height: 1.45; font-weight: 600; letter-spacing: -.005em; }
  .story { margin: 0 0 10px; color: var(--ink-2); }
  h3 { margin: 26px 0 10px; font: 600 12px/1 var(--font-d); text-transform: uppercase; letter-spacing: .1em; color: var(--muted); }
  .facts { margin: 0; padding: 0; list-style: none; display: grid; gap: 8px; }
  .facts li { position: relative; padding: 10px 12px 10px 34px; border-radius: 12px; background: var(--chip); font-size: 14px; line-height: 1.45; }
  .facts li::before { content: ""; position: absolute; left: 13px; top: 17px; width: 9px; height: 9px; border-radius: 50%; border: 2.5px solid var(--accent); }

  .pop { display: flex; align-items: center; gap: 12px; }
  .meter { display: flex; gap: 4px; }
  .meter i { width: 22px; height: 10px; border-radius: 3px; background: var(--chip); box-shadow: inset 0 0 0 1px var(--line-soft); }
  .meter i.on { background: var(--accent); box-shadow: none; }
  .pop b { font-size: 14px; }
  .ev { margin: 8px 0 4px; font-size: 13.5px; line-height: 1.5; color: var(--muted); }
  .src, .wiki { display: inline-flex; align-items: center; gap: 6px; color: var(--link); font-size: 13.5px; font-weight: 600; text-decoration: none; }
  .src:hover, .wiki:hover { text-decoration: underline; }

  .lab { margin: 14px 0 8px; font-size: 12px; font-weight: 650; color: var(--muted); }
  .chain { list-style: none; margin: 0; padding: 0; display: grid; }
  .chain li { position: relative; display: grid; padding-left: 0; }
  .node { display: flex; align-items: center; gap: 10px; min-height: 44px; padding: 5px 10px 5px 6px; border: 0; border-radius: 12px; background: transparent; color: inherit;
    font: inherit; text-align: left; cursor: pointer; }
  button.node:hover { background: var(--hover); }
  .node.me { background: var(--chip); box-shadow: inset 0 0 0 1.5px var(--accent); }
  .node span { display: grid; line-height: 1.25; }
  .node b { font-weight: 650; font-size: 14px; }
  .node small { font: 500 11px/1.3 var(--font-m); color: var(--muted); }
  .sheet :global(.fm) { --s: 32px; border-radius: 9px; }
  .sheet :global(.fm.mk-c) { border-radius: 50%; }
  .kind { margin: 0 0 0 21px; padding: 3px 0 3px 18px; border-left: 2px dashed var(--line-strong); font: 600 11px/1.3 var(--font-m); color: var(--muted); text-transform: lowercase; }
  .chips { display: flex; flex-wrap: wrap; gap: 6px; }
  .chip { display: inline-flex; align-items: center; gap: 8px; min-height: 40px; padding: 4px 12px 4px 5px; border: 1px solid var(--line-soft); border-radius: 999px; background: var(--field);
    color: var(--ink); font: 600 13.5px/1.2 var(--font-b); cursor: pointer; }
  .chip:hover { border-color: var(--line-strong); background: var(--hover); }
  .chip small { font: 500 11px/1 var(--font-m); color: var(--muted); }
  .chip.ext { padding: 4px 12px; cursor: default; color: var(--muted); border-style: dashed; }
  .sheet :global(.cm) { --s: 28px; border-radius: 50%; }
  .note { margin: 8px 0 0; font-size: 13px; color: var(--muted); }
  .kv { margin: 24px 0 0; display: grid; gap: 8px; padding: 14px; border-radius: 14px; background: var(--chip); }
  .kv div { display: grid; grid-template-columns: 110px 1fr; gap: 10px; }
  dt { font-size: 12.5px; color: var(--muted); }
  dd { margin: 0; font-size: 14px; }
  .sources { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; }
  .sources a { display: grid; padding: 7px 10px; margin: 0 -10px; border-radius: 10px; text-decoration: none; color: var(--ink); min-width: 0; }
  .sources a:hover { background: var(--hover); }
  .sources span { font-size: 13.5px; font-weight: 600; color: var(--link); }
  .sources small { font: 500 11px/1.35 var(--font-m); color: var(--muted); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .wiki { margin: 18px 0 0; }
  .foot { margin: 22px 0 0; font-size: 12px; color: var(--muted); line-height: 1.45; }
  @keyframes fade { from { opacity: 0; } }

  @media (max-width: 820px) {
    .sheet, .sheet.overlay { top: auto; left: 0; right: 0; bottom: 0; width: auto; height: 60vh; border-radius: 22px 22px 0 0; border-bottom: 0;
      transform: translateY(max(0px, var(--pull))); transition: height .28s cubic-bezier(.2, .9, .25, 1); padding-bottom: env(safe-area-inset-bottom); }
    .sheet.expanded { height: calc(100vh - 56px); height: calc(100dvh - 56px); }
    .sheet.overlay.expanded { height: calc(100dvh - 12px); }
    .sheet.pulling { transition: none; }
    .grip { display: grid; place-items: center; height: 22px; touch-action: none; cursor: grab; flex: none; }
    .grip i { width: 44px; height: 5px; border-radius: 3px; background: var(--line-strong); }
    .bar { padding-top: 0; }
    .body { padding: 14px 18px 28px; }
    h2 { font-size: 21px; }
    .sheet :global(.hero-mk) { --s: 52px; }
    .kv div { grid-template-columns: 96px 1fr; }
  }
  @media (prefers-reduced-motion: reduce) { .sheet { transition: none; } .scrim { animation: none; } }
</style>
