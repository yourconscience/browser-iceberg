<!--
  The coding agent next to the browser: a terminal where Claude Code, Codex or Cursor takes a task
  and drives the browser through its skill (ego lite) or its MCP connection (BrowserOS neo). Each
  task runs in its own lane; the transcript is written from what the agent really did there.
-->
<script lang="ts" module>
  export interface TermAgent { id: string; name: string; color: string; on: boolean }
</script>

<script lang="ts">
  import Icon from "$lib/Icon.svelte";
  import { display } from "$lib/sim.svelte";
  import { snapshot, type Crew, type Lane, type Frame } from "./crew.svelte";

  interface Props {
    crew: Crew;
    flavour: "ego" | "neo";
    agents: TermAgent[];
    t: (ru: string, en: string) => string;
    /** Bring this lane into view in the browser. */
    onshow: (lane: Lane) => void;
    onclose: () => void;
    /** The agent is not connected yet (neo): open the page where it gets connected. */
    onconnect?: () => void;
    /** Name of a new lane (Space or tab group) for a goal. */
    nameFor?: (goal: string, who: string) => string;
    compact?: boolean;
  }
  let { crew, flavour, agents, t, onshow, onclose, onconnect, nameFor, compact = false }: Props = $props();

  interface Turn { who: string; goal: string; lane: Lane | null; refused?: boolean; at: number }
  let turns = $state<Turn[]>([]);
  // svelte-ignore state_referenced_locally
  let who = $state(agents[0]?.id ?? "claude");
  let line = $state(""), tall = $state(false);
  let out = $state<HTMLElement>(), input = $state<HTMLInputElement>();
  let clock = $state(Date.now());
  $effect(() => { const h = setInterval(() => (clock = Date.now()), 1000); return () => clearInterval(h); });
  const mine = $derived(turns.filter((x) => x.who === who));
  const cur = $derived(agents.find((a) => a.id === who) ?? agents[0]);
  const live = $derived([...mine].reverse().find((x) => x.lane?.busy)?.lane ?? null);
  $effect(() => { mine.length; for (const x of mine) x.lane?.frames.length; const o = out; if (o) queueMicrotask(() => (o.scrollTop = o.scrollHeight)); });

  const examples = $derived([
    t("Распишись в гостевой книге Пингвина", "Sign Penguin's guestbook"),
    t("Купи коробку Netscape на market.ice", "Buy the Netscape box on market.ice"),
    t("Найди статью про Netscape", "Find the encyclopedia article on Netscape"),
    t("Сравни Firefox и Chrome", "Compare Firefox and Chrome"),
  ]);
  const cmd = $derived(flavour === "ego" ? (who === "codex" ? "$ego-browser" : "/ego-browser") : "");

  async function send(raw: string) {
    const goal = raw.trim().replace(/^[/$]ego-browser\s*/i, "").trim();
    if (!goal) return;
    line = "";
    if (!cur.on) { turns = [...turns, { who, goal, lane: null, refused: true, at: Date.now() }]; return; }
    const x: Turn = { who, goal, lane: null, at: Date.now() };
    turns = [...turns, x];
    const l = await crew.start(goal, who, { name: nameFor?.(goal, who) ?? goal });
    turns = turns.map((y) => (y === x ? { ...y, lane: l } : y));
  }
  function onkey(e: KeyboardEvent) {
    if (e.key === "Escape" && live) { e.preventDefault(); e.stopPropagation(); live.stop(); }
  }
  const secs = (l: Lane) => Math.max(0, Math.round(((l.ended || clock) - l.started) / 1000));
  const q = (s: string) => JSON.stringify(s);
  /** The program line an ego-browser script would hold for this step. */
  function code(f: Frame): string | null {
    if (f.kind === "open") return `await page.goto(${q(f.url)});`;
    if (f.kind === "type") return `await page.fill("@${f.ref}", ${q(f.typed)});`;
    if (f.kind === "click") return `await page.click("@${f.ref}");`;
    if (f.kind === "submit") return `await page.click("@${f.ref}"); // submit`;
    if (f.kind === "need") return `await task.handOff();`;
    return null;
  }
  /** The MCP tool call BrowserOS neo would show for this step. */
  function tool(f: Frame): [string, string] {
    const host = f.url.split(/[/?]/)[0];
    if (f.kind === "open") return ["run", `open ${display(f.url, true)}`];
    if (f.kind === "read") return ["read", f.title || host];
    if (f.kind === "need") return ["wait", f.text];
    return ["act", `${host} · ${f.text}`];
  }
  const label = (l: Lane | null) => !l ? t("запускаю", "starting") : l.state === "run" ? t("работает", "running") : l.state === "need" ? t("ждёт вас", "needs you") : l.state === "you" ? t("управляете вы", "you have control") : l.state === "ask" ? t("ждёт решения", "waiting for a decision") : l.state === "done" ? t("готово", "done") : l.state === "stop" ? t("остановлено", "stopped") : l.state === "fail" ? t("не вышло", "failed") : "";
</script>

<section class="term" class:tall class:compact aria-label={t("Терминал агента", "Agent terminal")}>
  <header>
    <span class="lights"><button class="l x" onclick={onclose} aria-label={t("Закрыть терминал", "Close terminal")}></button><button class="l m" onclick={onclose} aria-label={t("Свернуть терминал", "Minimize terminal")}></button><button class="l z" onclick={() => (tall = !tall)} aria-label={tall ? t("Уменьшить терминал", "Make terminal smaller") : t("Увеличить терминал", "Make terminal taller")}></button></span>
    <div class="tabs" role="tablist">{#each agents as a (a.id)}<button role="tab" aria-selected={a.id === who} class:on={a.id === who} onclick={() => (who = a.id)}><i style:background={a.color}></i>{a.name}{#if turns.some((x) => x.who === a.id && x.lane?.busy)}<span class="dot" aria-hidden="true"></span>{/if}</button>{/each}</div>
  </header>
  <div class="out" bind:this={out} aria-live="polite">
    <p class="dim">{cur.name} · ~/work{#if flavour === "ego"} · {t("навык ego-browser установлен", "ego-browser skill installed")}{:else} · browseros-neo {cur.on ? t("✓ подключён", "✓ connected") : t("не подключён", "not connected")}{/if}</p>
    {#each mine as x, n (n)}
      <p class="me">&gt; {cmd ? cmd + " " : ""}{x.goal}</p>
      {#if x.refused}
        <p class="err">⏺ {t(`browseros-neo не подключён к ${cur.name}. Нажмите Connect на странице MCP в neo.`, `browseros-neo is not connected to ${cur.name}. Press Connect on neo's MCP page.`)}</p>
        {#if onconnect}<button class="act" onclick={onconnect}><Icon name="plugs-connected" />{t("Открыть страницу MCP", "Open the MCP page")}</button>{/if}
      {:else if x.lane}
        {@const l = x.lane}
        {#if flavour === "ego"}
          <p class="tool">⏺ Skill(ego-browser)</p>
          <pre class="code">⏺ Bash(ego-browser nodejs &lt;&lt;'EOF'
    const task = await taskSpace({q(l.name)});
    const page = task.page("p1");{#each l.frames as f, i (i)}{@const c = code(f)}{#if c}{"\n    " + c}{/if}{/each}{#if !l.busy}{"\n    await task.finish({ keep: [\"p1\"] });"}{/if}
    EOF)</pre>
          {#each l.frames as f, i (i)}
            <p class="step" class:wait={f.kind === "need" || f.kind === "ask"}>  ⎿ {f.text}</p>
            {#if f.kind === "read" && !l.frames.slice(i + 1).some((g) => g.kind === "read")}<pre class="snap">{snapshot(l.root?.querySelector(".lane-vp .pr"), 4).map((s) => "     " + s).join("\n")}</pre>{/if}
          {/each}
        {:else}
          <p class="tool">⏺ browseros-neo · tabs <span class="dim">group {l.name} · {l.sim.tabs.length} tab{l.sim.tabs.length === 1 ? "" : "s"}</span></p>
          {#each l.frames as f, i (i)}{@const [k, v] = tool(f)}<p class="step" class:wait={k === "wait"}>⏺ browseros-neo · <b>{k}</b> <span class="dim">{v}</span></p>{/each}
          {#if l.note}<p class="dim">  ⎿ {t("ваша заметка", "your note")}: {l.note}</p>{/if}
        {/if}
        {#if l.busy}
          <p class="run"><span class="spin" aria-hidden="true">✳</span> {l.state === "need" || l.state === "you" ? t("Жду вас в браузере", "Waiting for you in the browser") : t("Работаю в браузере", "Browsing")}… ({secs(l)}{t(" с", "s")} · {label(l)})</p>
          <div class="row"><button class="act" onclick={() => onshow(l)}><Icon name="eye" />{flavour === "ego" ? t("Открыть Space", "Open the Space") : t("Открыть группу вкладок", "Open the tab group")}</button><button class="act" onclick={() => l.stop()}><Icon name="stop" />{t("Прервать (Esc)", "Interrupt (Esc)")}</button></div>
        {:else if l.run}
          <p class="res" class:bad={l.state !== "done"}>⏺ {l.run.result}</p>
          <div class="row"><button class="act" onclick={() => onshow(l)}><Icon name="arrow-square-out" />{flavour === "ego" ? t("Показать Space", "Show the Space") : t("Показать вкладки", "Show the tabs")}</button></div>
        {/if}
      {:else}<p class="run"><span class="spin" aria-hidden="true">✳</span> {t("Запускаю", "Starting")}…</p>{/if}
    {/each}
    {#if !mine.length}
      <p class="dim">{flavour === "ego" ? t("Наберите /ego-browser и задачу. Агент откроет свой Space в ego lite.", "Type /ego-browser and a task. The agent opens its own Space in ego lite.") : t("Дайте агенту задачу: он сделает её в своей группе вкладок в neo.", "Give the agent a task: it does it in its own tab group in neo.")}</p>
      <div class="ex">{#each examples as e (e)}<button onclick={() => send(e)}>{cmd ? cmd + " " : ""}{e}</button>{/each}</div>
    {/if}
  </div>
  <form onsubmit={(e) => { e.preventDefault(); send(line); }}>
    <span aria-hidden="true">&gt;</span>
    <input bind:this={input} bind:value={line} onkeydown={onkey} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={t(`Задача для ${cur.name}`, `Task for ${cur.name}`)} placeholder={flavour === "ego" ? `${cmd} ${t("что сделать в браузере", "what to do in the browser")}` : t("что сделать в браузере", "what to do in the browser")} />
    <button type="submit" aria-label={t("Отправить", "Send")}><Icon name="arrow-up" /></button>
  </form>
</section>

<style>
  .term { position: absolute; left: 16px; bottom: 16px; z-index: 70; width: min(560px, calc(100% - 32px)); height: min(330px, 46%); display: flex; flex-direction: column; border-radius: 11px; overflow: hidden; background: #17181c; color: #d8dbe2; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .6), 0 26px 60px -18px rgba(0, 0, 0, .7); font: 12.5px/1.5 "JetBrains Mono", ui-monospace, Menlo, monospace; }
  .term.tall { height: min(560px, calc(100% - 32px)); }
  header { flex: none; display: flex; align-items: center; gap: 10px; height: 34px; padding: 0 10px; background: #24262c; border-bottom: 1px solid #000; }
  .lights { display: flex; gap: 7px; } .l { width: 12px; height: 12px; border-radius: 50%; border: 0; padding: 0; cursor: pointer; } .x { background: #ff5f57; } .m { background: #febc2e; } .z { background: #28c840; }
  .tabs { display: flex; gap: 2px; min-width: 0; overflow-x: auto; scrollbar-width: none; }
  .tabs button { display: inline-flex; align-items: center; gap: 6px; height: 26px; padding: 0 10px; border: 0; border-radius: 6px; background: none; color: #9aa0ab; font: 500 12px/1 -apple-system, "SF Pro Text", Inter, system-ui, sans-serif; cursor: pointer; white-space: nowrap; }
  .tabs button.on { background: #33363e; color: #fff; } .tabs i { width: 8px; height: 8px; border-radius: 50%; } .dot { width: 6px; height: 6px; border-radius: 50%; background: #4ade80; }
  .out { flex: 1; min-height: 0; overflow: auto; padding: 10px 14px; user-select: text; -webkit-user-select: text; }
  p { margin: 0 0 2px; white-space: pre-wrap; overflow-wrap: anywhere; } pre { margin: 0 0 2px; white-space: pre-wrap; overflow-wrap: anywhere; font: inherit; }
  .dim { color: #7d8494; } .me { color: #fff; margin-top: 10px; } .tool { color: #c9a8ff; } .code { color: #9ecbff; } .snap { color: #7d8494; } .step { color: #b8bdc8; } .step.wait { color: #f5c451; }
  .res { color: #86efac; margin-top: 4px; } .res.bad { color: #fca5a5; } .err { color: #fca5a5; } .run { color: #f5c451; margin-top: 4px; }
  .spin { display: inline-block; animation: sp 1.6s linear infinite; } @keyframes sp { to { transform: rotate(1turn); } }
  .row { display: flex; flex-wrap: wrap; gap: 6px; margin: 6px 0 4px; }
  .act { display: inline-flex; align-items: center; gap: 6px; min-height: 30px; padding: 0 10px; border: 1px solid #3a3d46; border-radius: 7px; background: #22242a; color: #e6e8ee; font: inherit; cursor: pointer; } .act:hover { background: #2c2f37; }
  .ex { display: grid; gap: 5px; margin-top: 8px; } .ex button { text-align: left; min-height: 32px; padding: 4px 10px; border: 1px dashed #3a3d46; border-radius: 7px; background: none; color: #c9cdd6; font: inherit; cursor: pointer; } .ex button:hover { border-color: #8b93a6; color: #fff; }
  form { flex: none; display: flex; align-items: center; gap: 8px; padding: 8px 10px 10px 14px; border-top: 1px solid #2a2c33; } form > span { color: #c9a8ff; }
  input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: #fff; font: inherit; }
  form button { width: 30px; height: 30px; flex: none; display: grid; place-items: center; border: 0; border-radius: 8px; background: #c9a8ff; color: #17181c; cursor: pointer; }
  .compact { left: 0; right: 0; bottom: 0; width: auto; height: min(62%, 520px); border-radius: 14px 14px 0 0; padding-bottom: env(safe-area-inset-bottom); }
  .compact.tall { height: calc(100% - 40px); } .compact .act, .compact .ex button, .compact .tabs button { min-height: 40px; } .compact .l { width: 14px; height: 14px; } .compact form button { width: 40px; height: 40px; } .compact input { font-size: 16px; }
  @media (prefers-reduced-motion: reduce) { .spin { animation: none; } }
</style>
