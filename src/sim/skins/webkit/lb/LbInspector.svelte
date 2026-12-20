<!--
  Ladybird's inspector: the live DOM tree with the selected element's computed style, box model and
  fonts; a console that evaluates expressions against the page; the cookies and storage of the
  site; and the output of the Debug menu's dumps. Pick an element on the page with the arrow tool.
-->
<script lang="ts">
  import { tick } from "svelte";
  import type { Sim } from "$lib/sim.svelte";
  import DomTree from "../DomTree.svelte";
  import LbIcon from "./LbIcon.svelte";
  import { hostOf, copyText, trackersFor } from "../wk.svelte";

  export interface LogLine { k: "log" | "err" | "in" | "out" | "info"; t: string }
  interface Props { noDump?: boolean; sim: Sim; root: Element | null; version: number; sel: Element | null; onsel: (e: Element | null) => void; onhover: (e: Element | null) => void; picking: boolean; onpick: () => void; tab: string; ontab: (t: string) => void; log: LogLine[]; dump: { name: string; text: string } | null; onclose: () => void; onedit: () => void; blocked: [string, string][]; compact: boolean; dock: "right" | "bottom"; ondock: () => void }
  let { sim, root, version, sel, onsel, onhover, picking, onpick, tab, ontab, log, dump, onclose, onedit, blocked, compact, dock, ondock, noDump = false }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  let filter = $state("");
  let pane = $state<"style" | "box" | "font">("style");
  let sq = $state("");
  let cmd = $state("");
  let hist: string[] = [];
  let hi = 0;
  let out = $state<HTMLDivElement>();
  const TABS = $derived<[string, string][]>([["dom", T("Дерево DOM", "DOM Tree")], ["console", T("Консоль", "Console")], ["net", T("Сеть", "Network")], ["storage", T("Хранилище", "Storage")], ["dump", T("Вывод", "Output")]]);

  const PROPS = ["display", "position", "width", "height", "margin", "padding", "border", "border-radius", "color", "background-color", "background-image", "font-family", "font-size", "font-weight", "line-height", "letter-spacing", "text-align", "text-decoration", "opacity", "box-shadow", "float", "gap", "overflow", "z-index"];
  const styles = $derived.by(() => { version; if (!sel) return []; const cs = getComputedStyle(sel); return PROPS.map((p) => [p, cs.getPropertyValue(p)] as [string, string]).filter(([p, v]) => v && v !== "none" && v !== "normal" && v !== "auto" && !/^0px( none.*)?$/.test(v) && (p + v).toLowerCase().includes(sq.trim().toLowerCase())); });
  const box = $derived.by(() => { version; if (!sel) return null; const s = getComputedStyle(sel), r = (sel as HTMLElement), n = (p: string) => Math.round(parseFloat(s.getPropertyValue(p)) || 0), four = (p: string, e = "") => ["top", "right", "bottom", "left"].map((d) => n(`${p}-${d}${e}`)); const pad = four("padding"), bor = four("border", "-width"); return { m: four("margin"), b: bor, p: pad, w: Math.round((r.offsetWidth ?? 0) - pad[1] - pad[3] - bor[1] - bor[3]), h: Math.round((r.offsetHeight ?? 0) - pad[0] - pad[2] - bor[0] - bor[2]) }; });
  const swatch = (v: string) => v.match(/rgba?\([^)]+\)/)?.[0];
  const host = $derived(hostOf(sim.url));
  let kill = $state<string[]>([]);
  const cookies = $derived(sim.url.startsWith("about:") || sim.url === "newtab" ? [] : [["session", ((host.length * 48271) % 999983).toString(36)], ["lang", sim.lang]].filter(([k]) => !kill.includes(host + k)));
  let sv = $state(0);
  const store = $derived.by(() => { sv; version; return ["ice.guestbook", "ice.counter"].filter(() => host === "penguin.ice").map((k) => [k, localStorage.getItem(k) ?? ""]).filter(([, v]) => v); });
  const net = $derived.by(() => {
    version;
    const h = sim.page?.html ?? "", rows: { u: string; k: string; s: string; b?: boolean }[] = [];
    if (!h || sim.url.startsWith("about:")) return rows;
    rows.push({ u: "http://" + sim.url, k: "document", s: (h.length / 1024).toFixed(1) + " KB" });
    for (const m of h.matchAll(/<img src="(data:image\/svg[^"]*)"[^>]*alt="([^"]*)"/g)) rows.push({ u: (m[2] || "image").replace(/[[\]]/g, "") + ".svg", k: "image", s: (m[1].length / 1024).toFixed(1) + " KB" });
    for (const [d] of trackersFor(sim.url)) rows.push({ u: "http://" + d + "/t.js", k: "script", s: blocked.some((x) => x[0] === d) ? T("заблокирован", "blocked") : "1.2 KB", b: blocked.some((x) => x[0] === d) });
    return rows;
  });

  // The console runs what the visitor types, like the developer tools of any browser. Nothing else
  // reaches it: no address, page or stored value is ever evaluated.
  function show(v: unknown): string {
    if (v instanceof Element) return v.outerHTML.slice(0, 400);
    if (v instanceof NodeList || Array.isArray(v)) return `(${v.length}) [${[...(v as ArrayLike<unknown> & Iterable<unknown>)].slice(0, 12).map((x) => (x instanceof Element ? `<${x.tagName.toLowerCase()}>` : show(x))).join(", ")}]`;
    if (typeof v === "string") return JSON.stringify(v);
    if (v && typeof v === "object") { try { return JSON.stringify(v).slice(0, 600); } catch { return String(v); } }
    return String(v);
  }
  function run() {
    const c = cmd.trim();
    if (!c) return;
    cmd = ""; hist.push(c); hi = hist.length;
    log.push({ k: "in", t: c });
    if (sim.caps.js !== 1) log.push({ k: "err", t: T("JavaScript выключен. Включите его переключателем JS.", "JavaScript is disabled. Turn it on with the JS switch.") });
    else if (!root) log.push({ k: "err", t: T("На этой странице нет документа.", "There is no document on this page.") });
    else try {
      const doc = { title: sim.tab.title, URL: sim.displayUrl(false), body: root, cookie: cookies.map(([k, v]) => `${k}=${v}`).join("; "), querySelector: (s: string) => root.querySelector(s), querySelectorAll: (s: string) => root.querySelectorAll(s), getElementsByTagName: (s: string) => root.querySelectorAll(s) };
      const con = { log: (...a: unknown[]) => log.push({ k: "log", t: a.map((x) => (typeof x === "string" ? x : show(x))).join(" ") }) };
      const r = new Function("document", "$", "$$", "$0", "console", "location", `"use strict"; return (${c}\n)`)(doc, doc.querySelector, (s: string) => [...root.querySelectorAll(s)], sel, con, { href: doc.URL, host });
      log.push({ k: "out", t: show(r) });
    } catch (e) { log.push({ k: "err", t: `Uncaught ${e}` }); }
    void tick().then(() => out?.scrollTo(0, out.scrollHeight));
  }
  function key(e: KeyboardEvent) { if (e.key === "ArrowUp" || e.key === "ArrowDown") { e.preventDefault(); hi = Math.max(0, Math.min(hist.length, hi + (e.key === "ArrowUp" ? -1 : 1))); cmd = hist[hi] ?? ""; } }
  $effect(() => { if (tab === "console") void tick().then(() => out?.scrollTo(0, out.scrollHeight)); });
</script>

<section class="ins" class:compact aria-label={T("Инспектор", "Inspector")}>
  <div class="bar">
    <button class="ic" class:on={picking} onclick={onpick} aria-pressed={picking} title={T("Выбрать элемент на странице", "Pick an element on the page")} aria-label={T("Выбрать элемент на странице", "Pick an element on the page")}><LbIcon name="pick" /></button>
    <div class="tabs" role="tablist">{#each TABS.filter((x) => !noDump || x[0] !== "dump") as [k, l] (k)}<button role="tab" aria-selected={tab === k} class:on={tab === k} onclick={() => ontab(k)}>{l}</button>{/each}</div>
    <button class="js" class:off={sim.caps.js !== 1} aria-pressed={sim.caps.js === 1} onclick={() => sim.setCap("js", sim.caps.js !== 1)} title={T("JavaScript на странице", "Scripting on the page")}>JS {sim.caps.js === 1 ? T("вкл", "on") : T("выкл", "off")}</button>
    {#if !compact}<button class="ic" onclick={ondock} title={dock === "right" ? T("Переместить вниз", "Dock to bottom") : T("Переместить вправо", "Dock to right")} aria-label={T("Положение панели", "Dock side")}><svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.500"><rect x="2.500" y="3" width="11" height="10" rx="1" /><path d={dock === "right" ? "M2.500 9.500h11" : "M9.500 3v10"} /></svg></button>{/if}
    <button class="ic" onclick={onclose} aria-label={T("Закрыть инспектор", "Close Inspector")}><LbIcon name="x" /></button>
  </div>
  {#if tab === "dom"}
    <div class="dom" class:col={dock === "right" || compact}>
      <div class="tree"><input bind:value={filter} placeholder={T("Искать в дереве", "Search the tree")} aria-label={T("Искать в дереве", "Search the tree")} spellcheck="false" />
        <div class="tw">{#if root}<DomTree {root} title={sim.tab?.title ?? ""} {version} {sel} {onsel} {onhover} {filter} label={T("Дерево DOM", "DOM Tree")} />{:else}<p>{T("Это внутренняя страница Ladybird. Откройте сайт, чтобы увидеть его дерево.", "This is one of Ladybird's own pages. Open a website to see its tree.")}</p>{/if}</div></div>
      <div class="det">
        <div class="seg">{#each [["style", T("Стили", "Computed")], ["box", T("Блок", "Box Model")], ["font", T("Шрифт", "Fonts")]] as [k, l] (k)}<button class:on={pane === k} onclick={() => (pane = k as "box")}>{l}</button>{/each}</div>
        {#if !sel}<p>{T("Выберите элемент в дереве или стрелкой на странице.", "Select an element in the tree, or with the arrow on the page.")}</p>
        {:else if pane === "style"}
          <div class="acts"><button onclick={onedit} disabled={!sel.parentElement || sel === root}>{T("Править текст", "Edit Text")}</button><button onclick={() => copyText(sel!.outerHTML)}>{T("Копировать HTML", "Copy HTML")}</button><button disabled={sel === root || sel.parentElement === root} onclick={() => { const h = sel as HTMLElement; h.style.display = h.style.display === "none" ? "" : "none"; onsel(h); }}>{T("Скрыть / показать", "Hide / Show")}</button></div>
          <input bind:value={sq} placeholder={T("Фильтр свойств", "Filter properties")} aria-label={T("Фильтр свойств", "Filter properties")} spellcheck="false" />
          <table><tbody>{#each styles as [p, v] (p)}<tr><td class="p">{p}</td><td>{#if swatch(v)}<i style:background={swatch(v)}></i>{/if}{v}</td></tr>{/each}</tbody></table>
        {:else if pane === "box" && box}
          <div class="bm m"><em>margin</em><span>{box.m[0]}</span><div class="mid"><span>{box.m[3]}</span><div class="bm b"><em>border</em><span>{box.b[0]}</span><div class="mid"><span>{box.b[3]}</span><div class="bm pd"><em>padding</em><span>{box.p[0]}</span><div class="mid"><span>{box.p[3]}</span><div class="ct">{box.w} x {box.h}</div><span>{box.p[1]}</span></div><span>{box.p[2]}</span></div><span>{box.b[1]}</span></div><span>{box.b[2]}</span></div><span>{box.m[1]}</span></div><span>{box.m[2]}</span></div>
        {:else}<dl><dt>font-family</dt><dd>{getComputedStyle(sel).fontFamily}</dd><dt>font-size</dt><dd>{getComputedStyle(sel).fontSize}</dd><dt>font-weight</dt><dd>{getComputedStyle(sel).fontWeight}</dd></dl><p class="smp" style:font-family={getComputedStyle(sel).fontFamily} style:font-weight={getComputedStyle(sel).fontWeight}>{(sel.textContent ?? "").trim().slice(0, 60) || "Ladybird"}</p>{/if}
      </div>
    </div>
  {:else if tab === "console"}
    <div class="con"><div class="ol" bind:this={out}>{#each log as l, i (i)}<pre class={l.k}>{l.k === "in" ? "> " : l.k === "out" ? "< " : ""}{l.t}</pre>{/each}</div>
      <form onsubmit={(e) => { e.preventDefault(); run(); }}><b>&gt;</b><input bind:value={cmd} onkeydown={key} placeholder={'document.querySelectorAll("a").length'} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={T("Выражение", "Expression")} /><button type="button" class="ic" onclick={() => (log.length = 0)} aria-label={T("Очистить консоль", "Clear console")} title={T("Очистить консоль", "Clear console")}><LbIcon name="trash" /></button></form></div>
  {:else if tab === "net"}
    <div class="scr"><table class="nt"><thead><tr><th>URL</th><th>{T("Тип", "Type")}</th><th>{T("Размер", "Size")}</th></tr></thead><tbody>{#each net as r, i (i)}<tr class:bl={r.b}><td>{r.u}</td><td>{r.k}</td><td>{r.s}</td></tr>{:else}<tr><td colspan="3">{T("Запросов нет", "No requests")}</td></tr>{/each}</tbody></table></div>
  {:else if tab === "storage"}
    <div class="scr"><h3>Cookies: {host}</h3><table class="nt"><tbody>{#each cookies as [k, v] (k)}<tr><td>{k}</td><td>{v}</td><td><button onclick={() => (kill = [...kill, host + k])}>{T("Удалить", "Delete")}</button></td></tr>{:else}<tr><td>{T("Пусто", "Empty")}</td></tr>{/each}</tbody></table><h3>Local Storage</h3><table class="nt"><tbody>{#each store as [k, v] (k)}<tr><td>{k}</td><td class="lv">{v.slice(0, 160)}</td><td><button onclick={() => { localStorage.removeItem(k); sv++; }}>{T("Удалить", "Delete")}</button></td></tr>{:else}<tr><td>{T("Пусто", "Empty")}{#if host !== "penguin.ice"}. <button onclick={() => sim.go("penguin.ice/")}>{T("Данные есть у penguin.ice", "penguin.ice has some")}</button>{/if}</td></tr>{/each}</tbody></table></div>
  {:else}
    <div class="scr"><div class="acts"><b>{dump?.name ?? T("Вывод меню «Отладка»", "Debug menu output")}</b>{#if dump}<button onclick={() => copyText(dump!.text)}>{T("Копировать", "Copy")}</button>{/if}</div><pre class="dump">{dump?.text ?? T("Выберите в меню «Отладка» любую команду Dump: текст появится здесь.", "Pick any Dump command in the Debug menu: the text appears here.")}</pre></div>
  {/if}
</section>

<style>
  .ins { --dt-bg: var(--page); --dt-ink: var(--text); --dt-dim: var(--muted); --dt-tag: var(--tag); --dt-attr: var(--attr); --dt-val: var(--val); --dt-sel: color-mix(in srgb, var(--acc) 20%, transparent); --dt-hover: var(--hover); height: 100%; display: flex; flex-direction: column; min-height: 0; background: var(--page); color: var(--text); font-size: 12px; }
  button, input { font: inherit; color: inherit; }
  .bar { flex: none; height: 34px; display: flex; align-items: center; gap: 4px; padding: 0 6px; background: var(--toolbar); border-bottom: 1px solid var(--divider); } .tabs { flex: 1; min-width: 0; display: flex; gap: 2px; overflow-x: auto; scrollbar-width: none; } .tabs button { flex: none; height: 24px; padding: 0 9px; border: 0; border-radius: 5px; background: none; } .tabs button:hover { background: var(--hover); } .tabs .on { background: var(--press); }
  .ic { flex: none; width: 28px; height: 26px; display: grid; place-items: center; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--icon); } .ic:hover { background: var(--hover); } .ic.on { background: var(--acc); color: #fff; } .js { flex: none; height: 22px; padding: 0 8px; border: 0; border-radius: 5px; background: var(--ctl); } .js.off { background: var(--warnf); color: var(--warni); }
  .dom { flex: 1; min-height: 0; display: grid; grid-template-columns: 1fr 340px; } .dom.col { grid-template-columns: 1fr; grid-template-rows: 1fr minmax(170px, 42%); } .tree { min-width: 0; min-height: 0; display: flex; flex-direction: column; } .tw { flex: 1; min-height: 0; } .tree > input { margin: 6px; } .det { min-height: 0; overflow: auto; padding: 6px 8px; border-left: 1px solid var(--sep); } .col .det { border-left: 0; border-top: 1px solid var(--sep); }
  input { height: 24px; padding: 0 8px; border: 0; border-radius: 5px; background: var(--ctl); outline: 0; } .det > input { width: 100%; margin: 6px 0; } p { margin: 12px; color: var(--muted); }
  .seg { display: flex; padding: 2px; border-radius: 7px; background: var(--ctl); } .seg button { flex: 1; height: 22px; border: 0; border-radius: 5px; background: none; } .seg .on { background: var(--segon); box-shadow: 0 1px 2px rgba(0, 0, 0, .18); }
  .acts { display: flex; flex-wrap: wrap; align-items: center; gap: 5px; margin-top: 6px; } .acts b { flex: 1; } .acts button, .nt button { min-height: 22px; padding: 0 8px; border: 0; border-radius: 5px; background: var(--ctl); } .acts button:disabled { opacity: .45; }
  table { width: 100%; border-collapse: collapse; font: 11.5px/1.5 ui-monospace, Menlo, "JetBrains Mono", monospace; } td { padding: 2px 4px; vertical-align: top; overflow-wrap: anywhere; } .p { width: 42%; color: var(--tag); } td i { display: inline-block; width: 10px; height: 10px; margin-right: 5px; border-radius: 2px; box-shadow: 0 0 0 1px var(--sep); }
  .bm { position: relative; padding: 4px; text-align: center; border: 1px dashed var(--muted); font-size: 11px; } .bm em { position: absolute; left: 5px; top: 2px; font-style: normal; font-size: 10px; color: #444; } .mid { display: flex; align-items: center; justify-content: center; gap: 8px; } .mid > .bm, .ct { flex: 1; } .m { margin-top: 10px; background: #f7cfa3; color: #222; } .b { background: #fbe39b; } .pd { background: #c9dfa8; } .ct { padding: 10px 4px; background: #9fc3e8; border: 1px solid #5a7fa8; }
  dl { display: grid; grid-template-columns: auto 1fr; gap: 4px 12px; } dt { color: var(--muted); } dd { margin: 0; } .smp { font-size: 22px; color: var(--text); }
  .con { flex: 1; min-height: 0; display: flex; flex-direction: column; } .ol { flex: 1; min-height: 0; overflow: auto; padding: 6px 0; } pre { margin: 0; padding: 3px 12px; white-space: pre-wrap; overflow-wrap: anywhere; font: 12px/1.5 ui-monospace, Menlo, "JetBrains Mono", monospace; } .in { color: var(--muted); } .err { background: color-mix(in srgb, #e5484d 14%, transparent); color: var(--errc); } .info { color: var(--val); } .con form { flex: none; display: flex; align-items: center; gap: 8px; padding: 6px 10px; border-top: 1px solid var(--sep); } .con b { color: var(--acc); } .con input { flex: 1; font: 12px ui-monospace, Menlo, "JetBrains Mono", monospace; }
  .scr { flex: 1; min-height: 0; overflow: auto; padding: 8px 10px; } .nt th { text-align: left; color: var(--muted); font-weight: 400; padding: 2px 4px; } .nt tr { border-bottom: 1px solid var(--sep-soft); } .bl { color: var(--errc); } .bl td:first-child { text-decoration: line-through; } h3 { margin: 8px 0 4px; font-size: 12px; } .dump { margin-top: 8px; padding: 10px; border-radius: 8px; background: var(--ctl); white-space: pre; overflow: auto; }
  .compact .bar { height: auto; flex-wrap: wrap; padding: 3px 6px; } .compact .tabs { order: 9; flex: 1 0 100%; justify-content: space-between; } .compact .bar > .js { margin-left: auto; } .compact .ic { width: 40px; height: 40px; } .compact .tabs button, .compact .js { height: 38px; } .compact input { height: 38px; font-size: 16px; } .compact .acts button, .compact .seg button { min-height: 38px; }
</style>
