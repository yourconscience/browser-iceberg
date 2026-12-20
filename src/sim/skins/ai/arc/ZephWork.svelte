<!--
  Zephium's Work: a canvas where a task is described in words and helpers read pages in plain sight.
  Done without a model: helpers take real pages of the .ice web, the answer quotes them.
-->
<script lang="ts">
  import type { Sim } from "$lib/sim.svelte";
  import { display } from "$lib/sim.svelte";
  import Icon from "$lib/Icon.svelte";
  import AiFavicon from "../shared/AiFavicon.svelte";
  import AiAnswer from "../shared/AiAnswer.svelte";
  import { answerIndex, searchIx, type Answer } from "../shared/brain";
  import { prefs } from "$lib/prefs.svelte";

  interface Helper { url: string; title: string; lead: string; s: "wait" | "read" | "done" }
  interface Job { id: number; goal: string; helpers: Helper[]; a: Answer | null; kept?: boolean }
  let { sim, compact, onopen }: { sim: Sim; compact: boolean; onopen: (url: string) => void } = $props();
  const t = (ru: string, en: string) => sim.t(ru, en);
  let jobs = $state<Job[]>([]);
  let q = $state("");
  const busy = $derived(jobs.some((j) => !j.a));
  const ideas = $derived([t("Сравни Arc, Zen и Dia", "Compare Arc, Zen and Dia"), t("Какие браузеры сделали норвежцы?", "Which browsers came from Norway?"), t("Как появился Chrome?", "How did Chrome begin?")]);
  let canvas = $state<HTMLDivElement>();

  function run(goal: string) {
    const g = goal.trim();
    if (!g || busy) return;
    q = "";
    const found = searchIx(g, sim.lang, 3);
    jobs.push({ id: Date.now(), goal: g, helpers: found.map((d) => ({ url: d.url, title: d.title, lead: d.lead, s: "wait" })), a: null });
    const j = jobs[jobs.length - 1], pace = prefs.reducedMotion ? 60 : 460;
    j.helpers.forEach((h, i) => { sim.later(() => (h.s = "read"), 150 + i * pace * .6); sim.later(() => (h.s = "done"), 900 + i * pace); });
    sim.later(() => { j.a = answerIndex(g, sim.lang, true); queueMicrotask(() => canvas?.scrollTo({ top: canvas.scrollHeight, behavior: prefs.reducedMotion ? "auto" : "smooth" })); }, 1100 + found.length * pace);
  }
  function keep(j: Job) {
    const list = sim.getState<{ id: number; text: string; done: boolean }[]>("tasks", []);
    sim.setState("tasks", [...list, { id: Date.now(), text: j.goal, done: false }]);
    j.kept = true;
  }
</script>

<div class="zw" class:dark={sim.dark} class:compact>
  <div class="canvas" bind:this={canvas}>
    {#if !jobs.length}
      <div class="start"><span class="ic"><Icon name="briefcase" size="26px" /></span><h2>{t("Чем займёмся?", "What are we working on?")}</h2>
        <p>{t("Опишите результат своими словами. Помощники прочитают страницы у вас на глазах.", "Describe an outcome in your own words. Helpers read the pages in plain sight.")}</p>
        <div class="ideas">{#each ideas as i (i)}<button onclick={() => run(i)}>{i}</button>{/each}</div></div>
    {/if}
    {#each jobs as j (j.id)}
      <section>
        <div class="goal">{j.goal}</div>
        {#if j.helpers.length}<div class="wire"></div>
          <div class="helpers">{#each j.helpers as h (h.url)}
            <button class="h" class:on={h.s === "read"} onclick={() => onopen(h.url)} title={t("Открыть страницу", "Open the page")}>
              <span class="hh"><AiFavicon url={h.url} size={16} busy={h.s === "read"} /><b>{h.title}</b></span>
              <small>{display(h.url, true)}</small><p>{h.lead}</p>
              <em>{h.s === "wait" ? t("ждёт", "waiting") : h.s === "read" ? t("читает страницу", "reading the page") : t("прочитал", "read")}{#if h.s === "done"}<Icon name="check" />{/if}</em>
            </button>{/each}</div>{/if}
        <div class="wire"></div>
        {#if j.a}<div class="res"><AiAnswer a={j.a} oncite={(c) => onopen(c.url)} onlink={onopen} onfollow={run} />
          <button class="task" disabled={j.kept} onclick={() => keep(j)}><Icon name={j.kept ? "check" : "list-checks"} />{j.kept ? t("В задачах на новой вкладке", "Saved to tasks on the new tab") : t("Сделать задачей", "Turn into a task")}</button></div>
        {:else}<div class="res wait">{t("Собираю ответ...", "Putting the answer together...")}</div>{/if}
      </section>
    {/each}
  </div>
  <form onsubmit={(e) => { e.preventDefault(); run(q); }}>
    <input bind:value={q} placeholder={t("Опишите задачу", "Describe a task")} aria-label={t("Задача", "Task")} autocomplete="off" />
    <button type="submit" disabled={!q.trim() || busy} aria-label={t("Начать", "Start")}><Icon name="arrow-up" size="17px" /></button>
  </form>
</div>

<style>
  .zw { --bg: #f7f9fc; --card: #fff; --ink: #17283b; --mut: #5f7186; --line: #dbe4ee; --ai-acc: #2f7fe0; position: relative; flex: 1; min-width: 0; min-height: 0; display: flex; flex-direction: column; border-radius: 9px; overflow: hidden; background: var(--bg) radial-gradient(circle, var(--line) 1.1px, transparent 1.4px) 0 0 / 22px 22px; color: var(--ink); box-shadow: 0 0 0 .5px rgba(0, 0, 0, .12); user-select: text; -webkit-user-select: text; }
  .zw.dark { --bg: #141a26; --card: #1f2838; --ink: #e6eefb; --mut: #93a5bf; --line: #2c3850; }
  .canvas { flex: 1; min-height: 0; overflow: auto; padding: 26px 24px 96px; }
  button { font: inherit; color: inherit; cursor: pointer; }
  .start { max-width: 520px; margin: 9vh auto 0; text-align: center; } .ic { display: inline-grid; place-items: center; width: 56px; height: 56px; border-radius: 17px; background: var(--card); box-shadow: 0 8px 24px -12px rgba(20, 60, 120, .5); }
  h2 { margin: 14px 0 6px; font: 650 25px/1.2 -apple-system, "SF Pro Display", "Onest", system-ui, sans-serif; } .start p { margin: 0 0 18px; color: var(--mut); font-size: 14.5px; line-height: 1.5; }
  .ideas { display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; } .ideas button { min-height: 36px; padding: 0 14px; border: 1px solid var(--line); border-radius: 999px; background: var(--card); } .ideas button:hover { border-color: var(--ai-acc); }
  section { max-width: 860px; margin: 0 auto 40px; display: flex; flex-direction: column; align-items: center; }
  .goal { padding: 11px 18px; border-radius: 14px; background: var(--ai-acc); color: #fff; font-size: 15px; font-weight: 600; text-align: center; } .wire { width: 2px; height: 22px; background: var(--line); }
  .helpers { width: 100%; display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 12px; }
  .h { display: flex; flex-direction: column; gap: 4px; padding: 12px 14px; border: 1px solid var(--line); border-radius: 14px; background: var(--card); text-align: left; min-width: 0; } .h.on { border-color: var(--ai-acc); box-shadow: 0 0 0 3px color-mix(in srgb, var(--ai-acc) 18%, transparent); }
  .hh { display: flex; align-items: center; gap: 8px; min-width: 0; } .hh b { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; } .h small { color: var(--mut); } .h p { margin: 2px 0; font-size: 13px; line-height: 1.4; display: -webkit-box; -webkit-line-clamp: 2; line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; } .h em { display: inline-flex; align-items: center; gap: 4px; font-style: normal; font-size: 12px; color: var(--mut); } .h.on em { color: var(--ai-acc); }
  .res { width: 100%; box-sizing: border-box; padding: 16px 20px; border: 1px solid var(--line); border-radius: 16px; background: var(--card); font-size: 14px; line-height: 1.55; overflow-x: auto; } .wait { width: auto; color: var(--mut); }
  .task { display: inline-flex; align-items: center; gap: 7px; margin-top: 12px; min-height: 34px; padding: 0 13px; border: 1px solid var(--line); border-radius: 10px; background: none; } .task:disabled { color: #2f8f5b; cursor: default; }
  form { position: absolute; left: 50%; bottom: 18px; transform: translateX(-50%); width: min(600px, calc(100% - 32px)); display: flex; align-items: center; gap: 6px; height: 52px; padding: 0 8px 0 18px; border-radius: 17px; background: var(--card); box-shadow: 0 0 0 1px var(--line), 0 18px 44px -18px rgba(20, 60, 120, .5); }
  input { flex: 1; min-width: 0; border: 0; outline: 0; background: none; font: inherit; font-size: 15px; color: inherit; } form button { width: 36px; height: 36px; display: grid; place-items: center; border: 0; border-radius: 12px; background: var(--ai-acc); color: #fff; } form button:disabled { opacity: .35; cursor: default; }
  .compact { border-radius: 0; box-shadow: none; } .compact .canvas { padding: 18px 14px 90px; } .compact input { font-size: 16px; } .compact form button { width: 42px; height: 42px; }
</style>
