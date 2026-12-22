<!--
  Bark's agent control: an agent connected over the bark CLI works in tabs of its own, in the background,
  while the person's tabs stay where they were. Running code waits for an answer (no answer in a minute
  is a no), Stop disconnects every agent, and everything asked is kept in a log. No model: the tasks are
  scripted on the .ice web. The panel stays mounted while hidden, so a task and its question outlive closing it.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { BROWSERS } from "$lib/catalog";
  import Icon from "$lib/Icon.svelte";

  interface Line { at: number; text: string; tone?: "ok" | "no" }
  interface Step { cmd: string; open?: string; ask?: string; done?: () => string }
  interface Task { id: string; title: string; group: string; steps: Step[] }
  interface Props { sim: Sim; compact: boolean; open: boolean; on: boolean; ontoggle: (on: boolean) => void; onspawn: (url: string, group: string) => void; onlive: (live: boolean) => void; onneed: () => void; onclose: () => void }
  let { sim, compact, open, on, ontoggle, onspawn, onlive, onneed, onclose }: Props = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);

  const kept = () => sim.getState<Line[]>("agents.log", []);
  let log = $state<Line[]>(kept());
  $effect(() => sim.setState("agents.log", $state.snapshot(log).slice(-40)));
  let running = $state<string | null>(null);
  let asking = $state<{ text: string; left: number } | null>(null);
  let answer: ((yes: boolean) => void) | null = null;
  let run = 0;

  const TASKS: Task[] = $derived([
    { id: "news", title: t("Собери новости о браузерах в группу", "Gather browser news into a group"), group: t("Новости о браузерах", "Browser news"), steps: [
      { cmd: "bark tab_open news.ice/ --background", open: "news.ice/" },
      { cmd: "bark snapshot -i", done: () => t("- heading «Ледяная газета» [ref=e1]", "- heading “The Ice Gazette” [ref=e1]") },
      { cmd: "bark tab_open wiki.ice/ --background", open: "wiki.ice/" },
      { cmd: `bark group_create "${t("Новости о браузерах", "Browser news")}"`, done: () => t("Две вкладки в фоне, ваши остались на месте.", "Two tabs in the background; yours stayed where they were.") },
    ] },
    { id: "count", title: t("Посчитай статьи в энциклопедии", "Count the articles in the encyclopedia"), group: t("Энциклопедия", "Encyclopedia"), steps: [
      { cmd: "bark tab_open wiki.ice/ --background", open: "wiki.ice/" },
      { cmd: "bark run_code count.js", ask: t("Claude хочет выполнить JavaScript на wiki.ice.", "Claude wants to run JavaScript on wiki.ice."), done: () => t(`Статей: ${BROWSERS.length}.`, `Articles: ${BROWSERS.length}.`) },
    ] },
  ]);

  const say = (text: string, tone?: Line["tone"]) => { log.push({ at: Date.now(), text, tone }); };

  function start(id: string) {
    const task = TASKS.find((x) => x.id === id);
    if (!task || running || !on) return;
    running = id;
    onlive(true);
    const mine = ++run;
    say(`Claude: ${task.title}`);
    let i = 0;
    const next = () => {
      if (mine !== run) return;
      const s = task.steps[i++];
      if (!s) { running = null; return; }
      say(s.cmd);
      const finish = () => { if (s.open) onspawn(s.open, task.group); if (s.done) say(s.done(), "ok"); sim.later(next, 650); };
      if (!s.ask) { sim.later(finish, 500); return; }
      asking = { text: s.ask, left: 60 };
      onneed();
      const tick = () => { if (mine !== run || !asking) return; if (--asking.left <= 0) answer?.(false); else sim.later(tick, 1000); };
      sim.later(tick, 1000);
      answer = (yes) => {
        asking = null; answer = null;
        if (yes) { say(t("Разрешено", "Allowed"), "ok"); sim.later(finish, 400); }
        else { say(t("Отказано: ничего не выполнялось", "Denied: nothing ran"), "no"); running = null; }
      };
    };
    sim.later(next, 300);
  }

  /** Stop: every agent disconnected at once. Also called from the strip at the foot of the sidebar. */
  export function stop() {
    run++;
    running = null; asking = null; answer = null;
    say(t("Стоп: все агенты отключены", "Stop: every agent disconnected"), "no");
    onlive(false);
  }
  const time = (ms: number) => new Date(ms).toLocaleTimeString(sim.lang === "ru" ? "ru-RU" : "en-GB", { hour: "2-digit", minute: "2-digit", second: "2-digit" });
</script>

<aside class="ba" class:compact class:dark={sim.dark} class:shut={!open} aria-hidden={!open} aria-label={t("Агенты", "Agents")}>
  <header><Icon name="robot" size="17px" /><b>{t("Агенты", "Agents")}</b><button onclick={onclose} aria-label={t("Закрыть", "Close")}><Icon name="x" /></button></header>
  <div class="body">
    {#if !on}
      <p>{t("Агенты открывают, читают, нажимают и печатают в своих вкладках, под вашим входом. Пока управление выключено, сокет закрыт.", "Agents open, read, click and type in tabs of their own, signed in as you. While control is off, the socket is closed.")}</p>
      <code>claude mcp add bark -- bark mcp</code>
      <button class="big" onclick={() => { ontoggle(true); say(t("Управление агентами включено", "Agent control turned on")); }}><Icon name="plugs-connected" />{t("Включить управление агентами", "Turn On Agent Control")}</button>
    {:else}
      <div class="who"><i class:busy={!!running}></i><b>Claude Code</b><small>{running ? t("работает", "working") : t("подключён", "connected")}</small></div>
      {#if asking}
        <div class="ask" role="alertdialog" aria-label={t("Запрос агента", "Agent request")}>
          <p><Icon name="warning" />{asking.text}</p>
          <small>{t(`Без ответа через ${asking.left} с будет «нет».`, `No answer in ${asking.left} s is a no.`)}</small>
          <div><button onclick={() => answer?.(false)}>{t("Запретить", "Deny")}</button><button class="yes" onclick={() => answer?.(true)}>{t("Разрешить", "Allow")}</button></div>
        </div>
      {/if}
      <div class="tasks">{#each TASKS as x (x.id)}<button disabled={!!running} onclick={() => start(x.id)}><Icon name="terminal" />{x.title}</button>{/each}</div>
      <button class="stop" onclick={stop}><Icon name="stop-circle" />{t("Стоп: отключить всех агентов", "Stop: disconnect every agent")}</button>
    {/if}
    {#if log.length}
      <h4>{t("Журнал", "Log")}</h4>
      <ol class="log">{#each [...log].reverse() as l (l.at + l.text)}<li class={l.tone}><time>{time(l.at)}</time><span>{l.text}</span></li>{/each}</ol>
    {/if}
  </div>
</aside>

<style>
  .ba { --acc: #e0784a; position: relative; z-index: 4; flex: none; width: 330px; margin: 8px 8px 8px 0; display: flex; flex-direction: column; border-radius: 10px; overflow: hidden; background: rgba(255, 255, 255, .94); color: #1d1d1f; box-shadow: 0 0 0 .5px rgba(0, 0, 0, .12); user-select: text; -webkit-user-select: text; animation: in .18s ease-out; }
  .ba.dark { background: #202024; color: #f2f2f7; } .ba.shut { display: none; }
  @keyframes in { from { transform: translateX(16px); opacity: 0; } }
  header { display: flex; align-items: center; gap: 7px; height: 42px; padding: 0 6px 0 13px; } header b { flex: 1; }
  button { font: inherit; color: inherit; cursor: pointer; }
  header button { width: 30px; height: 30px; display: grid; place-items: center; border: 0; border-radius: 8px; background: none; opacity: .65; } header button:hover { background: rgba(127, 127, 127, .16); opacity: 1; }
  .body { flex: 1; min-height: 0; overflow: auto; padding: 6px 14px 14px; font-size: 13.5px; line-height: 1.5; }
  p { margin: 4px 0 10px; }
  code { display: block; margin-bottom: 12px; padding: 8px 10px; border-radius: 8px; background: rgba(127, 127, 127, .13); font: 12px/1.4 ui-monospace, "SF Mono", Menlo, monospace; overflow-wrap: anywhere; }
  .big, .stop, .tasks button { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 40px; padding: 8px 12px; border: 0; border-radius: 11px; text-align: left; }
  .big { background: var(--acc); color: #fff; font-weight: 600; }
  .who { display: flex; align-items: center; gap: 8px; margin: 2px 0 12px; } .who i { width: 8px; height: 8px; border-radius: 50%; background: #34c759; } .who i.busy { background: var(--acc); } .who small { margin-left: auto; opacity: .6; }
  .tasks { display: grid; gap: 6px; margin-bottom: 10px; } .tasks button { background: rgba(127, 127, 127, .12); } .tasks button:hover:not(:disabled) { background: rgba(127, 127, 127, .2); } .tasks button:disabled { opacity: .45; cursor: default; }
  .stop { background: rgba(255, 59, 48, .12); color: #d70015; font-weight: 600; } .dark .stop { color: #ff6961; }
  .ask { margin-bottom: 12px; padding: 10px 12px; border-radius: 12px; background: color-mix(in srgb, var(--acc) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--acc) 45%, transparent); }
  .ask p { display: flex; gap: 7px; align-items: flex-start; margin: 0 0 4px; font-weight: 600; } .ask small { opacity: .7; }
  .ask div { display: flex; gap: 8px; margin-top: 8px; } .ask div button { flex: 1; min-height: 34px; border: 0; border-radius: 9px; background: rgba(127, 127, 127, .16); } .ask .yes { background: var(--acc); color: #fff; font-weight: 600; }
  h4 { margin: 12px 0 4px; font-size: 11.5px; text-transform: uppercase; letter-spacing: .04em; opacity: .55; }
  .log { list-style: none; margin: 0; padding: 0; font: 11.5px/1.45 ui-monospace, "SF Mono", Menlo, monospace; }
  .log li { display: flex; gap: 8px; padding: 2px 0; } .log time { flex: none; opacity: .45; } .log span { overflow-wrap: anywhere; } .log .ok span { color: #248a3d; } .log .no span { color: #d70015; }
  .dark .log .ok span { color: #4cd964; } .dark .log .no span { color: #ff6961; }
  .compact { position: absolute; inset: auto 0 0; z-index: 60; width: auto; height: 72%; margin: 0; border-radius: 18px 18px 0 0; box-shadow: 0 -20px 60px -20px rgba(0, 0, 0, .5); }
  .compact header button { width: 40px; height: 40px; } .compact .tasks button, .compact .stop, .compact .big { min-height: 44px; }
  @media (prefers-reduced-motion: reduce) { .ba { animation: none; } }
</style>
