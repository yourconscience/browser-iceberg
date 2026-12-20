<!--
  servoshell's internal pages: servo:newtab (a search field and links) and servo:preferences, where
  each experimental web platform feature has a switch and a live sample that really changes with it.
  Below them: the overlay that colours blocks by layout worker, and what Servo is.
-->
<script lang="ts" module>
  /** Preference name, what it does (ru, en). The names are servoshell's own. */
  export const PREFS: [string, string, string][] = [
    ["layout_grid_enabled", "CSS Grid: раскладка по сетке", "CSS Grid layout"],
    ["layout_columns_enabled", "Многоколоночный текст (column-count)", "Multi-column text (column-count)"],
    ["layout_container_queries_enabled", "Контейнерные запросы (@container)", "Container queries (@container)"],
    ["layout_variable_fonts_enabled", "Вариативные шрифты", "Variable fonts"],
    ["dom_webgl2_enabled", "WebGL 2: рисование на видеокарте", "WebGL 2: drawing on the GPU"],
    ["dom_intersection_observer_enabled", "IntersectionObserver: что видно на экране", "IntersectionObserver: what is on screen"],
    ["dom_async_clipboard_enabled", "Буфер обмена для сайтов", "Clipboard access for sites"],
    ["dom_notification_enabled", "Уведомления от сайтов", "Notifications from sites"],
  ];
</script>

<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { copyText } from "../wk.svelte";

  interface Props { sim: Sim; page: "newtab" | "preferences"; on: Record<string, boolean>; all: boolean; workers: boolean; onset: (k: string, v: boolean) => void; onall: (v: boolean) => void; onworkers: (v: boolean) => void; notify: (t: string) => void; go: (u: string) => void }
  let { sim, page, on, all, workers, onset, onall, onworkers, notify, go }: Props = $props();
  const T = (ru: string, en: string) => sim.t(ru, en);
  const is = (k: string) => !!on[k];
  const LINKS: [string, string, string][] = [["home.ice/", "Льдина", "The Floe"], ["wiki.ice/servo", "Servo в энциклопедии", "Servo in the encyclopedia"], ["test.ice/", "Тест рендеринга", "Rendering test"], ["news.ice/", "Ведомости", "The Ice Gazette"]];
  let q = $state("");
  let canvas = $state<HTMLCanvasElement>();
  let gl = $state<"ok" | "off" | "none">("off");
  let box = $state<HTMLDivElement>();
  let seen = $state<number[]>([]);
  let copied = $state(false);

  // A real WebGL 2 triangle, when the switch is on and the visitor's browser has it.
  $effect(() => {
    const c = canvas, want = is("dom_webgl2_enabled");
    if (!c || !want) { gl = "off"; return; }
    const g = c.getContext("webgl2");
    if (!g) { gl = "none"; return; }
    gl = "ok";
    const sh = (t: number, s: string) => { const x = g.createShader(t)!; g.shaderSource(x, "#version 300 es\n" + s); g.compileShader(x); return x; };
    const p = g.createProgram()!;
    g.attachShader(p, sh(g.VERTEX_SHADER, "uniform float a; out vec3 c; void main() { float t = a + float(gl_VertexID) * 2.0944; gl_Position = vec4(.45 * cos(t), .85 * sin(t), 0, 1); c = vec3(gl_VertexID == 0, gl_VertexID == 1, gl_VertexID == 2) * .8 + .15; }"));
    g.attachShader(p, sh(g.FRAGMENT_SHADER, "precision mediump float; in vec3 c; out vec4 o; void main() { o = vec4(c, 1); }"));
    g.linkProgram(p); g.useProgram(p);
    const at = g.getUniformLocation(p, "a"), still = matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    const draw = (t: number) => { g.viewport(0, 0, c.width, c.height); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.uniform1f(at, 1.5708 + (still ? 0 : t / 1400)); g.drawArrays(g.TRIANGLES, 0, 3); if (!still) raf = requestAnimationFrame(draw); };
    raf = requestAnimationFrame(draw);
    return () => { cancelAnimationFrame(raf); g.deleteProgram(p); };
  });
  $effect(() => {
    if (!box || !is("dom_intersection_observer_enabled")) { seen = []; return; }
    const io = new IntersectionObserver((es) => { for (const e of es) { const n = +(e.target as HTMLElement).dataset.n!; seen = e.isIntersecting ? [...new Set([...seen, n])].sort((a, b) => a - b) : seen.filter((x) => x !== n); } }, { root: box, threshold: 0.6 });
    box.querySelectorAll("i").forEach((i) => io.observe(i));
    return () => io.disconnect();
  });
</script>

<div class="sp" class:dark={sim.dark} style:--z={sim.zoom}><div class="in">
  {#if page === "newtab"}
    <div class="nt">
      <h1>Servo</h1>
      <p>{T("Экспериментальный движок на Rust. Введите адрес или слова для поиска.", "An experimental engine written in Rust. Type an address or search words.")}</p>
      <form onsubmit={(e) => { e.preventDefault(); if (q.trim()) go(q); else e.currentTarget.querySelector("input")?.focus(); }}><input bind:value={q} placeholder={T("Поиск в Ледорубе", "Search with Icepick")} aria-label={T("Поиск", "Search")} /><button type="submit">{T("Найти", "Search")}</button></form>
      <nav>{#each LINKS as [u, ru, en]}<button class="lk" onclick={() => go(u)}>{T(ru, en)}</button>{/each}<button class="lk" onclick={() => go("servo:preferences")}>{T("Настройки Servo", "Servo preferences")}</button></nav>
    </div>
  {:else}
    <h1>{T("Настройки Servo", "Servo preferences")}</h1>
    <p>{T("Эти возможности веба в Servo ещё не готовы и выключены. Включите любую: образец рядом изменится, а сетка и колонки подействуют и на страницы .ice.", "These web platform features are unfinished in Servo and off by default. Turn one on: the sample next to it changes, and grid and columns also affect the .ice pages.")}</p>
    <label class="all"><input type="checkbox" checked={all} onchange={(e) => onall(e.currentTarget.checked)} /><b>{T("Включить все экспериментальные возможности", "Enable all experimental features")}</b></label>
    <ul class="pl">{#each PREFS as [k, ru, en] (k)}{@const v = is(k)}
      <li class:v><label><input type="checkbox" checked={v} onchange={(e) => onset(k, e.currentTarget.checked)} /><span><code>{k}</code><small>{T(ru, en)}</small></span></label>
        <div class="smp">
          {#if k === "layout_grid_enabled"}<div class="g" class:v>{#each [1, 2, 3, 4, 5, 6] as n}<i>{n}</i>{/each}</div>
          {:else if k === "layout_columns_enabled"}<p class="co" class:v>{T("Servo раскладывает текст страницы в нескольких потоках сразу. Когда колонки включены, этот абзац делится на две; когда выключены, идёт одной полосой.", "Servo lays out the text of a page in several threads at once. With columns on, this paragraph splits in two; with columns off, it runs as a single block.")}</p>
          {:else if k === "layout_container_queries_enabled"}<div class="cq" class:v><div><b></b><span>{T("Карточка встаёт в ряд, если ей хватает места", "The card becomes a row when it has room")}</span></div></div>
          {:else if k === "layout_variable_fonts_enabled"}<p class="vf" class:v>{T("Толщина плавно меняется", "Weight changes smoothly")}</p>
          {:else if k === "dom_webgl2_enabled"}<div class="gl"><canvas width="160" height="90" bind:this={canvas} class:hide={gl !== "ok"}></canvas><small>{gl === "ok" ? T("getContext(\"webgl2\"): контекст есть", "getContext(\"webgl2\"): got a context") : gl === "off" ? "getContext(\"webgl2\"): null" : T("В вашем браузере WebGL 2 нет", "Your browser has no WebGL 2")}</small></div>
          {:else if k === "dom_intersection_observer_enabled"}<div class="io"><div bind:this={box}>{#each [1, 2, 3, 4, 5, 6, 7, 8, 9] as n}<i data-n={n} class:s={seen.includes(n)}>{n}</i>{/each}</div><small>{v ? T("Прокрутите. Видны: ", "Scroll it. Visible: ") + seen.join(", ") : "typeof IntersectionObserver: \"undefined\""}</small></div>
          {:else if k === "dom_async_clipboard_enabled"}<div class="cb"><button disabled={!v || copied} onclick={() => { copyText("https://servo.org/"); copied = true; setTimeout(() => (copied = false), 1600); }}>{copied ? T("Скопировано", "Copied") : T("Скопировать servo.org", "Copy servo.org")}</button>{#if !v}<small>navigator.clipboard: undefined</small>{/if}</div>
          {:else}<div class="cb"><button disabled={!v} onclick={() => notify(T("Это уведомление прислала страница настроек.", "This notification came from the preferences page."))}>{T("Показать уведомление", "Show a notification")}</button>{#if !v}<small>typeof Notification: "undefined"</small>{/if}</div>{/if}
        </div></li>{/each}</ul>
    <h2>{T("Параллельная раскладка", "Parallel layout")}</h2>
    <label class="all"><input type="checkbox" checked={workers} onchange={(e) => onworkers(e.currentTarget.checked)} /><span><b>{T("Раскрасить блоки по рабочим потокам", "Colour the blocks by worker thread")}</b><small>{T("Иллюстрация этого сайта: границы блоков настоящие, распределение по потокам смоделировано. Откройте любую страницу .ice.", "An illustration by this site: the block boxes are real, the split between threads is modelled. Open any .ice page.")}</small></span></label>
    <h2>{T("О программе", "About")}</h2>
    <p>{T("Первый размеченный релиз Servo, v0.0.1, вышел 20 октября 2025 года, дальше сборки выходят каждый месяц. servoshell: простая оболочка, чтобы пробовать движок, а не браузер на каждый день.", "Servo's first tagged release, v0.0.1, came out on 20 October 2025, with monthly builds after that. servoshell is a simple shell for trying the engine, not a daily browser.")}</p>
    <p><button onclick={() => sim.info()}>{T("Карточка Servo на айсберге", "Servo's card on the iceberg")}</button></p>
  {/if}
</div></div>

<style>
  .sp { --bg: #fff; --ink: #121212; --dim: #5f6368; --line: #dcdfe1; --card: #f6f7f8; --acc: #18a5a7; --lk: #0c7a7c; height: 100%; overflow: auto; background: var(--bg); color: var(--ink); font: 15px/1.5 "Wk Open Sans", "Open Sans", system-ui, sans-serif; container-type: inline-size; }
  .sp.dark { --bg: #17191a; --ink: #eceeee; --dim: #a5abad; --line: #383d3f; --card: #212527; --lk: #5fd0d2; color-scheme: dark; }
  .in { max-width: 940px; margin: 0 auto; padding: 22px 26px 60px; zoom: var(--z); }
  h1 { margin: 0 0 8px; font-size: 26px; font-weight: 600; } h2 { margin: 30px 0 8px; font-size: 19px; font-weight: 600; } p { margin: 8px 0; max-width: 72ch; } small { display: block; color: var(--dim); font-size: 12.5px; line-height: 1.4; }
  button, input { font: inherit; color: inherit; } button { min-height: 34px; padding: 4px 14px; border: 1px solid var(--line); border-radius: 6px; background: var(--card); } button:hover:not(:disabled) { border-color: var(--acc); } button:disabled { opacity: .5; }
  .nt { min-height: 60vh; display: grid; align-content: center; justify-items: center; text-align: center; } .nt h1 { font-size: 46px; color: var(--lk); letter-spacing: -.01em; } .nt form { width: min(100%, 560px); display: flex; gap: 8px; margin: 14px 0 20px; } .nt input { flex: 1; min-width: 0; height: 42px; padding: 0 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); } .nt nav { display: flex; flex-wrap: wrap; justify-content: center; gap: 4px 18px; } .lk { border: 0; padding: 4px 0; background: none; color: var(--lk); text-decoration: underline; text-underline-offset: 3px; }
  .all { display: flex; align-items: flex-start; gap: 10px; margin: 14px 0; padding: 12px 14px; border: 1px solid var(--line); border-radius: 8px; background: var(--card); } .all b { font-weight: 600; } input[type="checkbox"] { flex: none; width: 18px; height: 18px; margin: 2px 0 0; accent-color: var(--acc); }
  .pl { list-style: none; margin: 0; padding: 0; } .pl li { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1fr); gap: 20px; align-items: center; padding: 12px 14px; border-bottom: 1px solid var(--line); } .pl label { display: flex; gap: 10px; } code { font: 600 13.5px/1.4 ui-monospace, "DejaVu Sans Mono", Menlo, monospace; overflow-wrap: anywhere; }
  .smp { min-width: 0; font-size: 13px; } .g i, .io i { display: block; padding: 2px 8px; border-radius: 3px; background: color-mix(in srgb, var(--acc) 22%, var(--bg)); font-style: normal; } .g { display: block; } .g i { margin-bottom: 2px; line-height: 1.2; } .g.v { display: grid; grid-template-columns: 2fr 1fr 1fr; gap: 4px; } .g.v i { margin: 0; padding: 7px 8px; } .g.v i:first-child { grid-row: span 2; }
  .co { margin: 0; line-height: 1.4; } .co.v { column-count: 2; column-gap: 18px; column-rule: 1px solid var(--line); }
  .cq { container-type: inline-size; } .cq div { display: grid; gap: 6px; padding: 8px; border: 1px solid var(--line); border-radius: 6px; } .cq b { width: 44px; height: 28px; border-radius: 4px; background: var(--acc); } @container (min-width: 240px) { .cq.v div { grid-template-columns: 44px 1fr; align-items: center; } }
  .vf { margin: 0; font: 600 20px/1.3 "Wk Open Sans", sans-serif; } .vf.v { animation: wght 2.6s ease-in-out infinite alternate; } @keyframes wght { from { font-weight: 300; } to { font-weight: 700; } } @media (prefers-reduced-motion: reduce) { .vf.v { animation: none; font-weight: 450; } }
  .gl { display: flex; align-items: center; gap: 12px; } canvas { width: 128px; height: 72px; border-radius: 4px; background: var(--card); } canvas.hide { display: none; }
  .io > div { height: 58px; overflow: auto; display: grid; gap: 3px; margin-bottom: 4px; padding: 3px; border: 1px solid var(--line); border-radius: 4px; scrollbar-width: thin; } .io i { background: var(--card); } .io i.s { background: color-mix(in srgb, var(--acc) 40%, var(--bg)); } .cb { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 12px; }
  @container (max-width: 620px) { .in { padding: 16px 16px 50px; } .pl li { grid-template-columns: 1fr; gap: 10px; padding: 14px 0; } .pl label { min-height: 40px; } button { min-height: 42px; } .nt input { font-size: 16px; } input[type="checkbox"] { width: 22px; height: 22px; } .nt h1 { font-size: 38px; } }
</style>
