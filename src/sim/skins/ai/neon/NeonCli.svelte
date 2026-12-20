<!--
  The door for outside agents: the command line another program would use to drive this browser.
  Commands act on the real tabs of the current task.
-->
<script lang="ts">
  import { display } from "$lib/sim.svelte";
  import { urlOf, isSite, type AiBase } from "../shared/base.svelte";
  import { readPage, searchIx } from "../shared/brain";
  interface Props { base: AiBase; tabs: () => number[]; log: string[]; ondo: (goal: string) => void }
  let { base, tabs, log = $bindable(), ondo }: Props = $props();
  // svelte-ignore state_referenced_locally
  const sim = base.sim, t = base.t;
  let line = $state(""), past = $state<string[]>([]), at = $state(0);
  let end = $state<HTMLElement>(), input = $state<HTMLInputElement>();
  $effect(() => { log.length; const p = end?.parentElement; if (p) p.scrollTop = p.scrollHeight; });
  const HELP = $derived([["tabs", t("страницы этой задачи", "pages of this task")], ["open <url>", t("открыть страницу", "open a page")], ["read <n>", t("заголовки страницы n", "headings of page n")], ["find <text>", t("поиск по сети .ice", "search the .ice web")], ["do <goal>", t("поручить Neon Do", "hand a goal to Neon Do")], ["close <n>", t("закрыть страницу n", "close page n")], ["clear", t("очистить экран", "clear the screen")]]);
  function run(s: string) {
    const [cmd, ...r] = s.trim().replace(/^neon\s+/, "").split(/\s+/), arg = r.join(" ");
    const out = (...x: string[]) => (log = [...log, ...x]);
    out("$ neon " + [cmd, arg].filter(Boolean).join(" "));
    const ids = tabs(), nth = () => sim.tabs.find((x) => x.id === ids[+arg - 1]);
    if (cmd === "tabs") out(...ids.map((id, i) => { const x = sim.tabs.find((y) => y.id === id)!; return `${i + 1}  ${base.title(x)}  ${isSite(urlOf(x)) ? display(urlOf(x), true) : ""}`; }));
    else if (cmd === "open" && arg) { const here = sim.tab.id; sim.newTab(arg); out(t(`открыто: ${display(sim.url, true)}`, `opened ${display(sim.url, true)}`)); sim.later(() => sim.switchTab(sim.tabs.findIndex((x) => x.id === here)), 700); }
    else if (cmd === "read" && arg) { const x = nth(), d = x && readPage(x.page, urlOf(x)); out(...(d ? d.heads.slice(0, 12).map((h) => "#".repeat(h.lvl) + " " + h.text) : [t("нет такой страницы", "no such page")])); }
    else if (cmd === "find" && arg) { const hits = searchIx(arg, sim.lang, 5); out(...(hits.length ? hits.map((h) => `${h.url}  ${h.title}`) : [t("ничего не найдено", "nothing found")])); }
    else if (cmd === "do" && arg) { out(t("Neon Do начал, журнал в чате", "Neon Do started, the log is in the chat")); ondo(arg); }
    else if (cmd === "close" && arg) { const x = nth(); if (x && x !== sim.tab) { sim.closeTab(sim.tabs.indexOf(x)); out(t("закрыто", "closed")); } else out(t("этот терминал закрыть нельзя, или такой страницы нет", "no such page, or it is this terminal")); }
    else if (cmd === "clear") log = [];
    else out(...HELP.map(([c, d]) => `neon ${c.padEnd(13)} ${d}`));
  }
  function go(s: string) { if (!s.trim()) return; past = [...past, s]; at = past.length + 1; line = ""; run(s); }
</script>

<div class="cli"><div class="in">
  <h1>{t("Neon для внешних агентов", "Neon for outside agents")}</h1><p>{t("Этими командами другая программа управляет браузером. Попробуйте сами.", "The commands another program uses to drive this browser. Try them yourself.")}</p>
  <div class="qk">{#each ["help", "tabs", "open penguin.ice", "find netscape", "do sign Penguin's guestbook"] as c (c)}<button onclick={() => go(c)}>neon {c}</button>{/each}</div>
  <div class="term" role="presentation" onclick={() => input?.focus()}><div class="o" aria-live="polite">{#each log as l, i (i)}<div class:c={l.startsWith("$")}>{l}</div>{/each}<i bind:this={end}></i></div>
    <form onsubmit={(e) => { e.preventDefault(); go(line); }}><span>$ neon</span><input bind:this={input} bind:value={line} spellcheck="false" autocomplete="off" autocapitalize="off" aria-label={t("Команда", "Command")} placeholder="help" onkeydown={(e) => { if (e.key === "ArrowUp") { at = Math.max(1, at - 1); line = past[at - 1] ?? ""; e.preventDefault(); } else if (e.key === "ArrowDown") { at = Math.min(past.length + 1, at + 1); line = past[at - 1] ?? ""; e.preventDefault(); } }} /></form></div>
</div></div>

<style>
  .cli { height: 100%; overflow: auto; background: var(--ai-page); color: var(--ai-ink); } .in { max-width: 780px; margin: 0 auto; padding: 36px 24px; } h1 { margin: 0 0 6px; font-size: 26px; font-weight: 650; letter-spacing: -.02em; } p { margin: 0 0 16px; color: var(--ai-muted); font-size: 14.5px; }
  .qk { display: flex; flex-wrap: wrap; gap: 7px; margin-bottom: 14px; } button { min-height: 34px; padding: 0 12px; border: 0; border-radius: 9px; background: var(--ai-chip); color: inherit; font: 500 12.5px/1 "JetBrains Mono", ui-monospace, monospace; cursor: pointer; } button:hover { background: var(--ai-user-bg); }
  .term { border-radius: 16px; background: #0c0d14; color: #cfd3e6; font: 13px/1.6 "JetBrains Mono", ui-monospace, Menlo, monospace; box-shadow: 0 24px 60px -34px rgba(80, 60, 200, .9); cursor: text; } .o { height: min(360px, 46vh); overflow: auto; padding: 18px 18px 4px; white-space: pre-wrap; overflow-wrap: anywhere; user-select: text; -webkit-user-select: text; } .c { color: #7cf7d4; margin-top: 8px; } form { display: flex; gap: 9px; padding: 10px 18px 16px; } form span { color: #7cf7d4; white-space: nowrap; } input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; color: #fff; font: inherit; }
  @media (pointer: coarse) { input { font-size: 16px; } button { min-height: 40px; } }
</style>
